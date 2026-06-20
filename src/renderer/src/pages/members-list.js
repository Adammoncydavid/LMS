import store from '../store.js'
import { debounce, statusTag, paginationHtml, formatCurrency } from '../utils/ui.js'

let currentPage = 1

export async function renderMembersList() {
  const content = document.getElementById('page-content')
  content.innerHTML = `
    <div class="page-header">
      <div><h1 class="page-title">Members</h1><p class="page-subtitle">Manage library members</p></div>
      <div class="page-actions">
        ${store.hasPermission('members', 'create') ? '<button class="btn btn-primary" onclick="location.hash=\'/members/new\'">+ Add Member</button>' : ''}
      </div>
    </div>
    <div class="data-table-wrapper">
      <div class="data-table-toolbar">
        <div class="data-table-search">
          <span class="search-icon">🔍</span>
          <input type="text" id="members-search" placeholder="Search members...">
        </div>
        <select class="form-select" id="filter-member-status" style="width:auto;padding:5px 28px 5px 10px;font-size:var(--font-xs)">
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="expired">Expired</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>
      <div id="members-table-body"><div style="padding:40px;text-align:center"><div class="loading-spinner" style="margin:0 auto"></div></div></div>
    </div>
  `
  await loadMembers()
  document.getElementById('members-search')?.addEventListener('input', debounce(() => { currentPage = 1; loadMembers() }, 250))
  document.getElementById('filter-member-status')?.addEventListener('change', () => { currentPage = 1; loadMembers() })
}

async function loadMembers() {
  const search = document.getElementById('members-search')?.value || ''
  const status = document.getElementById('filter-member-status')?.value || ''
  const result = await window.api.members.getAll({ page: currentPage, limit: 50, search, status: status || undefined })
  const tbody = document.getElementById('members-table-body')

  if (result.members.length === 0) {
    tbody.innerHTML = `<div class="empty-state"><div class="empty-state-icon">👥</div><div class="empty-state-title">No members found</div>
      ${store.hasPermission('members', 'create') ? '<button class="btn btn-primary" onclick="location.hash=\'/members/new\'">+ Add Member</button>' : ''}</div>`
    return
  }

  tbody.innerHTML = `
    <table class="data-table">
      <thead><tr><th>Member ID</th><th>Name</th><th>Type</th><th>Phone</th><th>Active Borrows</th><th>Fines</th><th>Status</th></tr></thead>
      <tbody>
        ${result.members.map(m => `
          <tr class="clickable-row" onclick="location.hash='/members/${m.id}'">
            <td style="font-family:monospace;font-size:var(--font-xs)">${m.member_id}</td>
            <td><span style="font-weight:600">${m.name}</span></td>
            <td>${m.membership_type}</td>
            <td>${m.phone || '—'}</td>
            <td>${m.active_borrows || 0}</td>
            <td>${m.outstanding_fines > 0 ? `<span style="color:var(--danger);font-weight:600">${formatCurrency(m.outstanding_fines)}</span>` : '—'}</td>
            <td>${statusTag(m.status)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <div class="data-table-footer">
      <span>Showing ${(currentPage-1)*50+1}–${Math.min(currentPage*50, result.total)} of ${result.total}</span>
      ${paginationHtml(result.page, result.totalPages)}
    </div>
  `

  tbody.querySelectorAll('.pagination-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const page = parseInt(btn.dataset.page)
      if (page >= 1 && page <= result.totalPages) { currentPage = page; loadMembers() }
    })
  })
}
