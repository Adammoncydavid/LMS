import { getConnection  } from '../database/connection'

class CirculationService {
  issueBook(barcode, memberId, issuedBy, dueDateOverride) {
    const db = getConnection()

    return db.transaction(() => {
      // Find the copy
      const copy = db.prepare(`
        SELECT bc.*, b.title, b.id as book_id
        FROM book_copies bc
        JOIN books b ON b.id = bc.book_id
        WHERE bc.barcode = ?
      `).get(barcode)

      if (!copy) return { success: false, error: 'Book not found with this barcode' }
      if (copy.status !== 'available') return { success: false, error: `Book is currently ${copy.status}` }

      // Find the member
      const member = db.prepare(`
        SELECT m.*, mt.loan_days, mt.borrowing_limit as type_limit
        FROM members m
        LEFT JOIN membership_types mt ON mt.name = m.membership_type
        WHERE (m.id = ? OR m.member_id = ?) AND m.status = 'active'
      `).get(memberId, memberId)

      if (!member) return { success: false, error: 'Member not found or inactive' }

      // Check borrowing limit
      const activeLoans = db.prepare(`
        SELECT COUNT(*) as c FROM transactions WHERE member_id = ? AND status = 'issued'
      `).get(member.id)

      const limit = member.type_limit || member.borrowing_limit || 3
      if (activeLoans.c >= limit) {
        return { success: false, error: `Member has reached borrowing limit (${limit})` }
      }

      // Check for outstanding fines
      const fines = db.prepare(`
        SELECT COALESCE(SUM(amount - paid_amount), 0) as total
        FROM fines WHERE member_id = ? AND status IN ('pending','partial')
      `).get(member.id)

      if (fines.total > 50) {
        return { success: false, error: `Member has outstanding fines of $${fines.total.toFixed(2)}` }
      }

      // Check member expiry
      if (member.expiry_date && member.expiry_date < new Date().toISOString().split('T')[0]) {
        return { success: false, error: 'Member membership has expired' }
      }

      // Calculate due date
      const loanDays = member.loan_days || parseInt(db.prepare("SELECT value FROM settings WHERE key = 'circulation.default_loan_days'").get()?.value || '14')
      const dueDate = dueDateOverride || new Date(Date.now() + loanDays * 86400000).toISOString().split('T')[0]

      // Create transaction
      const result = db.prepare(`
        INSERT INTO transactions (copy_id, member_id, due_date, issued_by)
        VALUES (?, ?, ?, ?)
      `).run(copy.id, member.id, dueDate, issuedBy)

      // Update copy status
      db.prepare("UPDATE book_copies SET status = 'issued', updated_at = datetime('now') WHERE id = ?").run(copy.id)

      // Check if there was a reservation for this book by this member
      const reservation = db.prepare(`
        SELECT id FROM reservations
        WHERE book_id = ? AND member_id = ? AND status IN ('waiting', 'ready')
      `).get(copy.book_id, member.id)

      if (reservation) {
        db.prepare("UPDATE reservations SET status = 'fulfilled' WHERE id = ?").run(reservation.id)
      }

      // Audit log
      db.prepare(`INSERT INTO audit_log (user_id, action, entity_type, entity_id, details) VALUES (?, 'issue', 'transaction', ?, ?)`).run(
        issuedBy, result.lastInsertRowid,
        JSON.stringify({ bookTitle: copy.title, barcode, memberName: member.name, memberId: member.member_id, dueDate })
      )

      return {
        success: true,
        transaction: {
          id: result.lastInsertRowid,
          bookTitle: copy.title,
          barcode,
          memberName: member.name,
          memberId: member.member_id,
          issueDate: new Date().toISOString(),
          dueDate
        }
      }
    })()
  }

