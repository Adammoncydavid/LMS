import router from '../router.js'
import store from '../store.js'
import { debounce, statusTag, paginationHtml } from '../utils/ui.js'

let currentPage = 1
let currentFilters = {}

export async function renderBooksList() {
  const content = document.getElementById('page-content')
  content.innerHTML = buildPage()
  await loadBooks()
  bindEvents()
}

function buildPage() {
  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Books</h1>
        <p class="page-subtitle">Manage your library collection</p>
      </div>
      <div class="page-actions">
        ${store.hasPermission('books', 'create') ? '<button class="btn btn-primary" onclick="location.hash=\'/books/new\'">+ Add Book</button>' : ''}
      </div>
    </div>
    <div class="data-table-wrapper">
      <div class="data-table-toolbar">
        <div class="data-table-search">
          <span class="search-icon">🔍</span>
          <input type="text" id="books-search" placeholder="Search books...">
        </div>
        <div class="filters-panel" id="books-filters">
          <select class="form-select" id="filter-category" style="width:auto;padding:5px 28px 5px 10px;font-size:var(--font-xs)">
            <option value="">All Categories</option>
          </select>
          <select class="form-select" id="filter-status" style="width:auto;padding:5px 28px 5px 10px;font-size:var(--font-xs)">
            <option value="">All Statuses</option>
            <option value="available">Available</option>
            <option value="issued">Issued</option>
            <option value="lost">Lost</option>
            <option value="damaged">Damaged</option>
          </select>
          <select class="form-select" id="filter-language" style="width:auto;padding:5px 28px 5px 10px;font-size:var(--font-xs)">
            <option value="">All Languages</option>
          </select>
        </div>
      </div>
      <div id="books-table-body">
        <div style="padding:40px;text-align:center"><div class="loading-spinner" style="margin:0 auto"></div></div>
      </div>
    </div>
  `
}

async function loadBooks() {
  try {
    const search = document.getElementById('books-search')?.value || ''
    const category = document.getElementById('filter-category')?.value || ''
    const status = document.getElementById('filter-status')?.value || ''
    const language = document.getElementById('filter-language')?.value || ''

    const result = await window.api.books.getAll({
      page: currentPage,
      limit: 50,
      search,
      category: category ? parseInt(category) : undefined,
      status: status || undefined,
      language: language || undefined
    })

    const tbody = document.getElementById('books-table-body')
    if (result.books.length === 0) {
      tbody.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📚</div>
          <div class="empty-state-title">No books found</div>
          <div class="empty-state-text">Add your first book to get started</div>
          ${store.hasPermission('books', 'create') ? '<button class="btn btn-primary" onclick="location.hash=\'/books/new\'">+ Add Book</button>' : ''}
        </div>
      `
      return
    }

    tbody.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Author</th>
            <th>Category</th>
            <th>ISBN</th>
            <th>Copies</th>
            <th>Available</th>
            <th>Shelf</th>
          </tr>
        </thead>
        <tbody>
          ${result.books.map(b => `
            <tr class="clickable-row" onclick="location.hash='/books/${b.id}'">
              <td>
                <div style="font-weight:600">${b.title}</div>
                ${b.subtitle ? `<div style="font-size:var(--font-xs);color:var(--text-tertiary)">${b.subtitle}</div>` : ''}
              </td>
              <td>${b.author_names || '<span class="text-tertiary">—</span>'}</td>
              <td>${b.category_name ? `<span class="tag" style="background:${b.category_color}15;color:${b.category_color}">${b.category_name}</span>` : '—'}</td>
              <td style="font-family:monospace;font-size:var(--font-xs)">${b.isbn || '—'}</td>
              <td>${b.total_copy_count || 0}</td>
              <td>${statusTag(b.available_copies > 0 ? 'available' : 'issued').replace(b.available_copies > 0 ? 'available' : 'issued', b.available_copies)}</td>
              <td style="font-size:var(--font-xs)">${b.shelf_label || '—'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div class="data-table-footer">
        <span>Showing ${(currentPage-1)*50 + 1}–${Math.min(currentPage*50, result.total)} of ${result.total} books</span>
        ${paginationHtml(result.page, result.totalPages)}
      </div>
    `

    // Pagination clicks
    tbody.querySelectorAll('.pagination-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const page = parseInt(btn.dataset.page)
        if (page >= 1 && page <= result.totalPages) {
          currentPage = page
          loadBooks()
        }
      })
    })
  } catch (err) {
    console.error('Load books error:', err)
  }
}

async function bindEvents() {
  // Load filter options
  try {
    const [categories, languages] = await Promise.all([
      window.api.books.getCategories(),
      window.api.books.getLanguages()
    ])
    const catSelect = document.getElementById('filter-category')
    categories.forEach(c => {
      const opt = document.createElement('option')
      opt.value = c.id
      opt.textContent = `${c.name} (${c.book_count})`
      catSelect?.appendChild(opt)
    })
    const langSelect = document.getElementById('filter-language')
    languages.forEach(l => {
      const opt = document.createElement('option')
      opt.value = l
      opt.textContent = l
      langSelect?.appendChild(opt)
    })
  } catch(e) {}

  // Search with debounce
  const searchInput = document.getElementById('books-search')
  searchInput?.addEventListener('input', debounce(() => { currentPage = 1; loadBooks() }, 250))

  // Filter changes
  document.getElementById('filter-category')?.addEventListener('change', () => { currentPage = 1; loadBooks() })
  document.getElementById('filter-status')?.addEventListener('change', () => { currentPage = 1; loadBooks() })
  document.getElementById('filter-language')?.addEventListener('change', () => { currentPage = 1; loadBooks() })
}
