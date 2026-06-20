import { getConnection  } from './connection'
import bcrypt from 'bcryptjs'

function seedDatabase() {
  const db = getConnection()

  // Check if already seeded
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get()
  if (userCount.count > 0) {
    console.log('[DB] Database already seeded, skipping')
    return
  }

  console.log('[DB] Seeding database with default data...')

  const seedAll = db.transaction(() => {
    // ---- ROLES ----
    const adminPerms = JSON.stringify({
      dashboard: true,
      books: { view: true, create: true, edit: true, delete: true },
      members: { view: true, create: true, edit: true, delete: true },
      circulation: { issue: true, return: true, renew: true },
      reservations: { view: true, manage: true },
      fines: { view: true, manage: true, waive: true },
      reports: { view: true, export: true },
      barcodes: { generate: true, print: true },
      inventory: { view: true, manage: true },
      backup: { backup: true, restore: true },
      users: { view: true, manage: true },
      settings: { view: true, manage: true }
    })

    const librarianPerms = JSON.stringify({
      dashboard: true,
      books: { view: true, create: true, edit: true, delete: true },
      members: { view: true, create: true, edit: true, delete: true },
      circulation: { issue: true, return: true, renew: true },
      reservations: { view: true, manage: true },
      fines: { view: true, manage: true, waive: false },
      reports: { view: true, export: true },
      barcodes: { generate: true, print: true },
      inventory: { view: true, manage: true },
      backup: { backup: false, restore: false },
      users: { view: false, manage: false },
      settings: { view: false, manage: false }
    })

    const assistantPerms = JSON.stringify({
      dashboard: true,
      books: { view: true, create: true, edit: true, delete: false },
      members: { view: true, create: true, edit: true, delete: false },
      circulation: { issue: true, return: true, renew: true },
      reservations: { view: true, manage: false },
      fines: { view: true, manage: false, waive: false },
      reports: { view: true, export: false },
      barcodes: { generate: true, print: true },
      inventory: { view: true, manage: true },
      backup: { backup: false, restore: false },
      users: { view: false, manage: false },
      settings: { view: false, manage: false }
    })

    const viewerPerms = JSON.stringify({
      dashboard: true,
      books: { view: true, create: false, edit: false, delete: false },
      members: { view: true, create: false, edit: false, delete: false },
      circulation: { issue: false, return: false, renew: false },
      reservations: { view: true, manage: false },
      fines: { view: true, manage: false, waive: false },
      reports: { view: true, export: false },
      barcodes: { generate: false, print: false },
      inventory: { view: false, manage: false },
      backup: { backup: false, restore: false },
      users: { view: false, manage: false },
      settings: { view: false, manage: false }
    })

    db.prepare('INSERT INTO roles (name, permissions) VALUES (?, ?)').run('Administrator', adminPerms)
    db.prepare('INSERT INTO roles (name, permissions) VALUES (?, ?)').run('Librarian', librarianPerms)
    db.prepare('INSERT INTO roles (name, permissions) VALUES (?, ?)').run('Assistant', assistantPerms)
    db.prepare('INSERT INTO roles (name, permissions) VALUES (?, ?)').run('Viewer', viewerPerms)

    // ---- DEFAULT ADMIN USER ----
    const hash = bcrypt.hashSync('admin', 10)
    db.prepare(`
      INSERT INTO users (username, password_hash, display_name, role_id, must_change_password)
      VALUES (?, ?, ?, 1, 1)
    `).run('admin', hash, 'Administrator')

    // ---- MEMBERSHIP TYPES ----
    db.prepare(`INSERT INTO membership_types (name, borrowing_limit, loan_days, renewal_limit, reservation_limit) VALUES (?, ?, ?, ?, ?)`).run('Student', 3, 14, 2, 2)
    db.prepare(`INSERT INTO membership_types (name, borrowing_limit, loan_days, renewal_limit, reservation_limit) VALUES (?, ?, ?, ?, ?)`).run('Faculty', 10, 30, 3, 5)
    db.prepare(`INSERT INTO membership_types (name, borrowing_limit, loan_days, renewal_limit, reservation_limit) VALUES (?, ?, ?, ?, ?)`).run('Staff', 5, 21, 2, 3)
    db.prepare(`INSERT INTO membership_types (name, borrowing_limit, loan_days, renewal_limit, reservation_limit) VALUES (?, ?, ?, ?, ?)`).run('General', 3, 14, 1, 2)
    db.prepare(`INSERT INTO membership_types (name, borrowing_limit, loan_days, renewal_limit, reservation_limit) VALUES (?, ?, ?, ?, ?)`).run('Premium', 8, 28, 3, 5)

    // ---- FINE RULES ----
    db.prepare(`INSERT INTO fine_rules (name, fine_type, membership_type, calculation, amount, max_amount, grace_days) VALUES (?, ?, ?, ?, ?, ?, ?)`).run('Late Return - Standard', 'late', 'all', 'per_day', 1.00, 50.00, 1)
    db.prepare(`INSERT INTO fine_rules (name, fine_type, membership_type, calculation, amount, max_amount, grace_days) VALUES (?, ?, ?, ?, ?, ?, ?)`).run('Lost Book', 'lost', 'all', 'fixed', 500.00, null, 0)
    db.prepare(`INSERT INTO fine_rules (name, fine_type, membership_type, calculation, amount, max_amount, grace_days) VALUES (?, ?, ?, ?, ?, ?, ?)`).run('Book Damage', 'damage', 'all', 'fixed', 100.00, null, 0)

    // ---- DEFAULT CATEGORIES ----
    const cats = [
      'Fiction', 'Non-Fiction', 'Science', 'Technology', 'Mathematics',
      'History', 'Geography', 'Literature', 'Arts', 'Philosophy',
      'Psychology', 'Education', 'Business', 'Law', 'Medicine',
      'Engineering', 'Computer Science', 'Reference', 'Periodicals', 'General'
    ]
    const colors = [
      '#EF4444', '#F97316', '#F59E0B', '#2563EB', '#8B5CF6',
      '#A855F7', '#EC4899', '#14B8A6', '#06B6D4', '#6366F1',
      '#D946EF', '#10B981', '#3B82F6', '#64748B', '#DC2626',
      '#0EA5E9', '#0891B2', '#78716C', '#84CC16', '#6B7280'
    ]
    for (let i = 0; i < cats.length; i++) {
      db.prepare('INSERT INTO categories (name, color) VALUES (?, ?)').run(cats[i], colors[i])
    }

    // ---- DEFAULT SETTINGS ----
    const defaultSettings = {
      'library.name': 'My Library',
      'library.address': '',
      'library.phone': '',
      'library.email': '',
      'library.logo': '',
      'circulation.default_loan_days': '14',
      'circulation.max_renewals': '2',
      'circulation.reservation_expiry_days': '3',
      'fine.currency_symbol': '$',
      'fine.late_per_day': '1.00',
      'fine.lost_book': '500.00',
      'fine.damage': '100.00',
      'backup.auto_enabled': 'true',
      'backup.auto_time': '23:00',
      'backup.keep_count': '7',
      'backup.path': '',
      'ui.theme': 'light',
      'ui.sidebar_collapsed': 'false',
      'barcode.prefix': 'LIB',
      'barcode.next_book_number': '1',
      'member.id_prefix': 'MEM',
      'member.next_number': '1'
    }
    const insertSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
    for (const [key, value] of Object.entries(defaultSettings)) {
      insertSetting.run(key, value)
    }

    // ---- SAMPLE SHELF LOCATIONS ----
    const blocks = ['A', 'B', 'C']
    for (const block of blocks) {
      for (let row = 1; row <= 5; row++) {
        for (let shelf = 1; shelf <= 4; shelf++) {
          db.prepare('INSERT INTO shelf_locations (block, row, shelf, label) VALUES (?, ?, ?, ?)').run(
            block, String(row), String(shelf), `${block}-${row}-${shelf}`
          )
        }
      }
    }
  })

  seedAll()
  console.log('[DB] Database seeded successfully')
}

export { seedDatabase }
