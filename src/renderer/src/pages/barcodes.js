import { showToast } from '../utils/ui.js'

export async function renderBarcodes() {
  const content = document.getElementById('page-content')
  content.innerHTML = `
    <div class="page-header"><div><h1 class="page-title">Barcode Generation</h1><p class="page-subtitle">Generate print-ready barcode labels for books and members</p></div></div>
    <div class="detail-grid">
      <div class="detail-sidebar">
        <div class="card">
          <div class="form-group">
            <label class="form-label">Type</label>
            <select class="form-select" id="barcode-type">
              <option value="books">Books</option>
              <option value="members">Members</option>
            </select>
          </div>
          <div class="form-group" id="date-group">
            <label class="form-label">Added Since</label>
            <input type="date" class="form-input" id="barcode-date" value="${new Date(Date.now() - 7*86400000).toISOString().split('T')[0]}">
          </div>
          <div class="form-group" id="category-group">
            <label class="form-label">Category (Optional)</label>
            <select class="form-select" id="barcode-category"><option value="">All Categories</option></select>
          </div>
          <button class="btn btn-primary w-full mt-16" id="generate-btn">Generate Preview</button>
        </div>
        <div class="card mt-24">
          <div class="form-group">
            <label class="form-label">Label Size</label>
            <select class="form-select" id="label-size">
              <option value="a4-3x10">A4 (3x10 grid, 2.6" x 1")</option>
              <option value="thermal-2x1">Thermal (2" x 1")</option>
            </select>
          </div>
          <button class="btn btn-secondary w-full" onclick="window.print()">🖨️ Print Labels</button>
        </div>
      </div>
      <div>
        <div class="card" style="min-height:500px;background:#fff">
          <div id="barcode-preview" style="display:flex;flex-wrap:wrap;gap:12px;color:#000">
            <div class="empty-state" style="width:100%"><div class="empty-state-icon" style="color:#ccc">🏷️</div><div class="empty-state-text" style="color:#666">Click generate to preview labels</div></div>
          </div>
        </div>
      </div>
    </div>
  `

  try {
    const categories = await window.api.books.getCategories()
    const catSelect = document.getElementById('barcode-category')
    categories.forEach(c => {
      const opt = document.createElement('option')
      opt.value = c.id
      opt.textContent = c.name
      catSelect.appendChild(opt)
    })
  } catch(e) {}

  document.getElementById('barcode-type').addEventListener('change', (e) => {
    document.getElementById('category-group').style.display = e.target.value === 'books' ? 'block' : 'none'
  })

  // Basic JS barcode generator (Code128 implementation would go here or we'd use a library)
  // For this offline implementation without external dependencies, we use a web font or simple SVG rendering
  // A true robust implementation would bundle a library like JsBarcode.
  // We'll simulate it using a simple div structure for visual preview.
  document.getElementById('generate-btn').addEventListener('click', async () => {
    const type = document.getElementById('barcode-type').value
    const preview = document.getElementById('barcode-preview')
    preview.innerHTML = '<div style="width:100%;text-align:center;padding:40px"><div class="loading-spinner" style="margin:0 auto"></div></div>'

    try {
      let items = []
      if (type === 'books') {
        const catId = document.getElementById('barcode-category').value
        // Get recent books (simulated by fetching all and slicing for demo)
        const result = await window.api.books.getAll({ limit: 60, category: catId ? parseInt(catId) : undefined })
        // Flatten copies
        for (const b of result.books) {
          const bookDetails = await window.api.books.getById(b.id)
          if (bookDetails.copies) {
            bookDetails.copies.forEach(c => items.push({ title: b.title, code: c.barcode, sub: b.author_names }))
          }
        }
      } else {
        const result = await window.api.members.getAll({ limit: 60 })
        items = result.members.map(m => ({ title: m.name, code: m.member_id, sub: m.membership_type }))
      }

      if (items.length === 0) {
        preview.innerHTML = '<div class="empty-state" style="width:100%"><div class="empty-state-text" style="color:#666">No items found matching criteria</div></div>'
        return
      }

      items = items.slice(0, 90) // Cap preview

      preview.innerHTML = items.map(item => `
        <div style="width:200px;height:100px;border:1px solid #ccc;padding:8px;display:flex;flex-direction:column;justify-content:center;align-items:center;background:#fff;border-radius:4px">
          <div style="font-size:11px;font-weight:600;text-align:center;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%">${item.title}</div>
          <div style="font-family:'Libre Barcode 128 Text', monospace;font-size:24px;letter-spacing:1px">*${item.code}*</div>
          <div style="font-size:10px;text-align:center">${item.code}</div>
        </div>
      `).join('')
    } catch(err) {
      preview.innerHTML = `<div class="empty-state" style="width:100%"><div class="empty-state-text" style="color:var(--danger)">Error: ${err.message}</div></div>`
    }
  })
}
