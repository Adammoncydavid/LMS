import { showToast, formatDate } from '../utils/ui.js'
import store from '../store.js'

export function renderIssue() {
  const content = document.getElementById('page-content')
  content.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">Issue Book</h1><p class="page-subtitle">Scan member ID and book barcode</p></div></div>
    <div class="workflow-container">
      <div class="workflow-step active" id="step-1">
        <div class="workflow-step-number">1</div>
        <div class="workflow-step-title">Scan Member ID</div>
        <div class="workflow-step-desc">Enter or scan the member's library card number</div>
        <input type="text" class="workflow-scan-input" id="member-scan" placeholder="MEMBER-12345" autocomplete="off" autofocus>
        <div id="member-result"></div>
      </div>
      <div class="workflow-step" id="step-2" style="opacity:0.5;pointer-events:none">
        <div class="workflow-step-number">2</div>
        <div class="workflow-step-title">Scan Book Barcode</div>
        <div class="workflow-step-desc">Enter or scan the book's barcode</div>
        <input type="text" class="workflow-scan-input" id="book-scan" placeholder="B-123456" autocomplete="off">
        <div id="book-result"></div>
      </div>
      <div id="issue-actions" style="display:none;text-align:center;margin-top:24px;animation:fadeInUp 0.3s ease">
        <button class="btn btn-primary btn-lg" id="confirm-issue-btn" style="padding:16px 48px;font-size:var(--font-lg)">Confirm Issue</button>
        <button class="btn btn-secondary btn-lg" id="reset-btn" style="margin-left:12px">Cancel</button>
      </div>
      <div id="success-screen" class="workflow-success" style="display:none">
        <div class="workflow-success-icon">✅</div>
        <h2 style="font-size:var(--font-2xl);font-weight:800;color:var(--success);margin-bottom:8px">Book Issued</h2>
        <div id="success-details" style="font-size:var(--font-lg);margin-bottom:24px"></div>
        <button class="btn btn-primary btn-lg" onclick="location.reload()">Issue Another</button>
      </div>
    </div>
  `

  let currentMemberId = null
  let currentBarcode = null
  const memberInput = document.getElementById('member-scan')
  const bookInput = document.getElementById('book-scan')

  memberInput.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      const code = e.target.value.trim()
      if (!code) return
      try {
        const member = await window.api.members.getByMemberId(code)
        if (!member) throw new Error('Member not found')
        if (member.status !== 'active') throw new Error(`Member is ${member.status}`)
        if (member.active_borrows >= member.borrowing_limit) throw new Error(`Borrowing limit reached (${member.borrowing_limit})`)

        currentMemberId = member.id
        document.getElementById('member-result').innerHTML = `
          <div class="workflow-result" style="animation:scaleIn 0.2s ease">
            <div class="workflow-result-row"><span class="workflow-result-label">Name</span><span class="workflow-result-value">${member.name}</span></div>
            <div class="workflow-result-row"><span class="workflow-result-label">Type</span><span class="workflow-result-value">${member.membership_type}</span></div>
            <div class="workflow-result-row"><span class="workflow-result-label">Active Borrows</span><span class="workflow-result-value">${member.active_borrows} / ${member.borrowing_limit}</span></div>
            ${member.outstanding_fines > 0 ? `<div class="workflow-result-row"><span class="workflow-result-label">Fines</span><span class="workflow-result-value" style="color:var(--danger)">$${member.outstanding_fines.toFixed(2)}</span></div>` : ''}
          </div>
        `
        document.getElementById('step-1').classList.remove('active'); document.getElementById('step-1').classList.add('done')
        document.getElementById('step-2').style.cssText = ''
        document.getElementById('step-2').classList.add('active')
        bookInput.focus()
      } catch(err) {
        showToast('error', 'Error', err.message)
        e.target.select()
      }
    }
  })

  bookInput.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      const code = e.target.value.trim()
      if (!code) return
      try {
        const copy = await window.api.books.getCopyByBarcode(code)
        if (!copy) throw new Error('Barcode not found')
        if (copy.status !== 'available') throw new Error(`Book is currently ${copy.status}`)

        currentBarcode = copy.barcode
        document.getElementById('book-result').innerHTML = `
          <div class="workflow-result" style="animation:scaleIn 0.2s ease">
            <div class="workflow-result-row"><span class="workflow-result-label">Title</span><span class="workflow-result-value">${copy.title}</span></div>
            <div class="workflow-result-row"><span class="workflow-result-label">Author</span><span class="workflow-result-value">${copy.author_names || '—'}</span></div>
            <div class="workflow-result-row"><span class="workflow-result-label">Condition</span><span class="workflow-result-value">${copy.condition_note || 'Good'}</span></div>
          </div>
        `
        document.getElementById('step-2').classList.remove('active'); document.getElementById('step-2').classList.add('done')
        document.getElementById('issue-actions').style.display = 'block'
        document.getElementById('confirm-issue-btn').focus()
      } catch(err) {
        showToast('error', 'Error', err.message)
        e.target.select()
      }
    }
  })

  document.getElementById('confirm-issue-btn').addEventListener('click', async () => {
    try {
      const user = store.getUser()
      const result = await window.api.circulation.issue(currentBarcode, currentMemberId, user.id)
      if (result.success) {
        document.getElementById('step-1').style.display = 'none'
        document.getElementById('step-2').style.display = 'none'
        document.getElementById('issue-actions').style.display = 'none'
        document.getElementById('success-details').innerHTML = `Due Date: <strong>${formatDate(result.dueDate)}</strong>`
        document.getElementById('success-screen').style.display = 'block'
      } else { showToast('error', 'Error', result.error) }
    } catch(err) { showToast('error', 'Error', err.message) }
  })

  document.getElementById('reset-btn').addEventListener('click', () => location.reload())
}
