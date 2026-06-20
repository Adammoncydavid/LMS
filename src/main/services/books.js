import { getConnection  } from '../database/connection'

class BooksService {
  getAll({ page = 1, limit = 50, search, category, author, publisher, language, status, shelf, sort = 'title', order = 'asc' } = {}) {
    const db = getConnection()
    let where = []
    let params = []

    if (search) {
      where.push(`(b.title LIKE ? OR b.isbn LIKE ? OR b.subject LIKE ?)`)
      const s = `%${search}%`
      params.push(s, s, s)
    }
    if (category) { where.push('b.category_id = ?'); params.push(category) }
    if (publisher) { where.push('b.publisher_id = ?'); params.push(publisher) }
    if (language) { where.push('b.language = ?'); params.push(language) }
    if (shelf) { where.push('b.shelf_id = ?'); params.push(shelf) }
    if (status) {
      where.push(`b.id IN (SELECT DISTINCT book_id FROM book_copies WHERE status = ?)`)
      params.push(status)
    }
    if (author) {
      where.push(`b.id IN (SELECT book_id FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE a.name LIKE ?)`)
      params.push(`%${author}%`)
    }

    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : ''
    const validSorts = ['title', 'created_at', 'isbn', 'language', 'price']
    const sortCol = validSorts.includes(sort) ? sort : 'title'
    const sortOrder = order === 'desc' ? 'DESC' : 'ASC'
    const offset = (page - 1) * limit

    const countQuery = `SELECT COUNT(*) as total FROM books b ${whereClause}`
    const total = db.prepare(countQuery).get(...params).total

    const query = `
      SELECT b.*,
        p.name as publisher_name,
        c.name as category_name,
        c.color as category_color,
        sl.label as shelf_label,
        (SELECT GROUP_CONCAT(a.name, ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) as author_names,
        (SELECT COUNT(*) FROM book_copies bc WHERE bc.book_id = b.id AND bc.status = 'available') as available_copies,
        (SELECT COUNT(*) FROM book_copies bc WHERE bc.book_id = b.id) as total_copy_count
      FROM books b
      LEFT JOIN publishers p ON p.id = b.publisher_id
      LEFT JOIN categories c ON c.id = b.category_id
      LEFT JOIN shelf_locations sl ON sl.id = b.shelf_id
      ${whereClause}
      ORDER BY b.${sortCol} ${sortOrder}
      LIMIT ? OFFSET ?
    `
    params.push(limit, offset)
    const books = db.prepare(query).all(...params)

    return { books, total, page, limit, totalPages: Math.ceil(total / limit) }
  }

  getById(id) {
    const db = getConnection()
    const book = db.prepare(`
      SELECT b.*,
        p.name as publisher_name,
        c.name as category_name,
        c.color as category_color,
        sl.label as shelf_label,
        sl.block as shelf_block,
        sl.row as shelf_row,
        sl.shelf as shelf_shelf
      FROM books b
      LEFT JOIN publishers p ON p.id = b.publisher_id
      LEFT JOIN categories c ON c.id = b.category_id
      LEFT JOIN shelf_locations sl ON sl.id = b.shelf_id
      WHERE b.id = ?
    `).get(id)

    if (!book) return null

    book.authors = db.prepare(`
      SELECT a.id, a.name, ba.role
      FROM book_authors ba
      JOIN authors a ON a.id = ba.author_id
      WHERE ba.book_id = ?
    `).all(id)

    book.copies = db.prepare(`
      SELECT bc.*,
        (SELECT COUNT(*) FROM transactions t WHERE t.copy_id = bc.id) as transaction_count
      FROM book_copies bc
      WHERE bc.book_id = ?
      ORDER BY bc.copy_number
    `).all(id)

    return book
  }

