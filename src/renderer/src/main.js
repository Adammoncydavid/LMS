import router from './router.js'
import store from './store.js'
import { renderLogin } from './pages/login.js'
import { renderDashboard } from './pages/dashboard.js'
import { renderBooksList } from './pages/books-list.js'
import { renderBookDetail } from './pages/book-detail.js'
import { renderBookForm } from './pages/book-form.js'
import { renderMembersList } from './pages/members-list.js'
import { renderMemberDetail } from './pages/member-detail.js'
import { renderMemberForm } from './pages/member-form.js'
import { renderIssue } from './pages/issue.js'
import { renderReturn } from './pages/return.js'
import { renderOverdue } from './pages/overdue.js'
import { renderReservations } from './pages/reservations.js'
import { renderFines } from './pages/fines.js'
import { renderReports } from './pages/reports.js'
import { renderBarcodes } from './pages/barcodes.js'
import { renderInventory } from './pages/inventory.js'
import { renderSettings } from './pages/settings.js'
import { renderBackup } from './pages/backup.js'
import { renderUsers } from './pages/users.js'
import { renderShell } from './components/shell.js'
import { debounce } from './utils/ui.js'

// Theme
function initTheme() {
  const saved = localStorage.getItem('lms-theme') || 'light'
  document.documentElement.setAttribute('data-theme', saved)
  store.set('theme', saved)
}

store.on('theme', (theme) => {
  document.documentElement.setAttribute('data-theme', theme)
  localStorage.setItem('lms-theme', theme)
})

// Routes
const publicRoutes = ['/login']

router.beforeEach = (route) => {
  if (!publicRoutes.includes(route) && !store.isLoggedIn()) {
    router.navigate('/login')
    return false
  }
  return true
}

router
  .on('/login', () => renderLogin())
  .on('/dashboard', () => renderPage(renderDashboard))
  .on('/books', () => renderPage(renderBooksList))
  .on('/books/new', () => renderPage(renderBookForm))
  .on('/books/:id', (p) => renderPage(() => renderBookDetail(p.id)))
  .on('/books/:id/edit', (p) => renderPage(() => renderBookForm(p.id)))
  .on('/members', () => renderPage(renderMembersList))
  .on('/members/new', () => renderPage(renderMemberForm))
  .on('/members/:id', (p) => renderPage(() => renderMemberDetail(p.id)))
  .on('/members/:id/edit', (p) => renderPage(() => renderMemberForm(p.id)))
  .on('/circulation/issue', () => renderPage(renderIssue))
  .on('/circulation/return', () => renderPage(renderReturn))
  .on('/circulation/overdue', () => renderPage(renderOverdue))
  .on('/reservations', () => renderPage(renderReservations))
  .on('/fines', () => renderPage(renderFines))
  .on('/reports', () => renderPage(renderReports))
  .on('/barcodes', () => renderPage(renderBarcodes))
  .on('/inventory', () => renderPage(renderInventory))
  .on('/settings', () => renderPage(renderSettings))
  .on('/backup', () => renderPage(renderBackup))
  .on('/users', () => renderPage(renderUsers))

let shellRendered = false

function renderPage(pageRenderer) {
  if (!shellRendered) {
    renderShell()
    shellRendered = true
  }
  const content = document.getElementById('page-content')
  if (content) {
    content.innerHTML = ''
    pageRenderer()
  }
  // Update active sidebar item
  updateSidebarActive()
}

function updateSidebarActive() {
  const hash = window.location.hash.slice(1)
  document.querySelectorAll('.sidebar-item').forEach(el => {
    const href = el.dataset.route
    if (!href) return
    el.classList.toggle('active', hash.startsWith(href))
  })
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (!store.isLoggedIn()) return

  // Don't trigger if typing in input
  const tag = e.target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    if (e.key === 'Escape') e.target.blur()
    return
  }

  if (e.key === 'F1') { e.preventDefault(); document.getElementById('global-search')?.focus() }
  if (e.key === 'F2') { e.preventDefault(); router.navigate('/circulation/issue') }
  if (e.key === 'F3') { e.preventDefault(); router.navigate('/circulation/return') }
  if (e.ctrlKey && e.key === 'b') { e.preventDefault(); router.navigate('/books/new') }
  if (e.ctrlKey && e.key === 'm') { e.preventDefault(); router.navigate('/members/new') }
  if (e.ctrlKey && e.key === 'r') { e.preventDefault(); router.navigate('/reports') }
  if (e.ctrlKey && e.key === 'd') { e.preventDefault(); router.navigate('/dashboard') }
  if (e.ctrlKey && e.key === 't') {
    e.preventDefault()
    store.set('theme', store.get('theme') === 'dark' ? 'light' : 'dark')
  }
})

// Init
initTheme()
router.start()
