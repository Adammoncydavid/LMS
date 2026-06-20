import { formatDate, formatCurrency, statusTag, showToast, paginationHtml, showModal } from '../utils/ui.js'

let currentPage = 1

export async function renderFines() {
  const content = document.getElementById('page-content')
  content.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">Fines & Payments</h1><p class="page-subtitle">Manage late fees and manual charges</p></div></div>
    <div class="stat-grid" id="fines-summary"></div>
    <div class="data-table-wrapper">
      <div class="data-table-toolbar">
        <select class="form-select" id="fines-status" style="width:auto;padding:5px 28px 5px 10px;font-size:var(--font-xs)">
          <option value="">All Statuses</option>
          <option value="pending" selected>Pending</option>
          <option value="partial">Partial</option>
          <option value="paid">Paid</option>
          <option value="waived">Waived</option>
        </select>
      </div>
      <div id="fines-table-body"><div style="padding:40px;text-align:center"><div class="loading-spinner" style="margin:0 auto"></div></div></div>
    </div>
  `

  loadSummary()
  await loadFines()
  document.getElementById('fines-status').addEventListener('change', () => { currentPage = 1; loadFines() })
}

async function loadSummary() {
  try {
    const summary = await window.api.fines.getSummary()
    document.getElementById('fines-summary').innerHTML = `
      <div class="stat-card"><div class="stat-icon red">💰</div><div class="stat-info"><div class="stat-label">Total Outstanding</div><div class="stat-value">${formatCurrency(summary.total_outstanding)}</div></div></div>
      <div class="stat-card"><div class="stat-icon green">💵</div><div class="stat-info"><div class="stat-label">Total Collected</div><div class="stat-value">${formatCurrency(summary.total_collected)}</div></div></div>
      <div class="stat-card"><div class="stat-icon orange">⏳</div><div class="stat-info"><div class="stat-label">Pending Fines</div><div class="stat-value">${summary.pending_count}</div></div></div>
    `
  } catch(e) {}
}

async function loadFines() {
  const status = document.getElementById('fines-status').value
  const result = await window.api.fines.getAll({ page: currentPage, limit: 50, status: status || undefined })
  const tbody = document.getElementById('fines-table-body')

  if (result.fines.length === 0) {
    tbody.innerHTML = `<div class="empty-state"><div class="empty-state-icon">💰</div><div class="empty-state-title">No fines found</div></div>`
    return
  }

  tbody.innerHTML = `
    <table class="data-table">
      <thead><tr><th>Date</th><th>Member</th><th>Book / Reason</th><th>Type</th><th>Amount</th><th>Paid</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>
        ${result.fines.map(f => {
          const outstanding = f.amount - f.paid_amount
          return `
          <tr>
            <td>${formatDate(f.created_at)}</td>
            <td><div style="font-weight:600">${f.member_name}</div><div style="font-size:var(--font-xs);color:var(--text-tertiary)">${f.member_code}</div></td>
            <td><div class="truncate" style="max-width:200px" title="${f.book_title || f.notes}">${f.book_title || f.notes || '—'}</div></td>
            <td>${f.fine_type}</td>
            <td style="font-weight:600">${formatCurrency(f.amount)}</td>
            <td>${formatCurrency(f.paid_amount)}</td>
            <td>${statusTag(f.status)}</td>
            <td>
              ${(f.status === 'pending' || f.status === 'partial') ? `
                <button class="btn btn-sm btn-primary pay-btn" data-id="${f.id}" data-amt="${outstanding}">Pay</button>
                <button class="btn btn-sm btn-ghost waive-btn" data-id="${f.id}">Waive</button>
              ` : '—'}
            </td>
          </tr>
        `}).join('')}
      </tbody>
    </table>
    <div class="data-table-footer"><span>Showing ${(currentPage-1)*50+1}–${Math.min(currentPage*50, result.total)} of ${result.total}</span>${paginationHtml(result.page, result.totalPages)}</div>
  `

  tbody.querySelectorAll('.pay-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = parseInt(btn.dataset.id)
      const amt = parseFloat(btn.dataset.amt)

      const form = document.createElement('div')
      form.innerHTML = `
        <div class="form-group">
          <label class="form-label">Payment Amount</label>
          <input type="number" id="pay-amt-input" class="form-input" value="${amt.toFixed(2)}" step="0.01" max="${amt}">
        </div>
      `

      const result = await showModal({
        title: 'Process Payment',
        content: form,
        confirmText: 'Process Payment'
      })

      if (result) {
        const val = parseFloat(form.querySelector('#pay-amt-input').value)
        if (val > 0) {
          await window.api.fines.pay(id, val)
          showToast('success', 'Payment processed')
          loadFines()
          loadSummary()
        }
      }
    })
  })

  tbody.querySelectorAll('.waive-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = parseInt(btn.dataset.id)
      const form = document.createElement('div')
      form.innerHTML = `<div class="form-group"><label class="form-label">Reason</label><input type="text" id="waive-reason" class="form-input" placeholder="Waiver reason"></div>`

      if (await showModal({ title: 'Waive Fine', content: form, confirmText: 'Waive Fine', danger: true })) {
        await window.api.fines.waive(id, form.querySelector('#waive-reason').value)
        showToast('success', 'Fine waived')
        loadFines()
        loadSummary()
      }
    })
  })

  tbody.querySelectorAll('.pagination-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const page = parseInt(btn.dataset.page)
      if (page >= 1 && page <= result.totalPages) { currentPage = page; loadFines() }
    })
  })
}
