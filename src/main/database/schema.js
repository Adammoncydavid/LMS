import { getConnection  } from './connection'

function initializeSchema() {
  const db = getConnection()

  db.exec(`
    -- =============================================
    -- AUTHORS
    -- =============================================
    CREATE TABLE IF NOT EXISTS authors (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      UNIQUE(name COLLATE NOCASE)
    );

    -- =============================================
    -- PUBLISHERS
    -- =============================================
    CREATE TABLE IF NOT EXISTS publishers (
      id      INTEGER PRIMARY KEY AUTOINCREMENT,
      name    TEXT NOT NULL,
      address TEXT,
      phone   TEXT,
      UNIQUE(name COLLATE NOCASE)
    );

    -- =============================================
    -- CATEGORIES (hierarchical via parent_id)
    -- =============================================
    CREATE TABLE IF NOT EXISTS categories (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      name      TEXT NOT NULL,
      parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      color     TEXT DEFAULT '#2563EB',
      UNIQUE(name COLLATE NOCASE)
    );

    -- =============================================
    -- SHELF LOCATIONS
    -- =============================================
    CREATE TABLE IF NOT EXISTS shelf_locations (
      id    INTEGER PRIMARY KEY AUTOINCREMENT,
      block TEXT NOT NULL,
      row   TEXT NOT NULL,
      shelf TEXT NOT NULL,
      label TEXT,
      UNIQUE(block, row, shelf)
    );

    -- =============================================
    -- BOOKS
    -- =============================================
    CREATE TABLE IF NOT EXISTS books (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      title         TEXT NOT NULL,
      subtitle      TEXT,
      isbn          TEXT,
      publisher_id  INTEGER REFERENCES publishers(id) ON DELETE SET NULL,
      category_id   INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      shelf_id      INTEGER REFERENCES shelf_locations(id) ON DELETE SET NULL,
      edition       TEXT,
      language      TEXT DEFAULT 'English',
      subject       TEXT,
      keywords      TEXT,
      description   TEXT,
      cover_path    TEXT,
      price         REAL,
      purchase_date TEXT,
      vendor        TEXT,
      total_copies  INTEGER DEFAULT 0,
      created_at    TEXT DEFAULT (datetime('now')),
      updated_at    TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_books_title ON books(title COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_books_isbn ON books(isbn);
    CREATE INDEX IF NOT EXISTS idx_books_category ON books(category_id);
    CREATE INDEX IF NOT EXISTS idx_books_publisher ON books(publisher_id);
    CREATE INDEX IF NOT EXISTS idx_books_shelf ON books(shelf_id);
    CREATE INDEX IF NOT EXISTS idx_books_language ON books(language);

    -- =============================================
    -- BOOK-AUTHORS (many-to-many)
    -- =============================================
    CREATE TABLE IF NOT EXISTS book_authors (
      book_id   INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      author_id INTEGER NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
      role      TEXT DEFAULT 'author',
      PRIMARY KEY (book_id, author_id)
    );

    -- =============================================
    -- BOOK COPIES
    -- =============================================
    CREATE TABLE IF NOT EXISTS book_copies (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      copy_number INTEGER NOT NULL,
      barcode     TEXT UNIQUE NOT NULL,
      qr_data     TEXT,
      status      TEXT CHECK(status IN ('available','issued','reserved','lost','damaged','repair','withdrawn')) DEFAULT 'available',
      condition_note TEXT DEFAULT 'Good',
      notes       TEXT,
      created_at  TEXT DEFAULT (datetime('now')),
      updated_at  TEXT DEFAULT (datetime('now')),
      UNIQUE(book_id, copy_number)
    );
    CREATE INDEX IF NOT EXISTS idx_copies_barcode ON book_copies(barcode);
    CREATE INDEX IF NOT EXISTS idx_copies_status ON book_copies(status);
    CREATE INDEX IF NOT EXISTS idx_copies_book ON book_copies(book_id);

    -- =============================================
    -- MEMBERS
    -- =============================================
    CREATE TABLE IF NOT EXISTS members (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id       TEXT UNIQUE NOT NULL,
      name            TEXT NOT NULL,
      phone           TEXT,
      email           TEXT,
      address         TEXT,
      photo_path      TEXT,
      membership_type TEXT DEFAULT 'standard',
      borrowing_limit INTEGER DEFAULT 3,
      join_date       TEXT DEFAULT (date('now')),
      expiry_date     TEXT,
      status          TEXT CHECK(status IN ('active','expired','suspended','blocked')) DEFAULT 'active',
      created_at      TEXT DEFAULT (datetime('now')),
      updated_at      TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_members_member_id ON members(member_id);
    CREATE INDEX IF NOT EXISTS idx_members_name ON members(name COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_members_phone ON members(phone);
    CREATE INDEX IF NOT EXISTS idx_members_status ON members(status);
    CREATE INDEX IF NOT EXISTS idx_members_expiry ON members(expiry_date);

    -- =============================================
    -- TRANSACTIONS (Issue / Return)
    -- =============================================
    CREATE TABLE IF NOT EXISTS transactions (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      copy_id       INTEGER NOT NULL REFERENCES book_copies(id),
      member_id     INTEGER NOT NULL REFERENCES members(id),
      issue_date    TEXT DEFAULT (datetime('now')),
      due_date      TEXT NOT NULL,
      return_date   TEXT,
      renewed_count INTEGER DEFAULT 0,
      status        TEXT CHECK(status IN ('issued','returned','overdue','lost')) DEFAULT 'issued',
      issued_by     INTEGER REFERENCES users(id),
      returned_by   INTEGER REFERENCES users(id),
      notes         TEXT,
      created_at    TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_trans_copy ON transactions(copy_id);
    CREATE INDEX IF NOT EXISTS idx_trans_member ON transactions(member_id);
    CREATE INDEX IF NOT EXISTS idx_trans_status ON transactions(status);
    CREATE INDEX IF NOT EXISTS idx_trans_due ON transactions(due_date);
    CREATE INDEX IF NOT EXISTS idx_trans_issue_date ON transactions(issue_date);
    CREATE INDEX IF NOT EXISTS idx_trans_return_date ON transactions(return_date);

    -- =============================================
    -- RESERVATIONS
    -- =============================================
    CREATE TABLE IF NOT EXISTS reservations (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id        INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      member_id      INTEGER NOT NULL REFERENCES members(id),
      queue_position INTEGER NOT NULL,
      reserved_date  TEXT DEFAULT (datetime('now')),
      expiry_date    TEXT,
      status         TEXT CHECK(status IN ('waiting','ready','fulfilled','expired','cancelled')) DEFAULT 'waiting',
      notified_at    TEXT,
      created_at     TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_reserv_book ON reservations(book_id);
    CREATE INDEX IF NOT EXISTS idx_reserv_member ON reservations(member_id);
    CREATE INDEX IF NOT EXISTS idx_reserv_status ON reservations(status);

    -- =============================================
    -- FINES
    -- =============================================
    CREATE TABLE IF NOT EXISTS fines (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id      INTEGER NOT NULL REFERENCES members(id),
      transaction_id INTEGER REFERENCES transactions(id),
      fine_type      TEXT CHECK(fine_type IN ('late','lost','damage','other')) NOT NULL,
      amount         REAL NOT NULL,
      paid_amount    REAL DEFAULT 0,
      status         TEXT CHECK(status IN ('pending','partial','paid','waived')) DEFAULT 'pending',
      notes          TEXT,
      created_at     TEXT DEFAULT (datetime('now')),
      paid_at        TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_fines_member ON fines(member_id);
    CREATE INDEX IF NOT EXISTS idx_fines_status ON fines(status);

    -- =============================================
    -- FINE RULES
    -- =============================================
    CREATE TABLE IF NOT EXISTS fine_rules (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      name            TEXT NOT NULL,
      fine_type       TEXT NOT NULL,
      membership_type TEXT DEFAULT 'all',
      calculation     TEXT CHECK(calculation IN ('per_day','fixed')) DEFAULT 'per_day',
      amount          REAL NOT NULL,
      max_amount      REAL,
      grace_days      INTEGER DEFAULT 0,
      is_active       INTEGER DEFAULT 1
    );

    -- =============================================
    -- ROLES & USERS
    -- =============================================
    CREATE TABLE IF NOT EXISTS roles (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT UNIQUE NOT NULL,
      permissions TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      username      TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name  TEXT NOT NULL,
      role_id       INTEGER NOT NULL REFERENCES roles(id),
      status        TEXT DEFAULT 'active',
      must_change_password INTEGER DEFAULT 0,
      last_login    TEXT,
      created_at    TEXT DEFAULT (datetime('now'))
    );

    -- =============================================
    -- SETTINGS
    -- =============================================
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- =============================================
    -- NOTIFICATIONS
    -- =============================================
    CREATE TABLE IF NOT EXISTS notifications (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      type       TEXT NOT NULL,
      title      TEXT NOT NULL,
      message    TEXT NOT NULL,
      severity   TEXT DEFAULT 'info',
      is_read    INTEGER DEFAULT 0,
      related_type TEXT,
      related_id INTEGER,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_notif_read ON notifications(is_read);
    CREATE INDEX IF NOT EXISTS idx_notif_date ON notifications(created_at);

    -- =============================================
    -- AUDIT LOG
    -- =============================================
    CREATE TABLE IF NOT EXISTS audit_log (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER REFERENCES users(id),
      action      TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id   INTEGER,
      details     TEXT,
      created_at  TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_audit_date ON audit_log(created_at);
    CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_log(entity_type, entity_id);

    -- =============================================
    -- INVENTORY AUDIT
    -- =============================================
    CREATE TABLE IF NOT EXISTS inventory_sessions (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      name          TEXT NOT NULL,
      started_at    TEXT DEFAULT (datetime('now')),
      completed_at  TEXT,
      status        TEXT DEFAULT 'in_progress',
      total_expected INTEGER DEFAULT 0,
      total_scanned INTEGER DEFAULT 0,
      found         INTEGER DEFAULT 0,
      missing       INTEGER DEFAULT 0,
      damaged       INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id  INTEGER NOT NULL REFERENCES inventory_sessions(id) ON DELETE CASCADE,
      copy_id     INTEGER REFERENCES book_copies(id),
      barcode     TEXT,
      scan_status TEXT CHECK(scan_status IN ('found','missing','damaged')),
      scanned_at  TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_inv_items_session ON inventory_items(session_id);

    -- =============================================
    -- MEMBERSHIP TYPES (configurable borrowing rules)
    -- =============================================
    CREATE TABLE IF NOT EXISTS membership_types (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      name            TEXT UNIQUE NOT NULL,
      borrowing_limit INTEGER DEFAULT 3,
      loan_days       INTEGER DEFAULT 14,
      renewal_limit   INTEGER DEFAULT 2,
      reservation_limit INTEGER DEFAULT 3,
      fine_multiplier REAL DEFAULT 1.0,
      is_active       INTEGER DEFAULT 1
    );

    -- =============================================
    -- FTS5 FULL-TEXT SEARCH INDEXES
    -- =============================================

    -- Books FTS
    CREATE VIRTUAL TABLE IF NOT EXISTS books_fts USING fts5(
      title, subtitle, isbn, subject, keywords, description,
      author_names, publisher_name, category_name, shelf_label, barcode_list,
      content='',
      contentless_delete=1,
      prefix='2 3 4',
      tokenize='unicode61 remove_diacritics 2'
    );

    -- Members FTS
    CREATE VIRTUAL TABLE IF NOT EXISTS members_fts USING fts5(
      member_id, name, phone, email,
      content='',
      contentless_delete=1,
      prefix='2 3',
      tokenize='unicode61 remove_diacritics 2'
    );
  `)

  console.log('[DB] Schema initialized successfully')
}

export { initializeSchema }