  returnBook(barcode, returnedBy) {
    const db = getConnection()

    return db.transaction(() => {
      const copy = db.prepare(`
        SELECT bc.*, b.title, b.id as book_id
        FROM book_copies bc
        JOIN books b ON b.id = bc.book_id
        WHERE bc.barcode = ?
      `).get(barcode)

      if (!copy) return { success: false, error: 'Book not found with this barcode' }
      if (copy.status !== 'issued') return { success: false, error: `Book is not currently issued (status: ${copy.status})` }

      // Find active transaction
      const transaction = db.prepare(`
        SELECT t.*, m.name as member_name, m.member_id as member_code
        FROM transactions t
        JOIN members m ON m.id = t.member_id
        WHERE t.copy_id = ? AND t.status = 'issued'
        ORDER BY t.issue_date DESC LIMIT 1
      `).get(copy.id)

      if (!transaction) return { success: false, error: 'No active transaction found for this copy' }

      // Calculate fine if overdue
      let fineAmount = 0
      let fineId = null
      const today = new Date().toISOString().split('T')[0]
      if (today > transaction.due_date) {
        const dueDate = new Date(transaction.due_date)
        const returnDate = new Date(today)
        const daysOverdue = Math.ceil((returnDate - dueDate) / 86400000)

        // Get fine rules
        const fineRule = db.prepare(`
          SELECT * FROM fine_rules WHERE fine_type = 'late' AND is_active = 1
          AND (membership_type = 'all' OR membership_type = (SELECT membership_type FROM members WHERE id = ?))
          ORDER BY membership_type DESC LIMIT 1
        `).get(transaction.member_id)

        if (fineRule) {
          const effectiveDays = Math.max(0, daysOverdue - (fineRule.grace_days || 0))
          if (effectiveDays > 0) {
            if (fineRule.calculation === 'per_day') {
              fineAmount = effectiveDays * fineRule.amount
              if (fineRule.max_amount) fineAmount = Math.min(fineAmount, fineRule.max_amount)
            } else {
              fineAmount = fineRule.amount
            }

            const fineResult = db.prepare(`
              INSERT INTO fines (member_id, transaction_id, fine_type, amount)
              VALUES (?, ?, 'late', ?)
            `).run(transaction.member_id, transaction.id, fineAmount)
            fineId = fineResult.lastInsertRowid
          }
        }
      }

      // Update transaction
      db.prepare(`
        UPDATE transactions SET status = 'returned', return_date = datetime('now'), returned_by = ?
        WHERE id = ?
      `).run(returnedBy, transaction.id)

      // Update copy status
      db.prepare("UPDATE book_copies SET status = 'available', updated_at = datetime('now') WHERE id = ?").run(copy.id)

      // Check if someone is waiting for this book
      const nextReservation = db.prepare(`
        SELECT r.*, m.name as member_name
        FROM reservations r
        JOIN members m ON m.id = r.member_id
        WHERE r.book_id = ? AND r.status = 'waiting'
        ORDER BY r.queue_position ASC LIMIT 1
      `).get(copy.book_id)

      if (nextReservation) {
        db.prepare("UPDATE reservations SET status = 'ready', notified_at = datetime('now') WHERE id = ?").run(nextReservation.id)
        db.prepare(`
          INSERT INTO notifications (type, title, message, severity, related_type, related_id)
          VALUES ('reservation_ready', 'Book Available', ?, 'info', 'reservation', ?)
        `).run(`"${copy.title}" is now available for ${nextReservation.member_name}`, nextReservation.id)
      }

      // Audit log
      db.prepare(`INSERT INTO audit_log (user_id, action, entity_type, entity_id, details) VALUES (?, 'return', 'transaction', ?, ?)`).run(
        returnedBy, transaction.id,
        JSON.stringify({ bookTitle: copy.title, barcode, memberName: transaction.member_name, fineAmount })
      )

      return {
        success: true,
        transaction: {
          id: transaction.id,
          bookTitle: copy.title,
          barcode,
          memberName: transaction.member_name,
          memberId: transaction.member_code,
          issueDate: transaction.issue_date,
          dueDate: transaction.due_date,
          returnDate: today,
          fineAmount,
          fineId,
          reservationAlert: nextReservation ? `${copy.title} is reserved by ${nextReservation.member_name}` : null
        }
      }
    })()
  }

