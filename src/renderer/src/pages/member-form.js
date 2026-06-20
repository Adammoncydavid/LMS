import { showToast } from '../utils/ui.js'
import router from '../router.js'

export async function renderMemberForm(editId) {
  const content = document.getElementById('page-content')
  const isEdit = !!editId
  let member = null
  if (isEdit) { member = await window.api.members.getById(parseInt(editId)) }
  const types = await window.api.members.getMembershipTypes()

  content.innerHTML = `
    <div class="page-header">
      <div style="display:flex;align-items:center;gap:12px">
        <button class="btn btn-ghost btn-icon" onclick="history.back()">←</button>
        <div><h1 class="page-title">${isEdit ? 'Edit Member' : 'Add New Member'}</h1></div>
      </div>
    </div>
    <div class="card" style="max-width:700px">
      <form id="member-form">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Name <span class="form-required">*</span></label>
            <input type="text" class="form-input" id="m-name" value="${member?.name || ''}" required placeholder="Full name">
          </div>
          <div class="form-group">
            <label class="form-label">Member ID ${isEdit ? '' : '(auto-generated if empty)'}</label>
            <input type="text" class="form-input" id="m-member-id" value="${member?.member_id || ''}" placeholder="Auto-generated" ${isEdit ? 'readonly' : ''}>
          </div>
        </div>
        <div class="form-row-3">
          <div class="form-group">
            <label class="form-label">Phone</label>
            <input type="text" class="form-input" id="m-phone" value="${member?.phone || ''}" placeholder="Phone number">
          </div>
          <div class="form-group">
            <label class="form-label">Email</label>
            <input type="email" class="form-input" id="m-email" value="${member?.email || ''}" placeholder="email@example.com">
          </div>
          <div class="form-group">
            <label class="form-label">Membership Type</label>
            <select class="form-select" id="m-type">
              ${types.map(t => `<option value="${t.name}" ${member?.membership_type === t.name ? 'selected' : ''}>${t.name} (${t.borrowing_limit} books, ${t.loan_days} days)</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Address</label>
          <textarea class="form-textarea" id="m-address" placeholder="Full address" style="min-height:60px">${member?.address || ''}</textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Join Date</label>
            <input type="date" class="form-input" id="m-join" value="${member?.join_date || new Date().toISOString().split('T')[0]}">
          </div>
          <div class="form-group">
            <label class="form-label">Expiry Date</label>
            <input type="date" class="form-input" id="m-expiry" value="${member?.expiry_date || ''}">
          </div>
        </div>
        ${isEdit ? `
        <div class="form-group">
          <label class="form-label">Status</label>
          <select class="form-select" id="m-status">
            <option value="active" ${member?.status === 'active' ? 'selected' : ''}>Active</option>
            <option value="suspended" ${member?.status === 'suspended' ? 'selected' : ''}>Suspended</option>
            <option value="blocked" ${member?.status === 'blocked' ? 'selected' : ''}>Blocked</option>
          </select>
        </div>` : ''}
        <div style="display:flex;gap:12px;margin-top:24px">
          <button type="submit" class="btn btn-primary btn-lg">${isEdit ? 'Save Changes' : 'Add Member'}</button>
          <button type="button" class="btn btn-secondary btn-lg" onclick="history.back()">Cancel</button>
        </div>
      </form>
    </div>
  `

  document.getElementById('member-form').addEventListener('submit', async (e) => {
    e.preventDefault()
    const data = {
      name: document.getElementById('m-name').value.trim(),
      memberId: document.getElementById('m-member-id').value.trim() || undefined,
      phone: document.getElementById('m-phone').value.trim(),
      email: document.getElementById('m-email').value.trim(),
      membershipType: document.getElementById('m-type').value,
      address: document.getElementById('m-address').value.trim(),
      joinDate: document.getElementById('m-join').value,
      expiryDate: document.getElementById('m-expiry').value || null,
      status: document.getElementById('m-status')?.value
    }
    if (!data.name) { showToast('error', 'Error', 'Name is required'); return }
    try {
      const result = isEdit ? await window.api.members.update(parseInt(editId), data) : await window.api.members.create(data)
      if (result.success) {
        showToast('success', isEdit ? 'Member Updated' : 'Member Added', data.name)
        router.navigate(isEdit ? `/members/${editId}` : `/members/${result.id}`)
      } else showToast('error', 'Error', result.error)
    } catch (err) { showToast('error', 'Error', err.message) }
  })
}
