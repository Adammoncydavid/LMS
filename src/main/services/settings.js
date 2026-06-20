import { getConnection  } from '../database/connection'

class SettingsService {
  getAll() {
    const db = getConnection()
    const rows = db.prepare('SELECT * FROM settings ORDER BY key').all()
    const settings = {}
    for (const row of rows) {
      settings[row.key] = row.value
    }
    return settings
  }

  get(key) {
    const db = getConnection()
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
    return row ? row.value : null
  }

  set(key, value) {
    const db = getConnection()
    db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(key, String(value))
    return { success: true }
  }

  setMultiple(settings) {
    const db = getConnection()
    const stmt = db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
    const setAll = db.transaction(() => {
      for (const [key, value] of Object.entries(settings)) {
        stmt.run(key, String(value))
      }
    })
    setAll()
    return { success: true }
  }

  getNotifications({ unreadOnly = false, limit = 50 } = {}) {
    const db = getConnection()
    let where = []
    if (unreadOnly) where.push('is_read = 0')
    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : ''

    return db.prepare(`
      SELECT * FROM notifications ${whereClause} ORDER BY created_at DESC LIMIT ?
    `).all(limit)
  }

  markNotificationRead(id) {
    const db = getConnection()
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id)
    return { success: true }
  }

  markAllNotificationsRead() {
    const db = getConnection()
    db.prepare('UPDATE notifications SET is_read = 1 WHERE is_read = 0').run()
    return { success: true }
  }

  getUnreadCount() {
    const db = getConnection()
    return db.prepare('SELECT COUNT(*) as count FROM notifications WHERE is_read = 0').get().count
  }

  generateNotifications() {
    const db = getConnection()

    db.transaction(() => {
      // Overdue alerts
      const overdueBooks = db.prepare(`
        SELECT t.id, b.title, m.name, m.member_id,
          julianday('now') - julianday(t.due_date) as days_overdue
        FROM transactions t
        JOIN book_copies bc ON bc.id = t.copy_id
        JOIN books b ON b.id = bc.book_id
        JOIN members m ON m.id = t.member_id
        WHERE t.status = 'issued' AND t.due_date < date('now')
        AND t.id NOT IN (SELECT related_id FROM notifications WHERE type = 'overdue' AND related_type = 'transaction' AND date(created_at) = date('now'))
      `).all()

      for (const item of overdueBooks) {
        db.prepare(`
          INSERT INTO notifications (type, title, message, severity, related_type, related_id)
          VALUES ('overdue', 'Overdue Book', ?, 'warning', 'transaction', ?)
        `).run(`"${item.title}" is ${Math.floor(item.days_overdue)} days overdue by ${item.name} (${item.member_id})`, item.id)
      }

      // Membership expiry alerts
      const expiringMembers = db.prepare(`
        SELECT id, name, member_id, expiry_date
        FROM members
        WHERE status = 'active' AND expiry_date IS NOT NULL
        AND expiry_date <= date('now', '+7 days')
        AND id NOT IN (SELECT related_id FROM notifications WHERE type = 'membership_expiry' AND related_type = 'member' AND date(created_at) = date('now'))
      `).all()

      for (const member of expiringMembers) {
        const daysLeft = Math.ceil((new Date(member.expiry_date) - new Date()) / 86400000)
        const severity = daysLeft <= 0 ? 'danger' : 'warning'
        const msg = daysLeft <= 0
          ? `${member.name} (${member.member_id}) membership has expired`
          : `${member.name} (${member.member_id}) membership expires in ${daysLeft} days`
        db.prepare(`
          INSERT INTO notifications (type, title, message, severity, related_type, related_id)
          VALUES ('membership_expiry', 'Membership Expiry', ?, ?, 'member', ?)
        `).run(msg, severity, member.id)
      }

      // Auto-expire members
      db.prepare(`
        UPDATE members SET status = 'expired'
        WHERE status = 'active' AND expiry_date IS NOT NULL AND expiry_date < date('now')
      `).run()

      // Auto-expire reservations
      db.prepare(`
        UPDATE reservations SET status = 'expired'
        WHERE status IN ('waiting', 'ready') AND expiry_date < date('now')
      `).run()
    })()

    return { success: true }
  }

  getKeyboardShortcuts() {
    const defaults = {
      'search': 'F1',
      'issueBook': 'F2',
      'returnBook': 'F3',
      'addBook': 'Ctrl+B',
      'addMember': 'Ctrl+M',
      'reports': 'Ctrl+R',
      'dashboard': 'Ctrl+D',
      'settings': 'Ctrl+,',
      'toggleTheme': 'Ctrl+T'
    }
    const custom = this.get('keyboard.shortcuts')
    if (custom) {
      try {
        return { ...defaults, ...JSON.parse(custom) }
      } catch(e) {}
    }
    return defaults
  }

  saveKeyboardShortcuts(shortcuts) {
    return this.set('keyboard.shortcuts', JSON.stringify(shortcuts))
  }
}

export default new SettingsService()
