import { getConnection, getDbPath, getBackupPath, closeConnection } from '../database/connection'
import fs from 'fs'
import path from 'path'
import Database from 'better-sqlite3'

class BackupService {
  createBackup(customPath) {
    const db = getConnection()
    const backupDir = customPath || getBackupPath()

    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true })
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')
    const filename = `LMS-backup-${timestamp[0]}-${timestamp[1].substring(0, 8)}.db`
    const backupPath = path.join(backupDir, filename)

    // Checkpoint WAL before copying to ensure all data is in the main .db file
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    
    // Copy the database file
    fs.copyFileSync(getDbPath(), backupPath)

    const stats = fs.statSync(backupPath)

    return {
      success: true,
      path: backupPath,
      filename,
      size: stats.size,
      timestamp: new Date().toISOString()
    }
  }

  restoreBackup(backupFilePath) {
    if (!fs.existsSync(backupFilePath)) {
      return { success: false, error: 'Backup file not found' }
    }

    try {
      const testDb = new Database(backupFilePath, { readonly: true })
      const result = testDb.prepare('PRAGMA integrity_check').get()
      testDb.close()
      if (result.integrity_check !== 'ok') {
        return { success: false, error: 'Backup file is corrupted' }
      }
    } catch (e) {
      return { success: false, error: `Invalid backup file: ${e.message}` }
    }

    const dbPath = getDbPath()

    // Close current connection
    closeConnection()

    // Replace database file
    fs.copyFileSync(backupFilePath, dbPath)

    return {
      success: true,
      message: 'Backup restored successfully. Application will restart.',
      needsRestart: true
    }
  }

  listBackups(customPath) {
    const backupDir = customPath || getBackupPath()
    if (!fs.existsSync(backupDir)) return []

    const files = fs.readdirSync(backupDir)
      .filter(f => f.startsWith('LMS-backup-') && f.endsWith('.db'))
      .map(f => {
        const filePath = path.join(backupDir, f)
        const stats = fs.statSync(filePath)
        return {
          filename: f,
          path: filePath,
          size: stats.size,
          created: stats.mtime.toISOString()
        }
      })
      .sort((a, b) => new Date(b.created) - new Date(a.created))

    return files
  }

  deleteBackup(backupPath) {
    if (fs.existsSync(backupPath)) {
      fs.unlinkSync(backupPath)
      return { success: true }
    }
    return { success: false, error: 'File not found' }
  }

  cleanOldBackups(keepCount = 7, customPath) {
    const backups = this.listBackups(customPath)
    const toDelete = backups.slice(keepCount)
    for (const backup of toDelete) {
      fs.unlinkSync(backup.path)
    }
    return { deleted: toDelete.length }
  }

  verifyBackup(backupPath) {
    try {
      const testDb = new DatabaseSync(backupPath, { readOnly: true })
      const result = testDb.prepare('PRAGMA integrity_check').get()
      const tables = testDb.prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table'").get()
      testDb.close()
      return {
        success: true,
        integrity: result.integrity_check === 'ok',
        tableCount: tables.c
      }
    } catch (e) {
      return { success: false, error: e.message }
    }
  }

  getDatabaseInfo() {
    const dbPath = getDbPath()
    const stats = fs.statSync(dbPath)
    const db = getConnection()

    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all()
    const counts = {}
    for (const t of tables) {
      try {
        counts[t.name] = db.prepare(`SELECT COUNT(*) as c FROM "${t.name}"`).get().c
      } catch(e) {
        counts[t.name] = 0
      }
    }

    let walMode = 'unknown'
    try {
      walMode = db.prepare('PRAGMA journal_mode').get().journal_mode
    } catch(e) {}

    return {
      path: dbPath,
      size: stats.size,
      tables: tables.map(t => t.name),
      recordCounts: counts,
      walMode
    }
  }
}

export default new BackupService()
