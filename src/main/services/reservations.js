import { getConnection  } from '../database/connection'

class ReservationsService {
  create(bookId, memberId) {
    const db = getConnection()

    return db.transaction(() => {
      // Check if member already has a reservation for this book
      const existing = db.prepare(`
        SELECT id FROM reservations WHERE book_id = ? AND member_id = ? AND status IN ('waiting','ready')
      `).get(bookId, memberId)
      if (existing) return { success: false, error: 'Member already has a reservation for this book' }

      // Check member reservation limit
      const member = db.prepare(`
        SELECT m.*, mt.reservation_limit FROM members m
        LEFT JOIN membership_types mt ON mt.name = m.membership_type
        WHERE m.id = ?
      `).get(memberId)
      if (!member) return { success: false, error: 'Member not found' }

      const activeReservations = db.prepare(`
        SELECT COUNT(*) as c FROM reservations WHERE member_id = ? AND status IN ('waiting','ready')
      `).get(memberId)
      const limit = member.reservation_limit || 3
      if (activeReservations.c >= limit) {
        return { success: false, error: `Member has reached reservation limit (${limit})` }
      }

      // Get next queue position
      const maxPos = db.prepare(`
        SELECT COALESCE(MAX(queue_position), 0) as max FROM reservations WHERE book_id = ? AND status = 'waiting'
      `).get(bookId)

      // Calculate expiry
      const expiryDays = parseInt(db.prepare("SELECT value FROM settings WHERE key = 'circulation.reservation_expiry_days'").get()?.value || '3')
      const expiryDate = new Date(Date.now() + expiryDays * 86400000).toISOString().split('T')[0]

      // Check if any copy is available right now
      const availableCopy = db.prepare(`
        SELECT id FROM book_copies WHERE book_id = ? AND status = 'available' LIMIT 1
      `).get(bookId)

      const status = availableCopy ? 'ready' : 'waiting'

      const result = db.prepare(`
        INSERT INTO reservations (book_id, member_id, queue_position, expiry_date, status)
        VALUES (?, ?, ?, ?, ?)
      `).run(bookId, memberId, maxPos.max + 1, expiryDate, status)

      if (status === 'ready') {
        db.prepare(`
          INSERT INTO notifications (type, title, message, severity, related_type, related_id)
          VALUES ('reservation_ready', 'Book Available', ?, 'info', 'reservation', ?)
        `).run(`Reserved book is available for pickup`, result.lastInsertRowid)
      }

      return { success: true, id: result.lastInsertRowid, queuePosition: maxPos.max + 1, status }
    })()
  }

  cancel(reservationId) {
    const db = getConnection()
    db.prepare("UPDATE reservations SET status = 'cancelled' WHERE id = ?").run(reservationId)
    return { success: true }
  }

  getByBook(bookId) {
    const db = getConnection()
    return db.prepare(`
      SELECT r.*, m.name as member_name, m.member_id as member_code, m.phone
      FROM reservations r
      JOIN members m ON m.id = r.member_id
      WHERE r.book_id = ? AND r.status IN ('waiting','ready')
      ORDER BY r.queue_position ASC
    `).all(bookId)
  }

  getAll({ page = 1, limit = 50, status } = {}) {
    const db = getConnection()
    let where = []
    let params = []
    if (status) { where.push('r.status = ?'); params.push(status) }

    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : ''
    const offset = (page - 1) * limit

    const total = db.prepare(`SELECT COUNT(*) as total FROM reservations r ${whereClause}`).get(...params).total

    const reservations = db.prepare(`
      SELECT r.*, b.title as book_title,
        m.name as member_name, m.member_id as member_code,
        (SELECT COUNT(*) FROM book_copies bc WHERE bc.book_id = b.id AND bc.status = 'available') as available_copies
      FROM reservations r
      JOIN books b ON b.id = r.book_id
      JOIN members m ON m.id = r.member_id
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset)

    return { reservations, total, page, limit, totalPages: Math.ceil(total / limit) }
  }

  expireOld() {
    const db = getConnection()
    const expired = db.prepare(`
      UPDATE reservations SET status = 'expired'
      WHERE status IN ('waiting', 'ready') AND expiry_date < date('now')
    `).run()
    return { expired: expired.changes }
  }
}

export default new ReservationsService()
