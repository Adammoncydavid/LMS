import { formatDate, formatCurrency, statusTag, showToast, showConfirm } from '../utils/ui.js'
import store from '../store.js'
import router from '../router.js'

export async function renderMemberDetail(id) {
  const content = document.getElementById('page-content')
  content.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:200px"><div class="loading-spinner"></div></div>'

  const member = await window.api.members.getById(parseInt(id))
  if (!member) { content.innerHTML = '<div class="empty-state"><div class="empty-state-title">Member not found</div></div>'; return }

  content.innerHTML = `
    <div class="page-header">
      <div style="display:flex;align-items:center;gap:12px">
        <button class="btn btn-ghost btn-icon" onclick="location.hash='/members'">←</button>
        <div>
          <h1 class="page-title">${member.name}</h1>
          <p class="page-subtitle">${member.member_id} • ${member.membership_type} ${statusTag(member.status)}</p>
        </div>
      </div>
      <div class="page-actions">
        ${store.hasPermission('members', 'edit') ? `<button class="btn btn-secondary" onclick="location.hash='/members/${member.id}/edit'">✏️ Edit</button>` : ''}
        ${store.hasPermission('members', 'delete') ? `<button class="btn btn-danger btn-sm" id="delete-member-btn">🗑 Delete</button>` : ''}
      </div>
    </div>
    <div class="detail-grid">
      <div class="detail-sidebar">
        <div class="card">
          <div style="width:100%;height:140px;background:var(--bg-tertiary);border-radius:var(--radius-md);display:flex;align-items:center;justify-content:center;font-size:56px;margin-bottom:16px">👤</div>
          <div class="detail-field"><div class="detail-field-label">Member ID</div><div class="detail-field-value" style="font-family:monospace">${member.member_id}</div></div>
          <div class="detail-field"><div class="detail-field-label">Phone</div><div class="detail-field-value">${member.phone || '—'}</div></div>
          <div class="detail-field"><div class="detail-field-label">Email</div><div class="detail-field-value">${member.email || '—'}</div></div>
          <div class="detail-field"><div class="detail-field-label">Address</div><div class="detail-field-value">${member.address || '—'}</div></div>
          <div class="detail-field"><div class="detail-field-label">Type</div><div class="detail-field-value">${member.membership_type}</div></div>
          <div class="detail-field"><div class="detail-field-label">Borrowing Limit</div><div class="detail-field-value">${member.borrowing_limit}</div></div>
          <div class="detail-field"><div class="detail-field-label">Active Borrows</div><div class="detail-field-value">${member.active_borrows || 0}</div></div>
          <div class="detail-field"><div class="detail-field-label">Outstanding Fines</div><div class="detail-field-value" style="color:${member.outstanding_fines > 0 ? 'var(--danger)' : 'inherit'};font-weight:600">${formatCurrency(member.outstanding_fines)}</div></div>
          <div class="detail-field"><div class="detail-field-label">Joined</div><div class="detail-field-value">${formatDate(member.join_date)}</div></div>
          <div class="detail-field"><div class="detail-field-label">Expires</div><div class="detail-field-value">${formatDate(member.expiry_date)}</div></div>
        </div>
      </div>
      <div>
        <div class="tabs">
          <div class="tab active" data-tab="history">Borrow History (${member.borrowHistory?.length || 0})</div>
          <div class="tab" data-tab="fines">Fines (${member.fineHistory?.length || 0})</div>
          <div class="tab" data-tab="reservations">Reservations (${member.activeReservations?.length || 0})</div>
        </div>
        <div id="tab-content">
          ${renderBorrowHistory(member.borrowHistory || [])}
        </div>
      </div>
    </div>
  `

  // Tab switching
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'))
      tab.classList.add('active')
      const tc = document.getElementById('tab-content')
      if (tab.dataset.tab === 'history') tc.innerHTML = renderBorrowHistory(member.borrowHistory || [])
      if (tab.dataset.tab === 'fines') tc.innerHTML = renderFineHistory(member.fineHistory || [])
      if (tab.dataset.tab === 'reservations') tc.innerHTML = renderReservationsList(member.activeReservations || [])
    })
  })

  document.getElementById('delete-member-btn')?.addEventListener('click', async () => {
    const confirmed = await showConfirm('Delete Member', `Delete "${member.name}"? This cannot be undone.`, { danger: true, confirmText: 'Delete' })
    if (confirmed) {
      const result = await window.api.members.delete(member.id)
      if (result.success) { showToast('success', 'Member Deleted'); router.navigate('/members') }
      else showToast('error', 'Error', result.error)
    }
  })
}

function renderBorrowHistory(history) {
  if (history.length === 0) return '<div class="empty-state"><div class="empty-state-text">No borrow history</div></div>'
  return `<div class="card"><table class="data-table"><thead><tr><th>Book</th><th>Barcode</th><th>Issued</th><th>Due</th><th>Returned</th><th>Status</th></tr></thead>
    <tbody>${history.map(h => `<tr>
      <td style="font-weight:600">${h.book_title}</td>
      <td style="font-family:monospace;font-size:var(--font-xs)">${h.barcode}</td>
      <td>${formatDate(h.issue_date)}</td><td>${formatDate(h.due_date)}</td>
      <td>${h.return_date ? formatDate(h.return_date) : '—'}</td><td>${statusTag(h.status)}</td>
    </tr>`).join('')}</tbody></table></div>`
}

function renderFineHistory(fines) {
  if (fines.length === 0) return '<div class="empty-state"><div class="empty-state-text">No fines</div></div>'
  return `<div class="card"><table class="data-table"><thead><tr><th>Book</th><th>Type</th><th>Amount</th><th>Paid</th><th>Status</th><th>Date</th></tr></thead>
    <tbody>${fines.map(f => `<tr>
      <td>${f.book_title || '—'}</td><td>${f.fine_type}</td>
      <td>${formatCurrency(f.amount)}</td><td>${formatCurrency(f.paid_amount)}</td>
      <td>${statusTag(f.status)}</td><td>${formatDate(f.created_at)}</td>
    </tr>`).join('')}</tbody></table></div>`
}

function renderReservationsList(reservations) {
  if (reservations.length === 0) return '<div class="empty-state"><div class="empty-state-text">No active reservations</div></div>'
  return `<div class="card"><table class="data-table"><thead><tr><th>Book</th><th>Position</th><th>Status</th><th>Date</th></tr></thead>
    <tbody>${reservations.map(r => `<tr>
      <td style="font-weight:600">${r.book_title}</td><td>#${r.queue_position}</td>
      <td>${statusTag(r.status)}</td><td>${formatDate(r.reserved_date)}</td>
    </tr>`).join('')}</tbody></table></div>`
}
