import { formatDate, showToast, showConfirm, showModal } from '../utils/ui.js'
import store from '../store.js'

export async function renderInventory() {
  const content = document.getElementById('page-content')
  content.innerHTML = `
    <div class="page-header">
      <div><h1 class="page-title">Inventory Audit</h1><p class="page-subtitle">Track missing or damaged books</p></div>
      <div class="page-actions"><button class="btn btn-primary" id="new-session-btn">Start New Audit</button></div>
    </div>
    <div class="detail-grid">
      <div class="detail-sidebar">
        <div class="card" style="padding:0">
          <div class="card-header" style="padding:16px 16px 0;margin-bottom:8px"><div class="card-title" style="font-size:var(--font-md)">Audit History</div></div>
          <div id="session-list" style="max-height:600px;overflow-y:auto"></div>
        </div>
      </div>
      <div>
        <div class="card" id="session-detail">
          <div class="empty-state"><div class="empty-state-icon">📦</div><div class="empty-state-text">Select an audit session to view details</div></div>
        </div>
      </div>
    </div>
  `

  await loadSessions()

  document.getElementById('new-session-btn').addEventListener('click', async () => {
    const form = document.createElement('div')
    form.innerHTML = `<div class="form-group"><label class="form-label">Audit Name</label><input type="text" id="audit-name" class="form-input" value="Annual Audit ${new Date().getFullYear()}"></div>`

    if (await showModal({ title: 'Start New Audit', content: form })) {
      const name = form.querySelector('#audit-name').value
      try {
        const result = await window.api.inventory.createSession(name)
        if (result.success) { showToast('success', 'Audit Started'); loadSessions(); loadSessionDetail(result.id) }
      } catch(e) { showToast('error', 'Error', e.message) }
    }
  })
}

async function loadSessions() {
  try {
    const sessions = await window.api.inventory.getSessions()
    const container = document.getElementById('session-list')
    if (sessions.length === 0) { container.innerHTML = '<div style="padding:16px;color:var(--text-tertiary);font-size:var(--font-sm);text-align:center">No audits found</div>'; return }

    container.innerHTML = sessions.map(s => `
      <div class="sidebar-item" style="margin:4px 8px;padding:12px;flex-direction:column;align-items:flex-start" data-id="${s.id}">
        <div style="font-weight:600;margin-bottom:4px">${s.name}</div>
        <div style="font-size:var(--font-xs);display:flex;justify-content:space-between;width:100%">
          <span style="color:var(--text-secondary)">${formatDate(s.started_at)}</span>
          <span style="color:${s.status === 'completed' ? 'var(--success)' : 'var(--warning)'};font-weight:600;text-transform:capitalize">${s.status}</span>
        </div>
      </div>
    `).join('')

    container.querySelectorAll('.sidebar-item').forEach(el => {
      el.addEventListener('click', () => {
        container.querySelectorAll('.sidebar-item').forEach(e => e.classList.remove('active'))
        el.classList.add('active')
        loadSessionDetail(parseInt(el.dataset.id))
      })
    })
  } catch(e) {}
}

