// Toast notification system
let toastId = 0

export function showToast(type, title, message, duration = 4000) {
  const container = document.getElementById('toast-container')
  if (!container) return

  const id = ++toastId
  const icons = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ'
  }

  const toast = document.createElement('div')
  toast.className = `toast toast-${type}`
  toast.id = `toast-${id}`
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || 'ℹ'}</span>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      ${message ? `<div class="toast-message">${message}</div>` : ''}
    </div>
    <span class="toast-close" onclick="this.parentElement.remove()">✕</span>
  `
  container.appendChild(toast)

  if (duration > 0) {
    setTimeout(() => toast.remove(), duration)
  }
  return id
}

// Modal system
export function showModal({ title, content, size, onConfirm, confirmText, cancelText, danger }) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root')
    const overlay = document.createElement('div')
    overlay.className = 'modal-overlay'

    const sizeClass = size === 'lg' ? 'modal-lg' : size === 'xl' ? 'modal-xl' : ''

    overlay.innerHTML = `
      <div class="modal ${sizeClass}">
        <div class="modal-header">
          <h3 class="modal-title">${title}</h3>
          <button class="modal-close" id="modal-close-btn">✕</button>
        </div>
        <div class="modal-body">${typeof content === 'string' ? content : ''}</div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="modal-cancel-btn">${cancelText || 'Cancel'}</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="modal-confirm-btn">${confirmText || 'Confirm'}</button>
        </div>
      </div>
    `

    if (typeof content !== 'string' && content instanceof HTMLElement) {
      overlay.querySelector('.modal-body').appendChild(content)
    }

    const close = (result) => {
      overlay.remove()
      resolve(result)
    }

    overlay.querySelector('#modal-close-btn').onclick = () => close(false)
    overlay.querySelector('#modal-cancel-btn').onclick = () => close(false)
    overlay.querySelector('#modal-confirm-btn').onclick = async () => {
      if (onConfirm) await onConfirm()
      close(true)
    }
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(false) })

    root.appendChild(overlay)
  })
}

export function showConfirm(title, message, { danger = false, confirmText = 'Confirm' } = {}) {
  return showModal({ title, content: `<p style="color:var(--text-secondary);font-size:var(--font-sm)">${message}</p>`, danger, confirmText })
}

// Format helpers
export function formatDate(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function formatCurrency(amount, symbol = '$') {
  if (amount === null || amount === undefined) return '—'
  return `${symbol}${Number(amount).toFixed(2)}`
}

export function formatFileSize(bytes) {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

export function timeAgo(dateStr) {
  const now = new Date()
  const d = new Date(dateStr)
  const diff = Math.floor((now - d) / 1000)
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`
  return formatDate(dateStr)
}

export function statusTag(status) {
  const map = {
    available: 'tag-available', issued: 'tag-issued', reserved: 'tag-reserved',
    lost: 'tag-lost', damaged: 'tag-damaged', repair: 'tag-repair', withdrawn: 'tag-lost',
    overdue: 'tag-overdue', returned: 'tag-available',
    active: 'tag-active', expired: 'tag-expired', suspended: 'tag-suspended', blocked: 'tag-expired',
    pending: 'tag-pending', partial: 'tag-pending', paid: 'tag-paid', waived: 'tag-waived',
    waiting: 'tag-pending', ready: 'tag-available', fulfilled: 'tag-paid', cancelled: 'tag-expired'
  }
  return `<span class="tag ${map[status] || ''}">${status}</span>`
}

// Debounce
export function debounce(fn, ms = 150) {
  let timer
  return (...args) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), ms)
  }
}

// Generate pagination HTML
export function paginationHtml(page, totalPages) {
  if (totalPages <= 1) return ''
  let html = '<div class="pagination">'
  html += `<button class="pagination-btn" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>‹</button>`
  const start = Math.max(1, page - 2)
  const end = Math.min(totalPages, page + 2)
  for (let i = start; i <= end; i++) {
    html += `<button class="pagination-btn ${i === page ? 'active' : ''}" data-page="${i}">${i}</button>`
  }
  html += `<button class="pagination-btn" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>›</button>`
  html += '</div>'
  return html
}
