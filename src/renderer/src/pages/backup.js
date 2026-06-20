import { showToast, formatFileSize, formatDateTime, showConfirm } from '../utils/ui.js'

export async function renderBackup() {
  const content = document.getElementById('page-content')
  content.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">Backup & Restore</h1><p class="page-subtitle">Protect your library database</p></div></div>
    <div class="detail-grid">
      <div class="detail-sidebar">
        <div class="card mb-24" id="db-info"></div>
        <div class="card">
          <h3 style="font-weight:700;margin-bottom:12px">Create Backup</h3>
          <p style="font-size:var(--font-sm);color:var(--text-secondary);margin-bottom:16px">Create a snapshot of the current database.</p>
          <button class="btn btn-primary w-full" id="create-backup-btn">Create Backup Now</button>
        </div>
      </div>
      <div>
        <div class="card">
          <div class="card-header"><div class="card-title">Available Backups</div></div>
          <div id="backup-list"><div style="padding:40px;text-align:center"><div class="loading-spinner" style="margin:0 auto"></div></div></div>
        </div>
      </div>
    </div>
  `

  await loadDbInfo()
  await loadBackups()

  document.getElementById('create-backup-btn').addEventListener('click', async () => {
    const btn = document.getElementById('create-backup-btn')
    btn.disabled = true; btn.textContent = 'Creating...'
    try {
      const res = await window.api.backup.create()
      if (res.success) { showToast('success', 'Backup Created', res.filename); loadBackups() }
      else showToast('error', 'Error', res.error)
    } catch(e) { showToast('error', 'Error', e.message) }
    btn.disabled = false; btn.textContent = 'Create Backup Now'
  })
}

async function loadDbInfo() {
  try {
    const info = await window.api.backup.dbInfo()
    document.getElementById('db-info').innerHTML = `
      <h3 style="font-weight:700;margin-bottom:12px">Database Info</h3>
      <div class="detail-field"><div class="detail-field-label">Size</div><div class="detail-field-value">${formatFileSize(info.size)}</div></div>
      <div class="detail-field"><div class="detail-field-label">WAL Mode</div><div class="detail-field-value">${info.walMode}</div></div>
      <div class="detail-field"><div class="detail-field-label">Total Books</div><div class="detail-field-value">${info.recordCounts['books'] || 0}</div></div>
      <div class="detail-field"><div class="detail-field-label">Total Members</div><div class="detail-field-value">${info.recordCounts['members'] || 0}</div></div>
      <div class="detail-field"><div class="detail-field-label">Total Transactions</div><div class="detail-field-value">${info.recordCounts['transactions'] || 0}</div></div>
    `
  } catch(e) {}
}

async function loadBackups() {
  try {
    const backups = await window.api.backup.list()
    const container = document.getElementById('backup-list')

    if (backups.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">💾</div><div class="empty-state-text">No backups found</div></div>'
      return
    }

    container.innerHTML = `
      <table class="data-table"><thead><tr><th>File Name</th><th>Date</th><th>Size</th><th>Actions</th></tr></thead><tbody>
      ${backups.map(b => `<tr>
        <td style="font-family:monospace;font-size:var(--font-xs)">${b.filename}</td>
        <td>${formatDateTime(b.created)}</td>
        <td>${formatFileSize(b.size)}</td>
        <td>
          <button class="btn btn-sm btn-secondary restore-btn" data-path="${b.path.replace(/\\/g, '\\\\')}">Restore</button>
          <button class="btn btn-sm btn-ghost delete-btn" data-path="${b.path.replace(/\\/g, '\\\\')}">Delete</button>
        </td>
      </tr>`).join('')}
      </tbody></table>
    `

    container.querySelectorAll('.restore-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (await showConfirm('Restore Backup', 'Are you sure? This will OVERWRITE your current database. The app will restart.', { danger: true })) {
          try {
            const res = await window.api.backup.restore(btn.dataset.path)
            if (res.success) { showToast('success', 'Restoring...'); setTimeout(() => location.reload(), 1500) }
            else showToast('error', 'Restore Failed', res.error)
          } catch(e) { showToast('error', 'Error', e.message) }
        }
      })
    })

    container.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (await showConfirm('Delete Backup', 'Permanently delete this backup file?', { danger: true })) {
          await window.api.backup.delete(btn.dataset.path)
          loadBackups()
        }
      })
    })
  } catch(e) {}
}
