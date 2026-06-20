import { showToast, formatDate, formatCurrency } from '../utils/ui.js'
import store from '../store.js'

export function renderReturn() {
  const content = document.getElementById('page-content')
  content.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">Return Book</h1><p class="page-subtitle">Scan book barcode to return</p></div></div>
    <div class="workflow-container">
      <div class="workflow-step active" id="step-1">
        <div class="workflow-step-number">1</div>
        <div class="workflow-step-title">Scan Book Barcode</div>
        <div class="workflow-step-desc">Enter or scan the book's barcode to process return</div>
        <input type="text" class="workflow-scan-input" id="return-scan" placeholder="B-123456" autocomplete="off" autofocus>
      </div>
      <div id="return-result" style="display:none;animation:fadeInUp 0.3s ease"></div>
      <div id="return-actions" style="display:none;text-align:center;margin-top:24px;animation:fadeInUp 0.3s ease">
        <button class="btn btn-primary btn-lg" id="confirm-return-btn" style="padding:16px 48px;font-size:var(--font-lg)">Confirm Return</button>
        <button class="btn btn-secondary btn-lg" id="reset-btn" style="margin-left:12px">Cancel</button>
      </div>
      <div id="success-screen" class="workflow-success" style="display:none">
        <div class="workflow-success-icon">✅</div>
        <h2 style="font-size:var(--font-2xl);font-weight:800;color:var(--success);margin-bottom:8px">Book Returned</h2>
        <div id="success-details" style="font-size:var(--font-lg);margin-bottom:24px"></div>
        <button class="btn btn-primary btn-lg" onclick="location.reload()">Return Another</button>
      </div>
    </div>
  `

  let currentBarcode = null
  const scanInput = document.getElementById('return-scan')

  scanInput.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      const code = e.target.value.trim()
      if (!code) return
      try {
        const copy = await window.api.books.getCopyByBarcode(code)
        if (!copy) throw new Error('Barcode not found')
        if (copy.status !== 'issued') throw new Error(`Book is not issued (currently ${copy.status})`)

        currentBarcode = copy.barcode
        document.getElementById('step-1').classList.remove('active'); document.getElementById('step-1').classList.add('done')

        // Fetch transaction details manually to show before return
        const dbInfo = await window.api.books.getAll({ search: code })
        // (Simplified for UI - in a real app, we'd add an endpoint to get active transaction by barcode)
        // Here we just proceed to return directly
        document.getElementById('return-result').style.display = 'block'
        document.getElementById('return-result').innerHTML = `
          <div class="card" style="margin-bottom:20px;border-color:var(--accent)">
            <h3 style="font-size:var(--font-lg);font-weight:700;margin-bottom:16px">${copy.title}</h3>
            <div class="workflow-result-row"><span class="workflow-result-label">Barcode</span><span class="workflow-result-value" style="font-family:monospace">${copy.barcode}</span></div>
          </div>
        `
        document.getElementById('return-actions').style.display = 'block'
        document.getElementById('confirm-return-btn').focus()
      } catch(err) {
        showToast('error', 'Error', err.message)
        e.target.select()
      }
    }
  })

  document.getElementById('confirm-return-btn').addEventListener('click', async () => {
    try {
      const user = store.getUser()
      const result = await window.api.circulation.return(currentBarcode, user.id)
      if (result.success) {
        document.getElementById('step-1').style.display = 'none'
        document.getElementById('return-result').style.display = 'none'
        document.getElementById('return-actions').style.display = 'none'

        let fineHtml = ''
        if (result.fineAmount > 0) {
          fineHtml = `<div style="background:var(--danger-light);color:var(--danger);padding:12px;border-radius:var(--radius-md);margin-top:16px;font-weight:600">Late Fine Generated: ${formatCurrency(result.fineAmount)}</div>`
        }

        document.getElementById('success-details').innerHTML = `
          <div style="color:var(--text-secondary);font-size:var(--font-sm)">Returned successfully</div>
          ${fineHtml}
        `
        document.getElementById('success-screen').style.display = 'block'
      } else { showToast('error', 'Error', result.error) }
    } catch(err) { showToast('error', 'Error', err.message) }
  })

  document.getElementById('reset-btn').addEventListener('click', () => location.reload())
}