  create(data) {
    const db = getConnection()
    const result = db.transaction(() => {
      // Ensure publisher exists
      let publisherId = null
      if (data.publisher) {
        const existing = db.prepare('SELECT id FROM publishers WHERE name = ? COLLATE NOCASE').get(data.publisher)
        if (existing) {
          publisherId = existing.id
        } else {
          publisherId = db.prepare('INSERT INTO publishers (name) VALUES (?)').run(data.publisher).lastInsertRowid
        }
      }

      // Insert book
      const bookResult = db.prepare(`
        INSERT INTO books (title, subtitle, isbn, publisher_id, category_id, shelf_id, edition, language, subject, keywords, description, cover_path, price, purchase_date, vendor)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        data.title, data.subtitle || null, data.isbn || null,
        publisherId, data.categoryId || null, data.shelfId || null,
        data.edition || null, data.language || 'English',
        data.subject || null, data.keywords || null, data.description || null,
        data.coverPath || null, data.price || null, data.purchaseDate || null,
        data.vendor || null
      )
      const bookId = bookResult.lastInsertRowid

      // Handle authors
      if (data.authors && data.authors.length > 0) {
        for (const authorData of data.authors) {
          let authorId
          const existing = db.prepare('SELECT id FROM authors WHERE name = ? COLLATE NOCASE').get(authorData.name)
          if (existing) {
            authorId = existing.id
          } else {
            authorId = db.prepare('INSERT INTO authors (name) VALUES (?)').run(authorData.name).lastInsertRowid
          }
          db.prepare('INSERT INTO book_authors (book_id, author_id, role) VALUES (?, ?, ?)').run(bookId, authorId, authorData.role || 'author')
        }
      }

      // Generate copies
      const copyCount = data.copies || 1
      const prefix = db.prepare("SELECT value FROM settings WHERE key = 'barcode.prefix'").get()?.value || 'LIB'
      const nextNum = db.prepare("SELECT value FROM settings WHERE key = 'barcode.next_book_number'").get()?.value || '1'
      let currentNum = parseInt(nextNum)

      for (let i = 1; i <= copyCount; i++) {
        const barcode = `${prefix}${String(currentNum).padStart(6, '0')}`
        db.prepare(`
          INSERT INTO book_copies (book_id, copy_number, barcode, qr_data, status)
          VALUES (?, ?, ?, ?, 'available')
        `).run(bookId, i, barcode, JSON.stringify({ type: 'book', bookId, barcode }))
        currentNum++
      }

      // Update counters
      db.prepare("UPDATE settings SET value = ? WHERE key = 'barcode.next_book_number'").run(String(currentNum))
      db.prepare('UPDATE books SET total_copies = ? WHERE id = ?').run(copyCount, bookId)

      // Update FTS index
      this._updateBookFts(db, bookId)

      return bookId
    })()

    return { success: true, id: result }
  }

  update(id, data) {
    const db = getConnection()
    db.transaction(() => {
      let publisherId = null
      if (data.publisher) {
        const existing = db.prepare('SELECT id FROM publishers WHERE name = ? COLLATE NOCASE').get(data.publisher)
        if (existing) {
          publisherId = existing.id
        } else {
          publisherId = db.prepare('INSERT INTO publishers (name) VALUES (?)').run(data.publisher).lastInsertRowid
        }
      }

      db.prepare(`
        UPDATE books SET title=?, subtitle=?, isbn=?, publisher_id=?, category_id=?, shelf_id=?,
        edition=?, language=?, subject=?, keywords=?, description=?, cover_path=?,
        price=?, purchase_date=?, vendor=?, updated_at=datetime('now')
        WHERE id=?
      `).run(
        data.title, data.subtitle || null, data.isbn || null,
        publisherId, data.categoryId || null, data.shelfId || null,
        data.edition || null, data.language || 'English',
        data.subject || null, data.keywords || null, data.description || null,
        data.coverPath || null, data.price || null, data.purchaseDate || null,
        data.vendor || null, id
      )

      // Update authors
      if (data.authors) {
        db.prepare('DELETE FROM book_authors WHERE book_id = ?').run(id)
        for (const authorData of data.authors) {
          let authorId
          const existing = db.prepare('SELECT id FROM authors WHERE name = ? COLLATE NOCASE').get(authorData.name)
          if (existing) {
            authorId = existing.id
          } else {
            authorId = db.prepare('INSERT INTO authors (name) VALUES (?)').run(authorData.name).lastInsertRowid
          }
          db.prepare('INSERT INTO book_authors (book_id, author_id, role) VALUES (?, ?, ?)').run(id, authorId, authorData.role || 'author')
        }
      }

      this._updateBookFts(db, id)
    })()

    return { success: true }
  }

  delete(id) {
    const db = getConnection()
    // Check if any copies are currently issued
    const issued = db.prepare(`
      SELECT COUNT(*) as c FROM book_copies bc
      JOIN transactions t ON t.copy_id = bc.id
      WHERE bc.book_id = ? AND t.status = 'issued'
    `).get(id)
    if (issued.c > 0) {
      return { success: false, error: 'Cannot delete: book has issued copies' }
    }
    db.prepare('DELETE FROM books_fts WHERE rowid = ?').run(id)
    db.prepare('DELETE FROM books WHERE id = ?').run(id)
    return { success: true }
  }

  addCopy(bookId) {
    const db = getConnection()
    const maxCopy = db.prepare('SELECT MAX(copy_number) as max FROM book_copies WHERE book_id = ?').get(bookId)
    const nextCopy = (maxCopy.max || 0) + 1
    const prefix = db.prepare("SELECT value FROM settings WHERE key = 'barcode.prefix'").get()?.value || 'LIB'
    const nextNum = db.prepare("SELECT value FROM settings WHERE key = 'barcode.next_book_number'").get()?.value || '1'
    const barcode = `${prefix}${String(parseInt(nextNum)).padStart(6, '0')}`

    db.prepare(`INSERT INTO book_copies (book_id, copy_number, barcode, qr_data) VALUES (?, ?, ?, ?)`).run(
      bookId, nextCopy, barcode, JSON.stringify({ type: 'book', bookId, barcode })
    )
    db.prepare("UPDATE settings SET value = ? WHERE key = 'barcode.next_book_number'").run(String(parseInt(nextNum) + 1))
    db.prepare('UPDATE books SET total_copies = total_copies + 1, updated_at = datetime(\'now\') WHERE id = ?').run(bookId)

    this._updateBookFts(db, bookId)
    return { success: true, barcode }
  }

  updateCopyStatus(copyId, status, notes) {
    const db = getConnection()
    db.prepare('UPDATE book_copies SET status = ?, notes = ?, updated_at = datetime(\'now\') WHERE id = ?').run(status, notes || null, copyId)
    return { success: true }
  }

  getCopyByBarcode(barcode) {
    const db = getConnection()
    return db.prepare(`
      SELECT bc.*, b.title as book_title, b.isbn,
        (SELECT GROUP_CONCAT(a.name, ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) as author_names
      FROM book_copies bc
      JOIN books b ON b.id = bc.book_id
      WHERE bc.barcode = ?
    `).get(barcode)
  }

  getCategories() {
    const db = getConnection()
    return db.prepare(`
      SELECT c.*, (SELECT COUNT(*) FROM books WHERE category_id = c.id) as book_count
      FROM categories c ORDER BY c.name
    `).all()
  }

  getPublishers() {
    const db = getConnection()
    return db.prepare(`
      SELECT p.*, (SELECT COUNT(*) FROM books WHERE publisher_id = p.id) as book_count
      FROM publishers p ORDER BY p.name
    `).all()
  }

  getAuthors() {
    const db = getConnection()
    return db.prepare(`
      SELECT a.*, (SELECT COUNT(*) FROM book_authors WHERE author_id = a.id) as book_count
      FROM authors a ORDER BY a.name
    `).all()
  }

  getShelfLocations() {
    const db = getConnection()
    return db.prepare(`
      SELECT sl.*, (SELECT COUNT(*) FROM books WHERE shelf_id = sl.id) as book_count
      FROM shelf_locations sl ORDER BY sl.block, sl.row, sl.shelf
    `).all()
  }

  getLanguages() {
    const db = getConnection()
    return db.prepare('SELECT DISTINCT language FROM books WHERE language IS NOT NULL ORDER BY language').all().map(r => r.language)
  }

  _updateBookFts(db, bookId) {
    // Delete old FTS entry
    try { db.prepare('DELETE FROM books_fts WHERE rowid = ?').run(bookId) } catch(e) {}

    // Get data for FTS
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(bookId)
    if (!book) return

    const authors = db.prepare(`
      SELECT GROUP_CONCAT(a.name, ' ') FROM book_authors ba
      JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = ?
    `).get(bookId)

    const publisher = db.prepare('SELECT name FROM publishers WHERE id = ?').get(book.publisher_id)
    const category = db.prepare('SELECT name FROM categories WHERE id = ?').get(book.category_id)
    const shelf = db.prepare('SELECT label FROM shelf_locations WHERE id = ?').get(book.shelf_id)
    const barcodes = db.prepare('SELECT GROUP_CONCAT(barcode, \' \') as barcodes FROM book_copies WHERE book_id = ?').get(bookId)

    db.prepare(`
      INSERT INTO books_fts (rowid, title, subtitle, isbn, subject, keywords, description,
        author_names, publisher_name, category_name, shelf_label, barcode_list)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      bookId,
      book.title || '',
      book.subtitle || '',
      book.isbn || '',
      book.subject || '',
      book.keywords || '',
      book.description || '',
      authors?.['GROUP_CONCAT(a.name, \' \')'] || '',
      publisher?.name || '',
      category?.name || '',
      shelf?.label || '',
      barcodes?.barcodes || ''
    )
  }

  rebuildFtsIndex() {
    const db = getConnection()
    db.prepare("DELETE FROM books_fts").run()
    const books = db.prepare('SELECT id FROM books').all()
    const rebuild = db.transaction(() => {
      for (const book of books) {
        this._updateBookFts(db, book.id)
      }
    })
    rebuild()
    return { success: true, count: books.length }
  }
}

export default new BooksService()
