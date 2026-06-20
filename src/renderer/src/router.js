// Lightweight hash-based router
class Router {
  constructor() {
    this.routes = {}
    this.currentRoute = null
    this.beforeEach = null
    window.addEventListener('hashchange', () => this._resolve())
  }

  on(path, handler) {
    this.routes[path] = handler
    return this
  }

  navigate(path) {
    window.location.hash = path
  }

  _resolve() {
    const hash = window.location.hash.slice(1) || '/login'
    let matched = null
    let params = {}

    for (const pattern of Object.keys(this.routes)) {
      const regex = pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')
      const match = hash.match(new RegExp(`^${regex}$`))
      if (match) {
        matched = pattern
        params = match.groups || {}
        break
      }
    }

    if (!matched) {
      this.navigate('/login')
      return
    }

    if (this.beforeEach) {
      const canProceed = this.beforeEach(matched, params)
      if (!canProceed) return
    }

    this.currentRoute = matched
    this.routes[matched](params)
  }

  start() {
    this._resolve()
  }
}

export default new Router()
