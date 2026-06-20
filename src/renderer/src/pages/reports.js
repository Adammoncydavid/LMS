import { formatCurrency, formatDate } from '../utils/ui.js'

export async function renderReports() {
  const content = document.getElementById('page-content')
  content.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">Reports & Analytics</h1><p class="page-subtitle">View and export library data</p></div></div>
    <div class="detail-grid">
      <div class="detail-sidebar">
        <div class="card" style="padding:0">
          <div class="sidebar-item active" style="margin:8px" data-report="mostBorrowed" onclick="selectReport('mostBorrowed')">Most Borrowed Books</div>
          <div class="sidebar-item" style="margin:8px" data-report="leastBorrowed" onclick="selectReport('leastBorrowed')">Least Borrowed Books</div>
          <div class="sidebar-item" style="margin:8px" data-report="activeMembers" onclick="selectReport('activeMembers')">Most Active Members</div>
          <div class="sidebar-item" style="margin:8px" data-report="inventory" onclick="selectReport('inventory')">Inventory Summary</div>
          <div class="sidebar-item" style="margin:8px" data-report="circulation" onclick="selectReport('circulation')">Circulation Report</div>
          <div class="sidebar-item" style="margin:8px" data-report="fines" onclick="selectReport('fines')">Fine Collection</div>
        </div>
      </div>
      <div>
        <div class="card">
          <div class="card-header"><div class="card-title" id="report-title">Most Borrowed Books</div><button class="btn btn-secondary btn-sm" onclick="window.print()">🖨️ Print</button></div>
          <div id="report-content"><div style="padding:40px;text-align:center"><div class="loading-spinner" style="margin:0 auto"></div></div></div>
        </div>
      </div>
    </div>
  `

  // Attach selectReport to window for onclick
  window.selectReport = async (report) => {
    document.querySelectorAll('[data-report]').forEach(el => el.classList.remove('active'))
    document.querySelector(`[data-report="${report}"]`).classList.add('active')

    const titles = {
      mostBorrowed: 'Most Borrowed Books',
      leastBorrowed: 'Least Borrowed Books',
      activeMembers: 'Most Active Members',
      inventory: 'Inventory Summary',
      circulation: 'Circulation Report (Last 30 Days)',
      fines: 'Fine Collection (Last 30 Days)'
    }
    document.getElementById('report-title').textContent = titles[report]

    const container = document.getElementById('report-content')
    container.innerHTML = '<div style="padding:40px;text-align:center"><div class="loading-spinner" style="margin:0 auto"></div></div>'

    try {
      if (report === 'mostBorrowed') {
        const data = await window.api.reports.mostBorrowed(50)
        container.innerHTML = `
          <table class="data-table"><thead><tr><th>Rank</th><th>Title</th><th>Author</th><th>ISBN</th><th>Total Borrows</th></tr></thead><tbody>
          ${data.map((d, i) => `<tr><td>#${i+1}</td><td style="font-weight:600">${d.title}</td><td>${d.author_names || '—'}</td><td style="font-family:monospace;font-size:var(--font-xs)">${d.isbn || '—'}</td><td>${d.borrow_count}</td></tr>`).join('')}
          </tbody></table>
        `
      } else if (report === 'leastBorrowed') {
        const data = await window.api.reports.leastBorrowed(50)
        container.innerHTML = `
          <table class="data-table"><thead><tr><th>Rank</th><th>Title</th><th>Author</th><th>Total Borrows</th></tr></thead><tbody>
          ${data.map((d, i) => `<tr><td>#${i+1}</td><td style="font-weight:600">${d.title}</td><td>${d.author_names || '—'}</td><td>${d.borrow_count}</td></tr>`).join('')}
          </tbody></table>
        `
      } else if (report === 'activeMembers') {
        const data = await window.api.reports.activeMembers(50)
        container.innerHTML = `
          <table class="data-table"><thead><tr><th>Rank</th><th>Member</th><th>ID</th><th>Type</th><th>Recent Borrows</th></tr></thead><tbody>
          ${data.map((d, i) => `<tr><td>#${i+1}</td><td style="font-weight:600">${d.name}</td><td style="font-family:monospace;font-size:var(--font-xs)">${d.member_id}</td><td>${d.membership_type}</td><td>${d.borrow_count}</td></tr>`).join('')}
          </tbody></table>
        `
      } else if (report === 'inventory') {
        const data = await window.api.reports.inventory()
        container.innerHTML = `
          <h3 style="margin-bottom:12px">By Category</h3>
          <table class="data-table mb-24"><thead><tr><th>Category</th><th>Total Copies</th><th>Available</th><th>Issued</th></tr></thead><tbody>
          ${data.byCategory.map(d => `<tr><td>${d.name}</td><td>${d.total_copies}</td><td>${d.available}</td><td>${d.issued}</td></tr>`).join('')}
          </tbody></table>
          <h3 style="margin-bottom:12px">By Status</h3>
          <table class="data-table"><thead><tr><th>Status</th><th>Count</th></tr></thead><tbody>
          ${data.byStatus.map(d => `<tr><td style="text-transform:capitalize">${d.status}</td><td>${d.count}</td></tr>`).join('')}
          </tbody></table>
        `
      } else if (report === 'circulation') {
        const toDate = new Date().toISOString().split('T')[0]
        const fromDate = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0]
        const data = await window.api.reports.circulation(fromDate, toDate)
        container.innerHTML = `
          <div class="stat-grid">
            <div class="stat-card"><div class="stat-icon blue">🔄</div><div class="stat-info"><div class="stat-label">Total Transactions</div><div class="stat-value">${data.summary.total_transactions}</div></div></div>
            <div class="stat-card"><div class="stat-icon green">📥</div><div class="stat-info"><div class="stat-label">Returned</div><div class="stat-value">${data.summary.returned}</div></div></div>
            <div class="stat-card"><div class="stat-icon red">⏰</div><div class="stat-info"><div class="stat-label">Overdue Items</div><div class="stat-value">${data.summary.overdue}</div></div></div>
          </div>
          <h3 style="margin-top:24px;margin-bottom:12px">Recent Transactions</h3>
          <table class="data-table"><thead><tr><th>Date</th><th>Type</th><th>Book</th><th>Member</th></tr></thead><tbody>
          ${data.details.slice(0, 50).map(d => `<tr><td>${formatDate(d.issue_date)}</td><td style="text-transform:capitalize">${d.status}</td><td><div class="truncate" style="max-width:200px" title="${d.book_title}">${d.book_title}</div></td><td>${d.member_name}</td></tr>`).join('')}
          </tbody></table>
        `
      } else if (report === 'fines') {
        const toDate = new Date().toISOString().split('T')[0]
        const fromDate = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0]
        const data = await window.api.reports.fineCollection(fromDate, toDate)
        container.innerHTML = `
          <div class="stat-grid">
            <div class="stat-card"><div class="stat-icon red">💰</div><div class="stat-info"><div class="stat-label">Total Fined</div><div class="stat-value">${formatCurrency(data.total_fined)}</div></div></div>
            <div class="stat-card"><div class="stat-icon green">💵</div><div class="stat-info"><div class="stat-label">Total Collected</div><div class="stat-value">${formatCurrency(data.total_collected)}</div></div></div>
            <div class="stat-card"><div class="stat-icon orange">⏳</div><div class="stat-info"><div class="stat-label">Outstanding</div><div class="stat-value">${formatCurrency(data.outstanding)}</div></div></div>
          </div>
          <table class="data-table mt-24"><thead><tr><th>Type</th><th>Count</th></tr></thead><tbody>
          <tr><td>Late Returns</td><td>${data.late_fines}</td></tr>
          <tr><td>Lost Books</td><td>${data.lost_fines}</td></tr>
          <tr><td>Damaged Books</td><td>${data.damage_fines}</td></tr>
          </tbody></table>
        `
      }
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-text">Error loading report: ${err.message}</div></div>`
    }
  }

  // Load initial report
  window.selectReport('mostBorrowed')
}