  renewBook(transactionId, renewedBy) {
    const db = getConnection()

    return db.transaction(() => {
      const transaction = db.prepare(`
        SELECT t.*, m.membership_type, bc.barcode, b.title,
          mt.renewal_limit, mt.loan_days
        FROM transactions t
        JOIN members m ON m.id = t.member_id
        JOIN book_copies bc ON bc.id = t.copy_id
        JOIN books b ON b.id = bc.book_id
        LEFT JOIN membership_types mt ON mt.name = m.membership_type
        WHERE t.id = ? AND t.status = 'issued'
      `).get(transactionId)

      if (!transaction) return { success: false, error: 'Transaction not found or not active' }

      const maxRenewals = transaction.renewal_limit || parseInt(db.prepare("SELECT value FROM settings WHERE key = 'circulation.max_renewals'").get()?.value || '2')
      if (transaction.renewed_count >= maxRenewals) {
        return { success: false, error: `Maximum renewals (${maxRenewals}) reached` }
      }

      // Check if book is reserved by someone else
      const reserved = db.prepare(`
        SELECT COUNT(*) as c FROM reservations
        WHERE book_id = (SELECT book_id FROM book_copies WHERE id = ?) AND status = 'waiting'
      `).get(transaction.copy_id)

      if (reserved.c > 0) {
        return { success: false, error: 'Cannot renew: book is reserved by another member' }
      }

      const loanDays = transaction.loan_days || 14
      const newDueDate = new Date(Date.now() + loanDays * 86400000).toISOString().split('T')[0]

      db.prepare(`
        UPDATE transactions SET due_date = ?, renewed_count = renewed_count + 1 WHERE id = ?
      `).run(newDueDate, transactionId)

      return {
        success: true,
        newDueDate,
        renewalsRemaining: maxRenewals - transaction.renewed_count - 1
      }
    })()
  }

  getActiveLoans({ page = 1, limit = 50, search, overdue } = {}) {
    const db = getConnection()
    let where = ["t.status = 'issued'"]
    let params = []

    if (overdue) {
      where.push("t.due_date < date('now')")
    }
    if (search) {
      where.push(`(b.title LIKE ? OR m.name LIKE ? OR m.member_id LIKE ? OR bc.barcode LIKE ?)`)
      const s = `%${search}%`
      params.push(s, s, s, s)
    }

    const whereClause = 'WHERE ' + where.join(' AND ')
    const offset = (page - 1) * limit

    const total = db.prepare(`
      SELECT COUNT(*) as total FROM transactions t
      JOIN book_copies bc ON bc.id = t.copy_id
      JOIN books b ON b.id = bc.book_id
      JOIN members m ON m.id = t.member_id
      ${whereClause}
    `).get(...params).total

    const loans = db.prepare(`
      SELECT t.*, bc.barcode, b.title as book_title, b.isbn,
        m.name as member_name, m.member_id as member_code, m.phone as member_phone,
        CASE WHEN t.due_date < date('now') THEN julianday('now') - julianday(t.due_date) ELSE 0 END as days_overdue,
        (SELECT GROUP_CONCAT(a.name, ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) as author_names
      FROM transactions t
      JOIN book_copies bc ON bc.id = t.copy_id
      JOIN books b ON b.id = bc.book_id
      JOIN members m ON m.id = t.member_id
      ${whereClause}
      ORDER BY t.due_date ASC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset)

    return { loans, total, page, limit, totalPages: Math.ceil(total / limit) }
  }

  getOverdueBooks() {
    return this.getActiveLoans({ overdue: true, limit: 1000 })
  }

  getTransactionHistory({ page = 1, limit = 50, memberId, copyId, dateFrom, dateTo } = {}) {
    const db = getConnection()
    let where = []
    let params = []

    if (memberId) { where.push('t.member_id = ?'); params.push(memberId) }
    if (copyId) { where.push('t.copy_id = ?'); params.push(copyId) }
    if (dateFrom) { where.push('t.issue_date >= ?'); params.push(dateFrom) }
    if (dateTo) { where.push('t.issue_date <= ?'); params.push(dateTo) }

    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : ''
    const offset = (page - 1) * limit

    const total = db.prepare(`SELECT COUNT(*) as total FROM transactions t ${whereClause}`).get(...params).total

    const transactions = db.prepare(`
      SELECT t.*, bc.barcode, b.title as book_title,
        m.name as member_name, m.member_id as member_code
      FROM transactions t
      JOIN book_copies bc ON bc.id = t.copy_id
      JOIN books b ON b.id = bc.book_id
      JOIN members m ON m.id = t.member_id
      ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset)

    return { transactions, total, page, limit, totalPages: Math.ceil(total / limit) }
  }
}

export default new CirculationService()
