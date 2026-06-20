import { getConnection  } from '../database/connection'

class ReportsService {
  getDashboardStats() {
    const db = getConnection()

    const books = db.prepare(`
      SELECT
        COUNT(*) as total_books,
        (SELECT COUNT(*) FROM book_copies WHERE status = 'available') as available_copies,
        (SELECT COUNT(*) FROM book_copies WHERE status = 'issued') as issued_copies,
        (SELECT COUNT(*) FROM book_copies WHERE status = 'reserved') as reserved_copies,
        (SELECT COUNT(*) FROM book_copies WHERE status = 'lost') as lost_copies,
        (SELECT COUNT(*) FROM book_copies WHERE status = 'damaged') as damaged_copies,
        (SELECT COUNT(*) FROM book_copies) as total_copies
      FROM books
    `).get()

    const members = db.prepare(`
      SELECT
        COUNT(*) as total_members,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_members,
        COUNT(CASE WHEN status = 'expired' THEN 1 END) as expired_members
      FROM members
    `).get()

    const circulation = db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM transactions WHERE status = 'issued' AND due_date < date('now')) as overdue_count,
        (SELECT COUNT(*) FROM transactions WHERE status = 'issued' AND date(issue_date) = date('now')) as today_issues,
        (SELECT COUNT(*) FROM transactions WHERE status = 'returned' AND date(return_date) = date('now')) as today_returns,
        (SELECT COUNT(*) FROM books WHERE date(created_at) >= date('now', '-7 days')) as new_arrivals
    `).get()

    const fines = db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN status IN ('pending','partial') THEN amount - paid_amount ELSE 0 END), 0) as outstanding_fines,
        COALESCE(SUM(CASE WHEN paid_at >= date('now') THEN paid_amount ELSE 0 END), 0) as today_collection
      FROM fines
    `).get()

    const reservations = db.prepare(`
      SELECT COUNT(*) as active_reservations FROM reservations WHERE status IN ('waiting','ready')
    `).get()

    return {
      totalBooks: books.total_books,
      totalCopies: books.total_copies,
      availableCopies: books.available_copies,
      issuedCopies: books.issued_copies,
      reservedCopies: books.reserved_copies,
      lostCopies: books.lost_copies,
      damagedCopies: books.damaged_copies,
      totalMembers: members.total_members,
      activeMembers: members.active_members,
      expiredMembers: members.expired_members,
      overdueCount: circulation.overdue_count,
      todayIssues: circulation.today_issues,
      todayReturns: circulation.today_returns,
      newArrivals: circulation.new_arrivals,
      outstandingFines: fines.outstanding_fines,
      todayCollection: fines.today_collection,
      activeReservations: reservations.active_reservations
    }
  }

  getCirculationTrend(days = 7) {
    const db = getConnection()
    const data = []
    for (let i = days - 1; i >= 0; i--) {
      const row = db.prepare(`
        SELECT
          date('now', '-' || ? || ' days') as date,
          (SELECT COUNT(*) FROM transactions WHERE date(issue_date) = date('now', '-' || ? || ' days')) as issues,
          (SELECT COUNT(*) FROM transactions WHERE date(return_date) = date('now', '-' || ? || ' days') AND status = 'returned') as returns
      `).get(i, i, i)
      data.push(row)
    }
    return data
  }

  getCategoryDistribution() {
    const db = getConnection()
    return db.prepare(`
      SELECT c.name, c.color, COUNT(b.id) as count
      FROM categories c
      LEFT JOIN books b ON b.category_id = c.id
      GROUP BY c.id
      HAVING count > 0
      ORDER BY count DESC
      LIMIT 10
    `).all()
  }

  getMostBorrowedBooks(limit = 20) {
    const db = getConnection()
    return db.prepare(`
      SELECT b.id, b.title, b.isbn,
        (SELECT GROUP_CONCAT(a.name, ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) as author_names,
        COUNT(t.id) as borrow_count
      FROM books b
      JOIN book_copies bc ON bc.book_id = b.id
      JOIN transactions t ON t.copy_id = bc.id
      GROUP BY b.id
      ORDER BY borrow_count DESC
      LIMIT ?
    `).all(limit)
  }

  getLeastBorrowedBooks(limit = 20) {
    const db = getConnection()
    return db.prepare(`
      SELECT b.id, b.title, b.isbn,
        (SELECT GROUP_CONCAT(a.name, ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) as author_names,
        COALESCE((SELECT COUNT(*) FROM transactions t JOIN book_copies bc ON bc.id = t.copy_id WHERE bc.book_id = b.id), 0) as borrow_count
      FROM books b
      ORDER BY borrow_count ASC
      LIMIT ?
    `).all(limit)
  }

  getActiveMembers(limit = 20) {
    const db = getConnection()
    return db.prepare(`
      SELECT m.id, m.name, m.member_id, m.membership_type,
        COUNT(t.id) as borrow_count
      FROM members m
      JOIN transactions t ON t.member_id = m.id
      WHERE t.issue_date >= date('now', '-30 days')
      GROUP BY m.id
      ORDER BY borrow_count DESC
      LIMIT ?
    `).all(limit)
  }

  getMembershipExpiryReport(days = 30) {
    const db = getConnection()
    return db.prepare(`
      SELECT m.id, m.name, m.member_id, m.phone, m.membership_type, m.expiry_date,
        julianday(m.expiry_date) - julianday('now') as days_until_expiry
      FROM members m
      WHERE m.expiry_date IS NOT NULL AND m.expiry_date <= date('now', '+' || ? || ' days')
        AND m.status = 'active'
      ORDER BY m.expiry_date ASC
    `).all(days)
  }

  getInventoryReport() {
    const db = getConnection()
    return {
      byStatus: db.prepare(`
        SELECT status, COUNT(*) as count FROM book_copies GROUP BY status
      `).all(),
      byCategory: db.prepare(`
        SELECT c.name, COUNT(bc.id) as total_copies,
          SUM(CASE WHEN bc.status = 'available' THEN 1 ELSE 0 END) as available,
          SUM(CASE WHEN bc.status = 'issued' THEN 1 ELSE 0 END) as issued
        FROM categories c
        JOIN books b ON b.category_id = c.id
        JOIN book_copies bc ON bc.book_id = b.id
        GROUP BY c.id
        ORDER BY c.name
      `).all(),
      byShelf: db.prepare(`
        SELECT sl.label, COUNT(bc.id) as total_copies,
          SUM(CASE WHEN bc.status = 'available' THEN 1 ELSE 0 END) as available
        FROM shelf_locations sl
        JOIN books b ON b.shelf_id = sl.id
        JOIN book_copies bc ON bc.book_id = b.id
        GROUP BY sl.id
        ORDER BY sl.label
      `).all()
    }
  }

  getCirculationReport(dateFrom, dateTo) {
    const db = getConnection()
    let where = []
    let params = []
    if (dateFrom) { where.push('t.issue_date >= ?'); params.push(dateFrom) }
    if (dateTo) { where.push('t.issue_date <= ?'); params.push(dateTo) }
    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : ''

    return {
      summary: db.prepare(`
        SELECT
          COUNT(*) as total_transactions,
          COUNT(CASE WHEN t.status = 'returned' THEN 1 END) as returned,
          COUNT(CASE WHEN t.status = 'issued' THEN 1 END) as active,
          COUNT(CASE WHEN t.status = 'overdue' OR (t.status = 'issued' AND t.due_date < date('now')) THEN 1 END) as overdue
        FROM transactions t ${whereClause}
      `).get(...params),
      details: db.prepare(`
        SELECT t.*, bc.barcode, b.title as book_title,
          m.name as member_name, m.member_id as member_code
        FROM transactions t
        JOIN book_copies bc ON bc.id = t.copy_id
        JOIN books b ON b.id = bc.book_id
        JOIN members m ON m.id = t.member_id
        ${whereClause}
        ORDER BY t.issue_date DESC
        LIMIT 1000
      `).all(...params)
    }
  }

  getFineCollectionReport(dateFrom, dateTo) {
    const db = getConnection()
    let where = []
    let params = []
    if (dateFrom) { where.push('f.created_at >= ?'); params.push(dateFrom) }
    if (dateTo) { where.push('f.created_at <= ?'); params.push(dateTo) }
    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : ''

    return db.prepare(`
      SELECT
        COALESCE(SUM(f.amount), 0) as total_fined,
        COALESCE(SUM(f.paid_amount), 0) as total_collected,
        COALESCE(SUM(CASE WHEN f.status IN ('pending','partial') THEN f.amount - f.paid_amount ELSE 0 END), 0) as outstanding,
        COUNT(*) as total_fines,
        COUNT(CASE WHEN f.fine_type = 'late' THEN 1 END) as late_fines,
        COUNT(CASE WHEN f.fine_type = 'lost' THEN 1 END) as lost_fines,
        COUNT(CASE WHEN f.fine_type = 'damage' THEN 1 END) as damage_fines
      FROM fines f ${whereClause}
    `).get(...params)
  }

  getRecentActivity(limit = 20) {
    const db = getConnection()
    return db.prepare(`
      SELECT al.*, u.display_name as user_name
      FROM audit_log al
      LEFT JOIN users u ON u.id = al.user_id
      ORDER BY al.created_at DESC
      LIMIT ?
    `).all(limit)
  }
}

export default new ReportsService()
