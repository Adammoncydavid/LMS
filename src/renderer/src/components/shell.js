import store from '../store.js'
import router from '../router.js'
import { debounce } from '../utils/ui.js'

export function renderShell() {
  const app = document.getElementById('app')
  const user = store.getUser()

  app.innerHTML = `
    <aside class="app-sidebar ${store.get('sidebarCollapsed') ? 'collapsed' : ''}" id="app-sidebar">
      <div class="sidebar-logo">
        <div class="sidebar-logo-icon">📚</div>
        <span class="sidebar-logo-text">LibraryMS</span>
      </div>
      <nav class="sidebar-nav">
        <div class="sidebar-section">
          <div class="sidebar-section-title">Main</div>
          <div class="sidebar-item" data-route="/dashboard" onclick="location.hash='/dashboard'">
            <span class="sidebar-item-icon">📊</span>
            <span class="sidebar-item-text">Dashboard</span>
          </div>
          <div class="sidebar-item" data-route="/books" onclick="location.hash='/books'">
            <span class="sidebar-item-icon">📚</span>
            <span class="sidebar-item-text">Books</span>
          </div>
          <div class="sidebar-item" data-route="/members" onclick="location.hash='/members'">
            <span class="sidebar-item-icon">👥</span>
            <span class="sidebar-item-text">Members</span>
          </div>
        </div>
        <div class="sidebar-section">
          <div class="sidebar-section-title">Circulation</div>
          <div class="sidebar-item" data-route="/circulation/issue" onclick="location.hash='/circulation/issue'">
            <span class="sidebar-item-icon">📤</span>
            <span class="sidebar-item-text">Issue Book</span>
          </div>
          <div class="sidebar-item" data-route="/circulation/return" onclick="location.hash='/circulation/return'">
            <span class="sidebar-item-icon">📥</span>
            <span class="sidebar-item-text">Return Book</span>
          </div>
          <div class="sidebar-item" data-route="/circulation/overdue" onclick="location.hash='/circulation/overdue'">
            <span class="sidebar-item-icon">⏰</span>
            <span class="sidebar-item-text">Overdue</span>
            <span class="sidebar-item-badge" id="overdue-badge" style="display:none"></span>
          </div>
          <div class="sidebar-item" data-route="/reservations" onclick="location.hash='/reservations'">
            <span class="sidebar-item-icon">🔖</span>
            <span class="sidebar-item-text">Reservations</span>
          </div>
          <div class="sidebar-item" data-route="/fines" onclick="location.hash='/fines'">
            <span class="sidebar-item-icon">💰</span>
            <span class="sidebar-item-text">Fines</span>
          </div>
        </div>
        <div class="sidebar-section">
          <div class="sidebar-section-title">Tools</div>
          <div class="sidebar-item" data-route="/reports" onclick="location.hash='/reports'">
            <span class="sidebar-item-icon">📈</span>
            <span class="sidebar-item-text">Reports</span>
          </div>
          <div class="sidebar-item" data-route="/barcodes" onclick="location.hash='/barcodes'">
            <span class="sidebar-item-icon">🏷️</span>
            <span class="sidebar-item-text">Barcodes</span>
          </div>
          <div class="sidebar-item" data-route="/inventory" onclick="location.hash='/inventory'">
            <span class="sidebar-item-icon">📦</span>
            <span class="sidebar-item-text">Inventory</span>
          </div>
        </div>
        <div class="sidebar-section">
          <div class="sidebar-section-title">System</div>
          <div class="sidebar-item" data-route="/settings" onclick="location.hash='/settings'">
            <span class="sidebar-item-icon">⚙️</span>
            <span class="sidebar-item-text">Settings</span>
          </div>
          <div class="sidebar-item" data-route="/backup" onclick="location.hash='/backup'">
            <span class="sidebar-item-icon">💾</span>
            <span class="sidebar-item-text">Backup</span>
          </div>
          ${store.hasPermission('users', 'manage') ? `
          <div class="sidebar-item" data-route="/users" onclick="location.hash='/users'">
            <span class="sidebar-item-icon">🔐</span>
            <span class="sidebar-item-text">Users</span>
          </div>
          ` : ''}
        </div>
      </nav>
      <div class="sidebar-toggle" id="sidebar-toggle" title="Toggle Sidebar">
        <span id="sidebar-toggle-icon">◀</span>
      </div>
    </aside>
    <div class="app-main">
      <header class="app-header">
        <div class="header-search">
          <span class="header-search-icon">🔍</span>
          <input type="text" class="header-search-input" id="global-search"
            placeholder="Search books, members, barcodes..." autocomplete="off">
          <span class="header-search-shortcut">F1</span>
          <div class="search-results-dropdown" id="search-dropdown"></div>
        </div>
        <div class="header-actions">
          <button class="header-btn" id="theme-toggle-btn" title="Toggle Theme">
            <span id="theme-icon">${store.get('theme') === 'dark' ? '☀️' : '🌙'}</span>
          </button>
          <button class="header-btn" id="notification-btn" title="Notifications">
            🔔
            <span class="badge" id="notif-badge" style="display:none"></span>
          </button>
          <div class="header-user" id="user-menu">
            <div class="header-user-avatar">${user?.displayName?.[0] || 'A'}</div>
            <div>
              <div class="header-user-name">${user?.displayName || 'Admin'}</div>
              <div class="header-user-role">${user?.role || 'Administrator'}</div>
            </div>
          </div>
        </div>
      </header>
      <main class="app-content" id="page-content"></main>
      <footer class="app-statusbar">
        <span>👤 ${user?.displayName || 'Admin'} (${user?.role || 'Admin'})</span>
        <span>|</span>
        <span id="statusbar-info">Ready</span>
        <span style="margin-left:auto">Library Management System v1.0</span>
      </footer>
    </div>
  `

  // Sidebar toggle
  document.getElementById('sidebar-toggle').addEventListener('click', () => {
    const sidebar = document.getElementById('app-sidebar')
    const collapsed = sidebar.classList.toggle('collapsed')
    store.set('sidebarCollapsed', collapsed)
    document.getElementById('sidebar-toggle-icon').textContent = collapsed ? '▶' : '◀'
  })

  // Theme toggle
  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const newTheme = store.get('theme') === 'dark' ? 'light' : 'dark'
    store.set('theme', newTheme)
    document.getElementById('theme-icon').textContent = newTheme === 'dark' ? '☀️' : '🌙'
  })

  // Global search
  const searchInput = document.getElementById('global-search')
  const searchDropdown = document.getElementById('search-dropdown')
  let searchFocusIdx = -1

  const doSearch = debounce(async (query) => {
    if (!query || query.length < 1) {
      searchDropdown.classList.remove('visible')
      return
    }
    try {
      const { results } = await window.api.search.universal(query)
      if (results.length === 0) {
        searchDropdown.innerHTML = '<div class="search-empty">No results found</div>'
      } else {
        searchDropdown.innerHTML = results.map((r, i) => `
          <div class="search-result-item ${i === searchFocusIdx ? 'focused' : ''}" data-type="${r.type}" data-id="${r.id}">
            <div class="search-result-icon ${r.type}">${r.type === 'book' ? '📚' : '👤'}</div>
            <div>
              <div class="search-result-title">${r.title}</div>
              <div class="search-result-subtitle">${r.subtitle || ''}</div>
            </div>
          </div>
        `).join('')
      }
      searchDropdown.classList.add('visible')
      searchFocusIdx = -1

      searchDropdown.querySelectorAll('.search-result-item').forEach(el => {
        el.addEventListener('click', () => {
          const type = el.dataset.type
          const id = el.dataset.id
          router.navigate(type === 'book' ? `/books/${id}` : `/members/${id}`)
          searchDropdown.classList.remove('visible')
          searchInput.value = ''
        })
      })
    } catch (e) {
      console.error('Search error:', e)
    }
  }, 150)

  searchInput.addEventListener('input', (e) => doSearch(e.target.value))
  searchInput.addEventListener('focus', (e) => { if (e.target.value) doSearch(e.target.value) })
  searchInput.addEventListener('keydown', (e) => {
    const items = searchDropdown.querySelectorAll('.search-result-item')
    if (e.key === 'ArrowDown') { e.preventDefault(); searchFocusIdx = Math.min(searchFocusIdx + 1, items.length - 1); updateFocus(items) }
    if (e.key === 'ArrowUp') { e.preventDefault(); searchFocusIdx = Math.max(searchFocusIdx - 1, 0); updateFocus(items) }
    if (e.key === 'Enter' && searchFocusIdx >= 0 && items[searchFocusIdx]) { items[searchFocusIdx].click() }
    if (e.key === 'Escape') { searchDropdown.classList.remove('visible'); searchInput.blur() }
  })

  function updateFocus(items) {
    items.forEach((el, i) => el.classList.toggle('focused', i === searchFocusIdx))
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.header-search')) searchDropdown.classList.remove('visible')
  })

  // Notification button
  document.getElementById('notification-btn').addEventListener('click', () => {
    toggleNotificationPanel()
  })

  // User menu — logout
  document.getElementById('user-menu').addEventListener('click', () => {
    const existing = document.getElementById('user-dropdown')
    if (existing) { existing.remove(); return }
    const dropdown = document.createElement('div')
    dropdown.id = 'user-dropdown'
    dropdown.style.cssText = 'position:absolute;top:52px;right:16px;background:var(--bg-secondary);border:1px solid var(--border);border-radius:var(--radius-lg);box-shadow:var(--shadow-lg);padding:6px;z-index:100;min-width:160px;animation:fadeInDown 0.15s ease;'
    dropdown.innerHTML = `
      <div class="sidebar-item" style="padding:8px 12px" onclick="location.hash='/settings'">⚙️ Settings</div>
      <div class="sidebar-item" style="padding:8px 12px" id="logout-btn">🚪 Logout</div>
    `
    document.querySelector('.app-header').appendChild(dropdown)
    dropdown.querySelector('#logout-btn').addEventListener('click', () => {
      store.set('user', null)
      router.navigate('/login')
      dropdown.remove()
    })
    setTimeout(() => {
      document.addEventListener('click', function handler(e) {
        if (!e.target.closest('#user-dropdown') && !e.target.closest('#user-menu')) {
          dropdown.remove()
          document.removeEventListener('click', handler)
        }
      })
    }, 10)
  })

  // Load notification count
  loadNotificationCount()
  loadOverdueBadge()
}

