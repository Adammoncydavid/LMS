import { formatDate, statusTag, showToast, showConfirm, paginationHtml } from '../utils/ui.js'

let currentPage = 1

export async function renderReservations() {
  const content = document.getElementById('page-content')
  content.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">Reservations</h1><p class="page-subtitle">Manage member book holds</p></div></div>
    <div class="data-table-wrapper">
      <div class="data-table-toolbar">
        <select class="form-select" id="res-status" style="width:auto;padding:5px 28px 5px 10px;font-size:var(--font-xs)">
          <option value="">All Statuses</option>
          <option value="waiting" selected>Waiting</option>
          <option value="ready">Ready for Pickup</option>
          <option value="fulfilled">Fulfilled</option>
          <option value="cancelled">Cancelled</option>
          <option value="expired">Expired</option>
        </select>
      </div>
      <div id="res-table-body"><div style="padding:40px;text-align:center"><div class="loading-spinner" style="margin:0 auto"></div></div></div>
    </div>
  `
  await loadReservations()
  document.getElementById('res-status').addEventListener('change', () => { currentPage = 1; loadReservations() })
}

async function loadReservations() {
  const status = document.getElementById('res-status').value
  const result = await window.api.reservations.getAll({ page: currentPage, limit: 50, status: status || undefined })
  const tbody = document.getElementById('res-table-body')

  if (result.reservations.length === 0) {
    tbody.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🔖</div><div class="empty-state-title">No reservations found</div></div>`
    return
  }

  tbody.innerHTML = `
    <table class="data-table">
      <thead><tr><th>Date</th><th>Book</th><th>Member</th><th>Queue Pos</th><th>Expiry</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>
        ${result.reservations.map(r => `
          <tr>
            <td>${formatDate(r.created_at)}</td>
            <td><div style="font-weight:600">${r.book_title}</div>${r.available_copies > 0 ? `<span style="font-size:10px;color:var(--success)">${r.available_copies} available</span>` : ''}</td>
            <td><div style="font-weight:600">${r.member_name}</div><div style="font-size:var(--font-xs);color:var(--text-tertiary)">${r.member_code}</div></td>
            <td>#${r.queue_position}</td>
            <td>${formatDate(r.expiry_date)}</td>
            <td>${statusTag(r.status)}</td>
            <td>
              ${(r.status === 'waiting' || r.status === 'ready') ? `<button class="btn btn-sm btn-ghost cancel-btn" data-id="${r.id}">Cancel</button>` : '—'}
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <div class="data-table-footer"><span>Showing ${(currentPage-1)*50+1}–${Math.min(currentPage*50, result.total)} of ${result.total}</span>${paginationHtml(result.page, result.totalPages)}</div>
  `

  tbody.querySelectorAll('.cancel-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (await showConfirm('Cancel Reservation', 'Are you sure you want to cancel this reservation?')) {
        await window.api.reservations.cancel(parseInt(btn.dataset.id))
        showToast('success', 'Reservation Cancelled')
        loadReservations()
      }
    })
  })

  tbody.querySelectorAll('.pagination-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const page = parseInt(btn.dataset.page)
      if (page >= 1 && page <= result.totalPages) { currentPage = page; loadReservations() }
    })
  })
}
