import { formatDate, statusTag, showToast, showConfirm } from '../utils/ui.js'
import store from '../store.js'
import router from '../router.js'

export async function renderBookDetail(id) {
  const content = document.getElementById('page-content')
  content.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:200px"><div class="loading-spinner"></div></div>'

  try {
    const book = await window.api.books.getById(parseInt(id))
    if (!book) {
      content.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📚</div><div class="empty-state-title">Book not found</div></div>'
      return
    }

    content.innerHTML = `
      <div class="page-header">
        <div style="display:flex;align-items:center;gap:12px">
          <button class="btn btn-ghost btn-icon" onclick="location.hash='/books'">←</button>
          <div>
            <h1 class="page-title">${book.title}</h1>
            <p class="page-subtitle">${book.subtitle || ''} ${book.authors?.map(a => a.name).join(', ') || ''}</p>
          </div>
        </div>
        <div class="page-actions">
          ${store.hasPermission('books', 'edit') ? `<button class="btn btn-secondary" onclick="location.hash='/books/${book.id}/edit'">✏️ Edit</button>` : ''}
          ${store.hasPermission('books', 'edit') ? `<button class="btn btn-secondary" id="add-copy-btn">+ Add Copy</button>` : ''}
          ${store.hasPermission('books', 'delete') ? `<button class="btn btn-danger btn-sm" id="delete-book-btn">🗑 Delete</button>` : ''}
        </div>
      </div>

      <div class="detail-grid">
        <div class="detail-sidebar">
          <div class="card">
            <div style="width:100%;height:200px;background:var(--bg-tertiary);border-radius:var(--radius-md);display:flex;align-items:center;justify-content:center;font-size:64px;margin-bottom:16px">📖</div>
            <div class="detail-field">
              <div class="detail-field-label">ISBN</div>
              <div class="detail-field-value" style="font-family:monospace">${book.isbn || '—'}</div>
            </div>
            <div class="detail-field">
              <div class="detail-field-label">Category</div>
              <div class="detail-field-value">${book.category_name || '—'}</div>
            </div>
            <div class="detail-field">
              <div class="detail-field-label">Publisher</div>
              <div class="detail-field-value">${book.publisher_name || '—'}</div>
            </div>
            <div class="detail-field">
              <div class="detail-field-label">Edition</div>
              <div class="detail-field-value">${book.edition || '—'}</div>
            </div>
            <div class="detail-field">
              <div class="detail-field-label">Language</div>
              <div class="detail-field-value">${book.language || '—'}</div>
            </div>
            <div class="detail-field">
              <div class="detail-field-label">Subject</div>
              <div class="detail-field-value">${book.subject || '—'}</div>
            </div>
            <div class="detail-field">
              <div class="detail-field-label">Shelf Location</div>
              <div class="detail-field-value">${book.shelf_label || '—'}</div>
            </div>
            <div class="detail-field">
              <div class="detail-field-label">Price</div>
              <div class="detail-field-value">${book.price ? '$' + book.price : '—'}</div>
            </div>
            <div class="detail-field">
              <div class="detail-field-label">Added</div>
              <div class="detail-field-value">${formatDate(book.created_at)}</div>
            </div>
          </div>
        </div>
        <div>
          <div class="card mb-24">
            <div class="card-header">
              <div class="card-title">Copies (${book.copies?.length || 0})</div>
            </div>
            ${book.copies?.length > 0 ? `
              <table class="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Barcode</th>
                    <th>Status</th>
                    <th>Condition</th>
                    <th>Transactions</th>
                    ${store.hasPermission('books', 'edit') ? '<th>Actions</th>' : ''}
                  </tr>
                </thead>
                <tbody>
                  ${book.copies.map(c => `
                    <tr>
                      <td>Copy ${c.copy_number}</td>
                      <td style="font-family:monospace;font-size:var(--font-xs)">${c.barcode}</td>
                      <td>${statusTag(c.status)}</td>
                      <td>${c.condition_note || 'Good'}</td>
                      <td>${c.transaction_count || 0}</td>
                      ${store.hasPermission('books', 'edit') ? `
                      <td>
                        <select class="form-select copy-status-select" data-copy-id="${c.id}" style="width:auto;padding:3px 24px 3px 8px;font-size:var(--font-xs)">
                          <option value="available" ${c.status === 'available' ? 'selected' : ''}>Available</option>
                          <option value="issued" ${c.status === 'issued' ? 'selected' : ''}>Issued</option>
                          <option value="lost" ${c.status === 'lost' ? 'selected' : ''}>Lost</option>
                          <option value="damaged" ${c.status === 'damaged' ? 'selected' : ''}>Damaged</option>
                          <option value="repair" ${c.status === 'repair' ? 'selected' : ''}>Under Repair</option>
                          <option value="withdrawn" ${c.status === 'withdrawn' ? 'selected' : ''}>Withdrawn</option>
                        </select>
                      </td>` : ''}
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : '<div class="empty-state"><div class="empty-state-text">No copies added yet</div></div>'}
          </div>

          ${book.description ? `
          <div class="card mb-24">
            <div class="card-header"><div class="card-title">Description</div></div>
            <p style="font-size:var(--font-sm);color:var(--text-secondary);line-height:1.7">${book.description}</p>
          </div>
          ` : ''}

          ${book.keywords ? `
          <div class="card mb-24">
            <div class="card-header"><div class="card-title">Keywords</div></div>
            <div>${book.keywords.split(',').map(k => `<span class="tag" style="margin:2px;background:var(--bg-tertiary);color:var(--text-secondary)">${k.trim()}</span>`).join('')}</div>
          </div>
          ` : ''}

          <div class="card">
            <div class="card-header"><div class="card-title">Authors</div></div>
            ${book.authors?.length > 0 ?
              book.authors.map(a => `<div style="padding:8px 0;border-bottom:1px solid var(--border)"><span style="font-weight:600">${a.name}</span> <span class="tag" style="background:var(--bg-tertiary)">${a.role}</span></div>`).join('') :
              '<div class="text-secondary text-sm">No authors listed</div>'}
          </div>
        </div>
      </div>
    `

    // Add copy button
    document.getElementById('add-copy-btn')?.addEventListener('click', async () => {
      const result = await window.api.books.addCopy(book.id)
      if (result.success) {
        showToast('success', 'Copy Added', `Barcode: ${result.barcode}`)
        renderBookDetail(id)
      }
    })

    // Delete book
    document.getElementById('delete-book-btn')?.addEventListener('click', async () => {
      const confirmed = await showConfirm('Delete Book', `Are you sure you want to delete "${book.title}"? This action cannot be undone.`, { danger: true, confirmText: 'Delete' })
      if (confirmed) {
        const result = await window.api.books.delete(book.id)
        if (result.success) {
          showToast('success', 'Book Deleted')
          router.navigate('/books')
        } else {
          showToast('error', 'Error', result.error)
        }
      }
    })

    // Copy status change
    document.querySelectorAll('.copy-status-select').forEach(select => {
      select.addEventListener('change', async () => {
        const copyId = parseInt(select.dataset.copyId)
        await window.api.books.updateCopyStatus(copyId, select.value)
        showToast('success', 'Status Updated')
      })
    })

  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-title">Error</div><div class="empty-state-text">${err.message}</div></div>`
  }
}
