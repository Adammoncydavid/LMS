// Lightweight reactive store
class Store {
  constructor() {
    this.state = {
      user: null,
      theme: 'light',
      sidebarCollapsed: false,
      notifications: [],
      unreadCount: 0
    }
    this.listeners = new Map()
  }

  get(key) {
    return this.state[key]
  }

  set(key, value) {
    const old = this.state[key]
    this.state[key] = value
    if (old !== value) this._emit(key, value, old)
  }

  on(key, callback) {
    if (!this.listeners.has(key)) this.listeners.set(key, new Set())
    this.listeners.get(key).add(callback)
    return () => this.listeners.get(key)?.delete(callback)
  }

  _emit(key, value, old) {
    this.listeners.get(key)?.forEach(cb => cb(value, old))
  }

  // User helpers
  isLoggedIn() { return !!this.state.user }
  getUser() { return this.state.user }
  hasPermission(module, action) {
    const perms = this.state.user?.permissions
    if (!perms) return false
    if (typeof perms[module] === 'boolean') return perms[module]
    return perms[module]?.[action] === true
  }
}

export default new Store()
