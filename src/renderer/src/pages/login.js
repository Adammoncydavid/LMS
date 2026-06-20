import store from '../store.js'
import router from '../router.js'
import { showToast } from '../utils/ui.js'

export function renderLogin() {
  const app = document.getElementById('app')
  app.innerHTML = `
    <div class="login-container">
      <div class="login-card">
        <div class="login-logo">
          <div class="login-logo-icon">📚</div>
          <div class="login-logo-text">LibraryMS</div>
        </div>
        <div class="login-title">Sign in to your account</div>
        <div id="login-error" class="login-error" style="display:none"></div>
        <form id="login-form">
          <div class="form-group">
            <label class="form-label">Username</label>
            <input type="text" class="form-input" id="login-username" placeholder="Enter username" autofocus autocomplete="username" value="admin">
          </div>
          <div class="form-group">
            <label class="form-label">Password</label>
            <input type="password" class="form-input" id="login-password" placeholder="Enter password" autocomplete="current-password" value="admin">
          </div>
          <button type="submit" class="btn btn-primary btn-lg w-full mt-8" id="login-btn">
            Sign In
          </button>
        </form>
        <div style="text-align:center;margin-top:24px;font-size:var(--font-xs);color:var(--text-tertiary)">
          Default credentials: admin / admin
        </div>
      </div>
    </div>
  `

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault()
    const username = document.getElementById('login-username').value.trim()
    const password = document.getElementById('login-password').value
    const errorDiv = document.getElementById('login-error')
    const btn = document.getElementById('login-btn')

    if (!username || !password) {
      errorDiv.textContent = 'Please enter username and password'
      errorDiv.style.display = 'block'
      return
    }

    btn.disabled = true
    btn.textContent = 'Signing in...'

    try {
      const result = await window.api.auth.login(username, password)
      if (result.success) {
        store.set('user', result.user)
        // Generate notifications on login
        await window.api.settings.generateNotifications()
        showToast('success', 'Welcome back!', `Signed in as ${result.user.displayName}`)
        router.navigate('/dashboard')
      } else {
        errorDiv.textContent = result.error
        errorDiv.style.display = 'block'
      }
    } catch (err) {
      errorDiv.textContent = 'Connection error. Please try again.'
      errorDiv.style.display = 'block'
    }

    btn.disabled = false
    btn.textContent = 'Sign In'
  })
}
