import { getConnection  } from './connection'

function runMigrations() {
  const db = getConnection()
  const currentVersion = db.pragma('user_version', { simple: true })

  console.log(`[DB] Current schema version: ${currentVersion}`)

  const migrations = [
    // Version 1: Initial schema (handled by schema.js)
    // Future migrations go here:
    // { version: 2, up: (db) => { db.exec('ALTER TABLE ...') } },
  ]

  const pendingMigrations = migrations.filter(m => m.version > currentVersion)

  if (pendingMigrations.length === 0) {
    console.log('[DB] Schema is up to date')
    return
  }

  const runAll = db.transaction(() => {
    for (const migration of pendingMigrations) {
      console.log(`[DB] Running migration v${migration.version}...`)
      migration.up(db)
      db.pragma(`user_version = ${migration.version}`)
    }
  })

  runAll()
  console.log(`[DB] Migrations complete. Now at version ${db.pragma('user_version', { simple: true })}`)
}

export { runMigrations }
