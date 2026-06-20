import { getConnection  } from '../database/connection'

class InventoryService {
  createSession(name) {
    const db = getConnection()
    const totalExpected = db.prepare("SELECT COUNT(*) as c FROM book_copies WHERE status != 'withdrawn'").get().c
    const result = db.prepare(`
      INSERT INTO inventory_sessions (name, total_expected) VALUES (?, ?)
    `).run(name, totalExpected)
    return { success: true, id: result.lastInsertRowid, totalExpected }
  }

  scanItem(sessionId, barcode, scanStatus = 'found') {
    const db = getConnection()
    return db.transaction(() => {
      const copy = db.prepare(`
        SELECT bc.*, b.title FROM book_copies bc JOIN books b ON b.id = bc.book_id WHERE bc.barcode = ?
      `).get(barcode)

      if (!copy) {
        return { success: false, error: 'Barcode not found in system' }
      }

      // Check if already scanned in this session
      const existing = db.prepare(`
        SELECT id FROM inventory_items WHERE session_id = ? AND copy_id = ?
      `).get(sessionId, copy.id)
      if (existing) {
        return { success: false, error: 'Item already scanned in this session', bookTitle: copy.title }
      }

      db.prepare(`INSERT INTO inventory_items (session_id, copy_id, barcode, scan_status) VALUES (?, ?, ?, ?)`).run(
        sessionId, copy.id, barcode, scanStatus
      )

      // Update session counts
      db.prepare(`
        UPDATE inventory_sessions SET
          total_scanned = total_scanned + 1,
          found = found + CASE WHEN ? = 'found' THEN 1 ELSE 0 END,
          damaged = damaged + CASE WHEN ? = 'damaged' THEN 1 ELSE 0 END
        WHERE id = ?
      `).run(scanStatus, scanStatus, sessionId)

      // If damaged, update copy status
      if (scanStatus === 'damaged') {
        db.prepare("UPDATE book_copies SET status = 'damaged', updated_at = datetime('now') WHERE id = ?").run(copy.id)
      }

      return { success: true, bookTitle: copy.title, copyNumber: copy.copy_number, status: scanStatus }
    })()
  }

  completeSession(sessionId) {
    const db = getConnection()
    return db.transaction(() => {
      const session = db.prepare('SELECT * FROM inventory_sessions WHERE id = ?').get(sessionId)
      if (!session) return { success: false, error: 'Session not found' }

      // Find unscanned copies = missing
      const scannedCopyIds = db.prepare('SELECT copy_id FROM inventory_items WHERE session_id = ?').all(sessionId).map(r => r.copy_id)
      const allCopies = db.prepare("SELECT id, barcode FROM book_copies WHERE status != 'withdrawn'").all()
      const missingCopies = allCopies.filter(c => !scannedCopyIds.includes(c.id))

      // Record missing items
      const insertMissing = db.prepare(`INSERT INTO inventory_items (session_id, copy_id, barcode, scan_status) VALUES (?, ?, ?, 'missing')`)
      for (const copy of missingCopies) {
        insertMissing.run(sessionId, copy.id, copy.barcode)
      }

      db.prepare(`
        UPDATE inventory_sessions SET
          status = 'completed',
          completed_at = datetime('now'),
          missing = ?
        WHERE id = ?
      `).run(missingCopies.length, sessionId)

      return {
        success: true,
        totalExpected: session.total_expected,
        totalScanned: session.total_scanned,
        found: session.found,
        missing: missingCopies.length,
        damaged: session.damaged
      }
    })()
  }

  getSessions() {
    const db = getConnection()
    return db.prepare('SELECT * FROM inventory_sessions ORDER BY started_at DESC').all()
  }

  getSessionDetails(sessionId) {
    const db = getConnection()
    const session = db.prepare('SELECT * FROM inventory_sessions WHERE id = ?').get(sessionId)
    if (!session) return null

    session.items = db.prepare(`
      SELECT ii.*, bc.copy_number, b.title as book_title, b.isbn
      FROM inventory_items ii
      LEFT JOIN book_copies bc ON bc.id = ii.copy_id
      LEFT JOIN books b ON b.id = bc.book_id
      WHERE ii.session_id = ?
      ORDER BY ii.scanned_at DESC
    `).all(sessionId)

    return session
  }

  getDiscrepancyReport(sessionId) {
    const db = getConnection()
    return db.prepare(`
      SELECT ii.*, bc.copy_number, bc.status as current_status,
        b.title as book_title, b.isbn,
        (SELECT GROUP_CONCAT(a.name, ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) as author_names,
        sl.label as shelf_label
      FROM inventory_items ii
      JOIN book_copies bc ON bc.id = ii.copy_id
      JOIN books b ON b.id = bc.book_id
      LEFT JOIN shelf_locations sl ON sl.id = b.shelf_id
      WHERE ii.session_id = ? AND ii.scan_status IN ('missing', 'damaged')
      ORDER BY ii.scan_status, b.title
    `).all(sessionId)
  }
}

export default new InventoryService()
