import { getConnection  } from '../database/connection'

class SearchService {
  universalSearch(query, { limit = 30, type } = {}) {
    if (!query || query.trim().length === 0) return { results: [], total: 0 }

    const db = getConnection()
    const results = []
    const trimmed = query.trim()

    // Fast path: exact barcode/ISBN match
    if (!type || type === 'book') {
      const exactCopy = db.prepare(`
        SELECT bc.id as copy_id, bc.barcode, bc.status, b.id as book_id, b.title, b.isbn,
          (SELECT GROUP_CONCAT(a.name, ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) as author_names
        FROM book_copies bc
        JOIN books b ON b.id = bc.book_id
        WHERE bc.barcode = ? OR b.isbn = ?
      `).get(trimmed, trimmed)

      if (exactCopy) {
        results.push({
          type: 'book',
          id: exactCopy.book_id,
          title: exactCopy.title,
          subtitle: `${exactCopy.author_names || 'Unknown Author'} • Barcode: ${exactCopy.barcode} • ${exactCopy.status}`,
          isbn: exactCopy.isbn,
          barcode: exactCopy.barcode,
          relevance: 1000
        })
      }
    }

    // Fast path: exact member ID match
    if (!type || type === 'member') {
      const exactMember = db.prepare(`
        SELECT * FROM members WHERE member_id = ?
      `).get(trimmed)

      if (exactMember) {
        results.push({
          type: 'member',
          id: exactMember.id,
          title: exactMember.name,
          subtitle: `${exactMember.member_id} • ${exactMember.membership_type} • ${exactMember.phone || ''}`,
          memberId: exactMember.member_id,
          relevance: 1000
        })
      }
    }

    // FTS5 search for books
    if ((!type || type === 'book') && results.length < limit) {
      try {
        const ftsQuery = this._buildFtsQuery(trimmed)
        const bookResults = db.prepare(`
          SELECT b.id, b.title, b.subtitle, b.isbn, b.cover_path,
            bm.rank,
            (SELECT GROUP_CONCAT(a.name, ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) as author_names,
            c.name as category_name,
            (SELECT COUNT(*) FROM book_copies bc WHERE bc.book_id = b.id AND bc.status = 'available') as available_copies
          FROM books_fts bm
          JOIN books b ON b.id = bm.rowid
          LEFT JOIN categories c ON c.id = b.category_id
          WHERE books_fts MATCH ?
          ORDER BY bm.rank
          LIMIT ?
        `).all(ftsQuery, limit)

        for (const book of bookResults) {
          if (!results.find(r => r.type === 'book' && r.id === book.id)) {
            results.push({
              type: 'book',
              id: book.id,
              title: book.title,
              subtitle: `${book.author_names || 'Unknown Author'} • ${book.category_name || ''} • ${book.available_copies} available`,
              isbn: book.isbn,
              coverPath: book.cover_path,
              relevance: -book.rank
            })
          }
        }
      } catch (e) {
        // FTS query syntax error — fallback to LIKE
        const likeResults = db.prepare(`
          SELECT b.id, b.title, b.isbn,
            (SELECT GROUP_CONCAT(a.name, ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) as author_names,
            c.name as category_name,
            (SELECT COUNT(*) FROM book_copies bc WHERE bc.book_id = b.id AND bc.status = 'available') as available_copies
          FROM books b
          LEFT JOIN categories c ON c.id = b.category_id
          WHERE b.title LIKE ? OR b.isbn LIKE ?
          LIMIT ?
        `).all(`%${trimmed}%`, `%${trimmed}%`, limit)

        for (const book of likeResults) {
          if (!results.find(r => r.type === 'book' && r.id === book.id)) {
            results.push({
              type: 'book',
              id: book.id,
              title: book.title,
              subtitle: `${book.author_names || 'Unknown Author'} • ${book.category_name || ''} • ${book.available_copies} available`,
              isbn: book.isbn,
              relevance: 1
            })
          }
        }
      }
    }

    // FTS5 search for members
    if ((!type || type === 'member') && results.length < limit) {
      try {
        const ftsQuery = this._buildFtsQuery(trimmed)
        const memberResults = db.prepare(`
          SELECT m.*, mf.rank
          FROM members_fts mf
          JOIN members m ON m.id = mf.rowid
          WHERE members_fts MATCH ?
          ORDER BY mf.rank
          LIMIT ?
        `).all(ftsQuery, limit)

        for (const member of memberResults) {
          if (!results.find(r => r.type === 'member' && r.id === member.id)) {
            results.push({
              type: 'member',
              id: member.id,
              title: member.name,
              subtitle: `${member.member_id} • ${member.membership_type} • ${member.phone || ''}`,
              memberId: member.member_id,
              relevance: -member.rank
            })
          }
        }
      } catch (e) {
        const likeResults = db.prepare(`
          SELECT * FROM members WHERE name LIKE ? OR member_id LIKE ? OR phone LIKE ? LIMIT ?
        `).all(`%${trimmed}%`, `%${trimmed}%`, `%${trimmed}%`, limit)

        for (const member of likeResults) {
          if (!results.find(r => r.type === 'member' && r.id === member.id)) {
            results.push({
              type: 'member',
              id: member.id,
              title: member.name,
              subtitle: `${member.member_id} • ${member.membership_type} • ${member.phone || ''}`,
              memberId: member.member_id,
              relevance: 1
            })
          }
        }
      }
    }

    // Sort by relevance
    results.sort((a, b) => b.relevance - a.relevance)

    return { results: results.slice(0, limit), total: results.length }
  }

  _buildFtsQuery(input) {
    // Clean input for FTS5 syntax
    const cleaned = input.replace(/['"{}()\[\]]/g, '').trim()
    const tokens = cleaned.split(/\s+/).filter(t => t.length > 0)
    if (tokens.length === 0) return '""'
    // Use prefix matching for all tokens
    return tokens.map(t => `"${t}"*`).join(' ')
  }

  getRecentSearches(userId, limit = 10) {
    // Stored in memory for now (could be persisted)
    return []
  }
}

export default new SearchService()
