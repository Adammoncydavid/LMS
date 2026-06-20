import { getConnection  } from '../database/connection'

class MembersService {
  getAll({ page = 1, limit = 50, search, status, membershipType, sort = 'name', order = 'asc' } = {}) {
    const db = getConnection()
    let where = []
    let params = []

    if (search) {
      where.push(`(m.name LIKE ? OR m.member_id LIKE ? OR m.phone LIKE ? OR m.email LIKE ?)`)
      const s = `%${search}%`
      params.push(s, s, s, s)
    }
    if (status) { where.push('m.status = ?'); params.push(status) }
    if (membershipType) { where.push('m.membership_type = ?'); params.push(membershipType) }

    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : ''
    const validSorts = ['name', 'member_id', 'join_date', 'expiry_date', 'membership_type']
    const sortCol = validSorts.includes(sort) ? sort : 'name'
    const sortOrder = order === 'desc' ? 'DESC' : 'ASC'
    const offset = (page - 1) * limit

    const total = db.prepare(`SELECT COUNT(*) as total FROM members m ${whereClause}`).get(...params).total

    const members = db.prepare(`
      SELECT m.*,
        (SELECT COUNT(*) FROM transactions t WHERE t.member_id = m.id AND t.status = 'issued') as active_borrows,
        (SELECT COALESCE(SUM(f.amount - f.paid_amount), 0) FROM fines f WHERE f.member_id = m.id AND f.status IN ('pending','partial')) as outstanding_fines
      FROM members m
      ${whereClause}
      ORDER BY m.${sortCol} ${sortOrder}
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset)

    return { members, total, page, limit, totalPages: Math.ceil(total / limit) }
  }

  getById(id) {
    const db = getConnection()
    const member = db.prepare(`
      SELECT m.*,
        (SELECT COUNT(*) FROM transactions t WHERE t.member_id = m.id AND t.status = 'issued') as active_borrows,
        (SELECT COALESCE(SUM(f.amount - f.paid_amount), 0) FROM fines f WHERE f.member_id = m.id AND f.status IN ('pending','partial')) as outstanding_fines
      FROM members m WHERE m.id = ?
    `).get(id)

    if (!member) return null

    member.borrowHistory = db.prepare(`
      SELECT t.*, bc.barcode, b.title as book_title,
        (SELECT GROUP_CONCAT(a.name, ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) as author_names
      FROM transactions t
      JOIN book_copies bc ON bc.id = t.copy_id
      JOIN books b ON b.id = bc.book_id
      WHERE t.member_id = ?
      ORDER BY t.created_at DESC
      LIMIT 100
    `).all(id)

    member.fineHistory = db.prepare(`
      SELECT f.*, b.title as book_title
      FROM fines f
      LEFT JOIN transactions t ON t.id = f.transaction_id
      LEFT JOIN book_copies bc ON bc.id = t.copy_id
      LEFT JOIN books b ON b.id = bc.book_id
      WHERE f.member_id = ?
      ORDER BY f.created_at DESC
    `).all(id)

    member.activeReservations = db.prepare(`
      SELECT r.*, b.title as book_title
      FROM reservations r
      JOIN books b ON b.id = r.book_id
      WHERE r.member_id = ? AND r.status IN ('waiting','ready')
      ORDER BY r.reserved_date DESC
    `).all(id)

    return member
  }

  getByMemberId(memberId) {
    const db = getConnection()
    return db.prepare(`
      SELECT m.*,
        (SELECT COUNT(*) FROM transactions t WHERE t.member_id = m.id AND t.status = 'issued') as active_borrows,
        (SELECT COALESCE(SUM(f.amount - f.paid_amount), 0) FROM fines f WHERE f.member_id = m.id AND f.status IN ('pending','partial')) as outstanding_fines
      FROM members m WHERE m.member_id = ?
    `).get(memberId)
  }

  create(data) {
    const db = getConnection()
    // Generate member ID
    let memberId = data.memberId
    if (!memberId) {
      const prefix = db.prepare("SELECT value FROM settings WHERE key = 'member.id_prefix'").get()?.value || 'MEM'
      const nextNum = db.prepare("SELECT value FROM settings WHERE key = 'member.next_number'").get()?.value || '1'
      memberId = `${prefix}${String(parseInt(nextNum)).padStart(5, '0')}`
      db.prepare("UPDATE settings SET value = ? WHERE key = 'member.next_number'").run(String(parseInt(nextNum) + 1))
    }

    // Look up borrowing limit from membership type
    let borrowingLimit = data.borrowingLimit || 3
    if (data.membershipType) {
      const mt = db.prepare('SELECT borrowing_limit FROM membership_types WHERE name = ?').get(data.membershipType)
      if (mt) borrowingLimit = mt.borrowing_limit
    }

    const result = db.prepare(`
      INSERT INTO members (member_id, name, phone, email, address, photo_path, membership_type, borrowing_limit, join_date, expiry_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      memberId, data.name, data.phone || null, data.email || null,
      data.address || null, data.photoPath || null,
      data.membershipType || 'General', borrowingLimit,
      data.joinDate || new Date().toISOString().split('T')[0],
      data.expiryDate || null
    )

    // Update FTS
    this._updateMemberFts(db, result.lastInsertRowid)

    return { success: true, id: result.lastInsertRowid, memberId }
  }

  update(id, data) {
    const db = getConnection()
    const fields = []
    const values = []

    const fieldMap = {
      name: 'name', phone: 'phone', email: 'email', address: 'address',
      photoPath: 'photo_path', membershipType: 'membership_type',
      borrowingLimit: 'borrowing_limit', expiryDate: 'expiry_date', status: 'status'
    }

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`)
        values.push(data[key])
      }
    }
    fields.push("updated_at = datetime('now')")
    values.push(id)

    db.prepare(`UPDATE members SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    this._updateMemberFts(db, id)
    return { success: true }
  }

  delete(id) {
    const db = getConnection()
    const active = db.prepare(`SELECT COUNT(*) as c FROM transactions WHERE member_id = ? AND status = 'issued'`).get(id)
    if (active.c > 0) {
      return { success: false, error: 'Cannot delete: member has active loans' }
    }
    const outstanding = db.prepare(`SELECT COALESCE(SUM(amount - paid_amount), 0) as total FROM fines WHERE member_id = ? AND status IN ('pending','partial')`).get(id)
    if (outstanding.total > 0) {
      return { success: false, error: 'Cannot delete: member has outstanding fines' }
    }
    try { db.prepare('DELETE FROM members_fts WHERE rowid = ?').run(id) } catch(e) {}
    db.prepare('DELETE FROM members WHERE id = ?').run(id)
    return { success: true }
  }

  getMembershipTypes() {
    const db = getConnection()
    return db.prepare('SELECT * FROM membership_types WHERE is_active = 1 ORDER BY name').all()
  }

  _updateMemberFts(db, memberId) {
    try { db.prepare('DELETE FROM members_fts WHERE rowid = ?').run(memberId) } catch(e) {}
    const member = db.prepare('SELECT * FROM members WHERE id = ?').get(memberId)
    if (!member) return
    db.prepare(`INSERT INTO members_fts (rowid, member_id, name, phone, email) VALUES (?, ?, ?, ?, ?)`).run(
      memberId, member.member_id || '', member.name || '', member.phone || '', member.email || ''
    )
  }

  rebuildFtsIndex() {
    const db = getConnection()
    db.prepare("DELETE FROM members_fts").run()
    const members = db.prepare('SELECT id FROM members').all()
    const rebuild = db.transaction(() => {
      for (const m of members) {
        this._updateMemberFts(db, m.id)
      }
    })
    rebuild()
    return { success: true, count: members.length }
  }
}

export default new MembersService()