async function loadNotificationCount() {
  try {
    const count = await window.api.settings.getUnreadCount()
    const badge = document.getElementById('notif-badge')
    if (badge) badge.style.display = count > 0 ? 'block' : 'none'
    store.set('unreadCount', count)
  } catch(e) {}
}

async function loadOverdueBadge() {
  try {
    const { total } = await window.api.circulation.getOverdue()
    const badge = document.getElementById('overdue-badge')
    if (badge && total > 0) {
      badge.textContent = total > 99 ? '99+' : total
      badge.style.display = 'inline'
    }
  } catch(e) {}
}

async function toggleNotificationPanel() {
  const root = document.getElementById('notification-panel-root')
  if (root.querySelector('.notification-panel')) {
    root.innerHTML = ''
    return
  }

  const notifications = await window.api.settings.getNotifications({ limit: 50 })

  root.innerHTML = `
    <div class="notification-panel">
      <div class="notification-panel-header">
        <h3 style="font-weight:700;font-size:var(--font-md)">Notifications</h3>
        <div class="flex gap-8">
          <button class="btn btn-sm btn-ghost" id="mark-all-read">Mark all read</button>
          <button class="modal-close" id="close-notif">✕</button>
        </div>
      </div>
      <div class="notification-panel-body">
        ${notifications.length === 0 ? '<div class="empty-state"><div class="empty-state-icon">🔔</div><div class="empty-state-title">No notifications</div></div>' :
          notifications.map(n => `
            <div class="notification-item ${n.is_read ? '' : 'unread'}" data-id="${n.id}">
              <div class="notification-item-title">${n.title}</div>
              <div class="notification-item-message">${n.message}</div>
              <div class="notification-item-time">${n.created_at}</div>
            </div>
          `).join('')}
      </div>
    </div>
  `

  root.querySelector('#close-notif').addEventListener('click', () => { root.innerHTML = '' })
  root.querySelector('#mark-all-read')?.addEventListener('click', async () => {
    await window.api.settings.markAllRead()
    loadNotificationCount()
    root.innerHTML = ''
  })

  // Click outside to close
  root.querySelector('.notification-panel').addEventListener('click', (e) => e.stopPropagation())
  setTimeout(() => {
    document.addEventListener('click', function handler() {
      root.innerHTML = ''
      document.removeEventListener('click', handler)
    }, { once: true })
  }, 10)
}
