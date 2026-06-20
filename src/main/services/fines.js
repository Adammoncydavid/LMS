import { getConnection  } from '../database/connection'

class FinesService {
  getAll({ page = 1, limit = 50, status, memberId } = {}) {
    const db = getConnection()
    let where = []
    let params = []
    if (status) { where.push('f.status = ?'); params.push(status) }
    if (memberId) { where.push('f.member_id = ?'); params.push(memberId) }

    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : ''
    const offset = (page - 1) * limit
    const total = db.prepare(`SELECT COUNT(*) as total FROM fines f ${whereClause}`).get(...params).total

    const fines = db.prepare(`
      SELECT f.*, m.name as member_name, m.member_id as member_code,
        b.title as book_title, bc.barcode
      FROM fines f
      JOIN members m ON m.id = f.member_id
      LEFT JOIN transactions t ON t.id = f.transaction_id
      LEFT JOIN book_copies bc ON bc.id = t.copy_id
      LEFT JOIN books b ON b.id = bc.book_id
      ${whereClause}
      ORDER BY f.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset)

    return { fines, total, page, limit, totalPages: Math.ceil(total / limit) }
  }

  payFine(fineId, amount) {
    const db = getConnection()
    return db.transaction(() => {
      const fine = db.prepare('SELECT * FROM fines WHERE id = ?').get(fineId)
      if (!fine) return { success: false, error: 'Fine not found' }

      const newPaid = fine.paid_amount + amount
      const remaining = fine.amount - newPaid
      let newStatus = 'partial'
      if (remaining <= 0) newStatus = 'paid'

      db.prepare(`UPDATE fines SET paid_amount = ?, status = ?, paid_at = datetime('now') WHERE id = ?`).run(
        Math.min(newPaid, fine.amount), newStatus, fineId
      )

      return { success: true, status: newStatus, remaining: Math.max(0, remaining) }
    })()
  }

  waiveFine(fineId, reason) {
    const db = getConnection()
    db.prepare(`UPDATE fines SET status = 'waived', notes = ?, paid_at = datetime('now') WHERE id = ?`).run(reason || 'Waived', fineId)
    return { success: true }
  }

  createManualFine(memberId, fineType, amount, notes) {
    const db = getConnection()
    const result = db.prepare(`
      INSERT INTO fines (member_id, fine_type, amount, notes) VALUES (?, ?, ?, ?)
    `).run(memberId, fineType, amount, notes || null)
    return { success: true, id: result.lastInsertRowid }
  }

  getSummary() {
    const db = getConnection()
    const summary = db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN status IN ('pending','partial') THEN amount - paid_amount ELSE 0 END), 0) as total_outstanding,
        COALESCE(SUM(paid_amount), 0) as total_collected,
        COUNT(CASE WHEN status IN ('pending','partial') THEN 1 END) as pending_count,
        COUNT(CASE WHEN status = 'paid' THEN 1 END) as paid_count,
        COUNT(CASE WHEN status = 'waived' THEN 1 END) as waived_count
      FROM fines
    `).get()
    return summary
  }

  getTodayCollection() {
    const db = getConnection()
    return db.prepare(`
      SELECT COALESCE(SUM(paid_amount), 0) as today_total
      FROM fines WHERE paid_at >= date('now') AND status IN ('paid','partial')
    `).get()
  }

  getFineRules() {
    const db = getConnection()
    return db.prepare('SELECT * FROM fine_rules ORDER BY fine_type, membership_type').all()
  }

  updateFineRule(id, data) {
    const db = getConnection()
    db.prepare(`
      UPDATE fine_rules SET name=?, fine_type=?, membership_type=?, calculation=?, amount=?, max_amount=?, grace_days=?, is_active=?
      WHERE id=?
    `).run(data.name, data.fineType, data.membershipType, data.calculation, data.amount, data.maxAmount, data.graceDays, data.isActive ? 1 : 0, id)
    return { success: true }
  }
}

export default new FinesService()
