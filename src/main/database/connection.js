import Database from 'better-sqlite3'
import path from 'path'
import { app  } from 'electron'
import fs from 'fs'

let db = null

function getDbPath() {
  const userDataPath = app.getPath('userData')
  const dbDir = path.join(userDataPath, 'data')
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true })
  }
  return path.join(dbDir, 'library.db')
}

function getConnection() {
  if (db) return db

  const dbPath = getDbPath()
  db = new Database(dbPath)

  // Better-sqlite3 compatibility for transaction
  db.transaction = function(fn) {
    return function(...args) {
      db.exec('BEGIN')
      try {
        const result = fn(...args)
        db.exec('COMMIT')
        return result
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
    }
  }

  // Performance pragmas
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA synchronous = NORMAL')
  db.exec('PRAGMA cache_size = -8000')       // 8MB cache
  db.exec('PRAGMA temp_store = MEMORY')
  db.exec('PRAGMA mmap_size = 268435456')    // 256MB memory-mapped I/O
  db.exec('PRAGMA page_size = 4096')
  db.exec('PRAGMA foreign_keys = ON')

  return db
}

function closeConnection() {
  if (db) {
    db.close()
    db = null
  }
}

function getBackupPath() {
  const documentsPath = app.getPath('documents')
  const backupDir = path.join(documentsPath, 'LMS-Backups')
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true })
  }
  return backupDir
}

export { getConnection, closeConnection, getDbPath, getBackupPath }
