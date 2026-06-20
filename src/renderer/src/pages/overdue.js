import { formatDate, formatCurrency } from '../utils/ui.js'

export async function renderOverdue() {
  const content = document.getElementById('page-content')
  content.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">Overdue Books</h1><p class="page-subtitle">Books that have passed their due date</p></div></div>
    <div class="card"><div id="overdue-table"><div style="padding:40px;text-align:center"><div class="loading-spinner" style="margin:0 auto"></div></div></div></div>
  `

  try {
    const result = await window.api.circulation.getOverdue()
    const container = document.getElementById('overdue-table')

    if (result.total === 0) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🎉</div><div class="empty-state-title">No Overdue Books</div><div class="empty-state-text">All issued books are within their due dates.</div></div>`
      return
    }

    container.innerHTML = `
      <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
        <div style="font-weight:600;color:var(--danger)">${result.total} books currently overdue</div>
        <button class="btn btn-secondary btn-sm" onclick="window.print()">🖨️ Print Report</button>
      </div>
      <table class="data-table">
        <thead><tr><th>Member</th><th>Phone</th><th>Book</th><th>Barcode</th><th>Due Date</th><th>Days Overdue</th><th>Est. Fine</th></tr></thead>
        <tbody>
          ${result.overdue.map(item => `
            <tr>
              <td><div style="font-weight:600">${item.member_name}</div><div style="font-size:var(--font-xs);color:var(--text-tertiary)">${item.member_code}</div></td>
              <td>${item.member_phone || '—'}</td>
              <td><div style="font-weight:600;max-width:200px" class="truncate" title="${item.book_title}">${item.book_title}</div></td>
              <td style="font-family:monospace;font-size:var(--font-xs)">${item.barcode}</td>
              <td style="color:var(--danger);font-weight:500">${formatDate(item.due_date)}</td>
              <td><span class="tag tag-overdue">${Math.floor(item.days_overdue)} days</span></td>
              <td>${formatCurrency(item.estimated_fine)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `
  } catch(e) {
    document.getElementById('overdue-table').innerHTML = `<div class="empty-state"><div class="empty-state-text">Error loading overdue data</div></div>`
  }
}