async function loadSessionDetail(id) {
  const container = document.getElementById('session-detail')
  container.innerHTML = '<div style="padding:40px;text-align:center"><div class="loading-spinner" style="margin:0 auto"></div></div>'

  try {
    const session = await window.api.inventory.getSession(id)

    container.innerHTML = `
      <div class="card-header">
        <div><div class="card-title">${session.name}</div><div class="card-subtitle">Started ${formatDate(session.started_at)}</div></div>
        ${session.status === 'in_progress' ? `<button class="btn btn-success" id="complete-btn">Complete Audit</button>` : ''}
      </div>

      <div class="stat-grid" style="grid-template-columns:repeat(4, 1fr)">
        <div class="stat-card" style="padding:12px"><div class="stat-info"><div class="stat-label">Expected</div><div class="stat-value" style="font-size:var(--font-xl)">${session.total_expected}</div></div></div>
        <div class="stat-card" style="padding:12px"><div class="stat-info"><div class="stat-label">Scanned</div><div class="stat-value" style="font-size:var(--font-xl)">${session.total_scanned}</div></div></div>
        <div class="stat-card" style="padding:12px"><div class="stat-info"><div class="stat-label">Missing</div><div class="stat-value" style="font-size:var(--font-xl);color:var(--danger)">${session.missing}</div></div></div>
        <div class="stat-card" style="padding:12px"><div class="stat-info"><div class="stat-label">Damaged</div><div class="stat-value" style="font-size:var(--font-xl);color:var(--warning)">${session.damaged}</div></div></div>
      </div>

      ${session.status === 'in_progress' ? `
      <div style="background:var(--bg-tertiary);padding:16px;border-radius:var(--radius-md);margin-bottom:24px;display:flex;gap:12px">
        <input type="text" id="audit-scan-input" class="form-input" placeholder="Scan Barcode..." autofocus style="flex:1;font-size:var(--font-lg)">
        <select id="audit-scan-status" class="form-select" style="width:150px">
          <option value="found">Good Condition</option>
          <option value="damaged">Damaged</option>
        </select>
        <button class="btn btn-primary" id="audit-scan-btn">Record Scan</button>
      </div>
      ` : ''}

      <div class="tabs">
        <div class="tab active" data-tab="scanned">Scanned Items (${session.items?.length || 0})</div>
        ${session.status === 'completed' ? `<div class="tab" data-tab="discrepancy" style="color:var(--danger)">Discrepancies (${session.missing + session.damaged})</div>` : ''}
      </div>
      <div id="audit-tab-content">
        ${renderScanned(session.items)}
      </div>
    `

    if (session.status === 'in_progress') {
      const doScan = async () => {
        const input = document.getElementById('audit-scan-input')
        const barcode = input.value.trim()
        const status = document.getElementById('audit-scan-status').value
        if (!barcode) return
        try {
          const result = await window.api.inventory.scan(id, barcode, status)
          if (result.success) { showToast('success', 'Recorded', result.bookTitle); input.value = ''; loadSessionDetail(id) }
          else showToast('error', 'Error', result.error)
        } catch(e) { showToast('error', 'Error', e.message) }
      }
      document.getElementById('audit-scan-input').addEventListener('keydown', (e) => { if(e.key === 'Enter') doScan() })
      document.getElementById('audit-scan-btn').addEventListener('click', doScan)

      document.getElementById('complete-btn').addEventListener('click', async () => {
        if (await showConfirm('Complete Audit', 'Are you sure? This will mark all unscanned items as missing.', { confirmText: 'Complete', danger: true })) {
          await window.api.inventory.complete(id)
          showToast('success', 'Audit Completed')
          loadSessions()
          loadSessionDetail(id)
        }
      })
    }

    document.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', async () => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'))
        tab.classList.add('active')
        const tc = document.getElementById('audit-tab-content')
        if (tab.dataset.tab === 'scanned') tc.innerHTML = renderScanned(session.items)
        if (tab.dataset.tab === 'discrepancy') {
          tc.innerHTML = '<div class="loading-spinner"></div>'
          const disc = await window.api.inventory.getDiscrepancy(id)
          tc.innerHTML = renderDiscrepancy(disc)
        }
      })
    })

  } catch(e) {}
}

function renderScanned(items) {
  if (!items || items.length === 0) return '<div class="empty-state"><div class="empty-state-text">No items scanned yet</div></div>'
  return `
    <table class="data-table"><thead><tr><th>Time</th><th>Barcode</th><th>Book Title</th><th>Status</th></tr></thead><tbody>
    ${items.map(i => `<tr><td>${formatDate(i.scanned_at)}</td><td style="font-family:monospace;font-size:var(--font-xs)">${i.barcode}</td><td>${i.book_title}</td><td><span class="tag ${i.scan_status === 'damaged' ? 'tag-damaged' : 'tag-available'}">${i.scan_status}</span></td></tr>`).join('')}
    </tbody></table>
  `
}

function renderDiscrepancy(items) {
  if (!items || items.length === 0) return '<div class="empty-state"><div class="empty-state-text">No discrepancies found!</div></div>'
  return `
    <div style="margin-bottom:16px;text-align:right"><button class="btn btn-secondary btn-sm" onclick="window.print()">🖨️ Print Report</button></div>
    <table class="data-table"><thead><tr><th>Barcode</th><th>Book Title</th><th>Author</th><th>Shelf</th><th>Expected Status</th><th>Audit Status</th></tr></thead><tbody>
    ${items.map(i => `<tr>
      <td style="font-family:monospace;font-size:var(--font-xs)">${i.barcode}</td>
      <td style="font-weight:600">${i.book_title}</td>
      <td>${i.author_names || '—'}</td>
      <td>${i.shelf_label || '—'}</td>
      <td>${i.current_status}</td>
      <td><span class="tag ${i.scan_status === 'missing' ? 'tag-lost' : 'tag-damaged'}">${i.scan_status}</span></td>
    </tr>`).join('')}
    </tbody></table>
  `
}
