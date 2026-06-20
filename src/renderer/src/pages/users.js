import { formatDate, showToast } from '../utils/ui.js'

export async function renderUsers() {
  const content = document.getElementById('page-content')
  content.innerHTML = `
    <div class="page-header">
      <div><h1 class="page-title">User Management</h1><p class="page-subtitle">Manage librarian accounts and permissions</p></div>
      <div class="page-actions"><button class="btn btn-primary" onclick="alert('User creation modal to be implemented')">+ Add User</button></div>
    </div>
    <div class="data-table-wrapper">
      <div id="users-table-body"><div style="padding:40px;text-align:center"><div class="loading-spinner" style="margin:0 auto"></div></div></div>
    </div>
  `

  try {
    const users = await window.api.auth.getUsers()
    const tbody = document.getElementById('users-table-body')

    tbody.innerHTML = `
      <table class="data-table"><thead><tr><th>Username</th><th>Display Name</th><th>Role</th><th>Status</th><th>Last Login</th><th>Actions</th></tr></thead><tbody>
      ${users.map(u => `<tr>
        <td style="font-weight:600">${u.username}</td>
        <td>${u.display_name}</td>
        <td><span class="tag" style="background:var(--bg-tertiary)">${u.role_name}</span></td>
        <td><span class="tag ${u.is_active ? 'tag-available' : 'tag-lost'}">${u.is_active ? 'Active' : 'Disabled'}</span></td>
        <td>${formatDate(u.last_login)}</td>
        <td><button class="btn btn-sm btn-ghost">Edit</button></td>
      </tr>`).join('')}
      </tbody></table>
    `
  } catch(e) {
    document.getElementById('users-table-body').innerHTML = `<div class="empty-state">Error loading users</div>`
  }
}
