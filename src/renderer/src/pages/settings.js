import { showToast } from '../utils/ui.js'
import store from '../store.js'

export async function renderSettings() {
  const content = document.getElementById('page-content')
  content.innerHTML = '<div style="padding:40px;text-align:center"><div class="loading-spinner" style="margin:0 auto"></div></div>'

  try {
    const settings = await window.api.settings.getAll()

    content.innerHTML = `
      <div class="page-header"><div><h1 class="page-title">Settings</h1><p class="page-subtitle">Configure library rules and system behavior</p></div></div>
      <div class="detail-grid">
        <div class="detail-sidebar">
          <div class="card" style="padding:0">
            <div class="sidebar-item active" style="margin:8px" data-section="general" onclick="selectSettingSection('general')">General Settings</div>
            <div class="sidebar-item" style="margin:8px" data-section="circulation" onclick="selectSettingSection('circulation')">Circulation Rules</div>
            <div class="sidebar-item" style="margin:8px" data-section="fines" onclick="selectSettingSection('fines')">Fine Configuration</div>
            <div class="sidebar-item" style="margin:8px" data-section="ui" onclick="selectSettingSection('ui')">Interface & Display</div>
            <div class="sidebar-item" style="margin:8px" data-section="danger" onclick="selectSettingSection('danger')" style="color:var(--danger)">Danger Zone</div>
          </div>
        </div>
        <div>
          <form id="settings-form">
            <div id="section-general" class="settings-section card mb-24">
              <div class="card-header"><div class="card-title">General Settings</div></div>
              <div class="form-row">
                <div class="form-group"><label class="form-label">Library Name</label><input type="text" class="form-input" id="s-library-name" value="${settings['library.name'] || 'My Library'}"></div>
                <div class="form-group"><label class="form-label">Contact Email</label><input type="email" class="form-input" id="s-library-email" value="${settings['library.email'] || ''}"></div>
              </div>
              <div class="form-group"><label class="form-label">Library Address</label><textarea class="form-textarea" id="s-library-address" style="min-height:60px">${settings['library.address'] || ''}</textarea></div>
            </div>

            <div id="section-circulation" class="settings-section card mb-24" style="display:none">
              <div class="card-header"><div class="card-title">Circulation Rules</div></div>
              <div class="form-row">
                <div class="form-group"><label class="form-label">Max Renewals per Book</label><input type="number" class="form-input" id="s-circ-max-renew" value="${settings['circulation.max_renewals'] || '2'}"></div>
                <div class="form-group"><label class="form-label">Reservation Expiry (Days)</label><input type="number" class="form-input" id="s-circ-res-exp" value="${settings['circulation.reservation_expiry_days'] || '3'}"></div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Allow Returns Across Branches</label>
                  <select class="form-select" id="s-circ-cross-branch"><option value="true" ${settings['circulation.cross_branch_returns'] === 'true' ? 'selected' : ''}>Yes</option><option value="false" ${settings['circulation.cross_branch_returns'] === 'false' ? 'selected' : ''}>No</option></select>
                </div>
              </div>
            </div>

            <div id="section-fines" class="settings-section card mb-24" style="display:none">
              <div class="card-header">
                <div class="card-title">Fine Configuration</div>
                <div class="card-subtitle">Manage automated fine calculation rules</div>
              </div>
              <div id="fine-rules-container"></div>
            </div>

            <div id="section-ui" class="settings-section card mb-24" style="display:none">
              <div class="card-header"><div class="card-title">Interface & Display</div></div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Default Theme</label>
                  <select class="form-select" id="s-ui-theme">
                    <option value="system" ${settings['ui.theme'] === 'system' ? 'selected' : ''}>System Default</option>
                    <option value="light" ${settings['ui.theme'] === 'light' ? 'selected' : ''}>Light Mode</option>
                    <option value="dark" ${settings['ui.theme'] === 'dark' ? 'selected' : ''}>Dark Mode</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Currency Symbol</label>
                  <input type="text" class="form-input" id="s-ui-currency" value="${settings['ui.currency_symbol'] || '$'}">
                </div>
              </div>
            </div>

            <div id="section-danger" class="settings-section card mb-24" style="display:none;border-color:var(--danger)">
              <div class="card-header"><div class="card-title" style="color:var(--danger)">Danger Zone</div></div>
              <div style="display:flex;align-items:center;justify-content:space-between;padding:16px;border:1px solid var(--border);border-radius:var(--radius-md);margin-bottom:12px">
                <div><div style="font-weight:600">Rebuild Search Index</div><div style="font-size:var(--font-xs);color:var(--text-secondary)">Rebuild FTS5 virtual tables if search is behaving unexpectedly.</div></div>
                <button type="button" class="btn btn-secondary" id="rebuild-fts-btn">Rebuild Index</button>
              </div>
            </div>

            <div style="position:sticky;bottom:0;background:var(--bg-primary);padding:16px 0;border-top:1px solid var(--border);display:flex;justify-content:flex-end;z-index:10">
              <button type="submit" class="btn btn-primary btn-lg">Save Settings</button>
            </div>
          </form>
        </div>
      </div>
    `

    window.selectSettingSection = (section) => {
      document.querySelectorAll('[data-section]').forEach(el => el.classList.remove('active'))
      document.querySelector(`[data-section="${section}"]`).classList.add('active')
      document.querySelectorAll('.settings-section').forEach(el => el.style.display = 'none')
      document.getElementById(`section-${section}`).style.display = 'block'
      if (section === 'fines') loadFineRules()
    }

    document.getElementById('settings-form').addEventListener('submit', async (e) => {
      e.preventDefault()
      const data = {
        'library.name': document.getElementById('s-library-name').value,
        'library.email': document.getElementById('s-library-email').value,
        'library.address': document.getElementById('s-library-address').value,
        'circulation.max_renewals': document.getElementById('s-circ-max-renew').value,
        'circulation.reservation_expiry_days': document.getElementById('s-circ-res-exp').value,
        'circulation.cross_branch_returns': document.getElementById('s-circ-cross-branch').value,
        'ui.theme': document.getElementById('s-ui-theme').value,
        'ui.currency_symbol': document.getElementById('s-ui-currency').value
      }

      if (data['ui.theme'] !== 'system') store.set('theme', data['ui.theme'])

      try {
        await window.api.settings.setMultiple(data)
        showToast('success', 'Settings Saved')
      } catch(err) { showToast('error', 'Error', err.message) }
    })

    document.getElementById('rebuild-fts-btn').addEventListener('click', async () => {
      try {
        await window.api.books.rebuildFts()
        await window.api.members.rebuildFts()
        showToast('success', 'Search Index Rebuilt')
      } catch(err) { showToast('error', 'Error', err.message) }
    })

  } catch(e) {
    content.innerHTML = `<div class="empty-state">Error loading settings</div>`
  }
}

async function loadFineRules() {
  const container = document.getElementById('fine-rules-container')
  container.innerHTML = '<div class="loading-spinner"></div>'
  try {
    const rules = await window.api.fines.getRules()
    container.innerHTML = `
      <table class="data-table"><thead><tr><th>Name</th><th>Type</th><th>Member Type</th><th>Rate</th><th>Grace</th><th>Active</th></tr></thead><tbody>
      ${rules.map(r => `<tr>
        <td><div style="font-weight:600">${r.name}</div></td>
        <td>${r.fine_type}</td>
        <td>${r.membership_type || 'All'}</td>
        <td>${r.calculation === 'daily' ? '$' + r.amount + '/day' : 'Fixed $' + r.amount}</td>
        <td>${r.grace_days} days</td>
        <td><span class="tag ${r.is_active ? 'tag-available' : 'tag-lost'}">${r.is_active ? 'Yes' : 'No'}</span></td>
      </tr>`).join('')}
      </tbody></table>
      <div style="font-size:var(--font-xs);color:var(--text-tertiary);margin-top:12px">Use the database directly to modify fine rules in this version.</div>
    `
  } catch(e) {}
}
