import { getConnection  } from '../database/connection'
import bcrypt from 'bcryptjs'

class AuthService {
  login(username, password) {
    const db = getConnection()
    const user = db.prepare(`
      SELECT u.*, r.name as role_name, r.permissions
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.username = ? AND u.status = 'active'
    `).get(username)

    if (!user) return { success: false, error: 'Invalid username or password' }
    if (!bcrypt.compareSync(password, user.password_hash)) {
      return { success: false, error: 'Invalid username or password' }
    }

    db.prepare('UPDATE users SET last_login = datetime(\'now\') WHERE id = ?').run(user.id)

    return {
      success: true,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        role: user.role_name,
        permissions: JSON.parse(user.permissions),
        mustChangePassword: user.must_change_password === 1
      }
    }
  }

  changePassword(userId, currentPassword, newPassword) {
    const db = getConnection()
    const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId)
    if (!user) return { success: false, error: 'User not found' }
    if (!bcrypt.compareSync(currentPassword, user.password_hash)) {
      return { success: false, error: 'Current password is incorrect' }
    }
    const hash = bcrypt.hashSync(newPassword, 10)
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(hash, userId)
    return { success: true }
  }

  getUsers() {
    const db = getConnection()
    return db.prepare(`
      SELECT u.id, u.username, u.display_name, u.status, u.last_login, u.created_at,
             r.name as role_name, u.role_id
      FROM users u
      JOIN roles r ON r.id = u.role_id
      ORDER BY u.created_at DESC
    `).all()
  }

  createUser(data) {
    const db = getConnection()
    const hash = bcrypt.hashSync(data.password, 10)
    const result = db.prepare(`
      INSERT INTO users (username, password_hash, display_name, role_id, must_change_password)
      VALUES (?, ?, ?, ?, 1)
    `).run(data.username, hash, data.displayName, data.roleId)
    return { success: true, id: result.lastInsertRowid }
  }

  updateUser(id, data) {
    const db = getConnection()
    const fields = []
    const values = []
    if (data.displayName) { fields.push('display_name = ?'); values.push(data.displayName) }
    if (data.roleId) { fields.push('role_id = ?'); values.push(data.roleId) }
    if (data.status) { fields.push('status = ?'); values.push(data.status) }
    if (data.password) {
      fields.push('password_hash = ?')
      values.push(bcrypt.hashSync(data.password, 10))
    }
    values.push(id)
    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    return { success: true }
  }

  deleteUser(id) {
    const db = getConnection()
    // Don't allow deleting the last admin
    const adminCount = db.prepare(`SELECT COUNT(*) as c FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'Administrator' AND u.status = 'active'`).get()
    const user = db.prepare('SELECT role_id FROM users WHERE id = ?').get(id)
    const role = db.prepare('SELECT name FROM roles WHERE id = ?').get(user.role_id)
    if (role.name === 'Administrator' && adminCount.c <= 1) {
      return { success: false, error: 'Cannot delete the last administrator' }
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(id)
    return { success: true }
  }

  getRoles() {
    const db = getConnection()
    return db.prepare('SELECT * FROM roles ORDER BY id').all().map(r => ({
      ...r,
      permissions: JSON.parse(r.permissions)
    }))
  }

  updateRolePermissions(roleId, permissions) {
    const db = getConnection()
    db.prepare('UPDATE roles SET permissions = ? WHERE id = ?').run(JSON.stringify(permissions), roleId)
    return { success: true }
  }
}

export default new AuthService()
