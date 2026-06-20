import { showToast } from '../utils/ui.js'
import router from '../router.js'

export async function renderBookForm(editId) {
  const content = document.getElementById('page-content')
  const isEdit = !!editId
  let book = null

  if (isEdit) {
    book = await window.api.books.getById(parseInt(editId))
    if (!book) {
      content.innerHTML = '<div class="empty-state"><div class="empty-state-title">Book not found</div></div>'
      return
    }
  }

  const [categories, shelves] = await Promise.all([
    window.api.books.getCategories(),
    window.api.books.getShelfLocations()
  ])

  content.innerHTML = `
    <div class="page-header">
      <div style="display:flex;align-items:center;gap:12px">
        <button class="btn btn-ghost btn-icon" onclick="history.back()">←</button>
        <div>
          <h1 class="page-title">${isEdit ? 'Edit Book' : 'Add New Book'}</h1>
          <p class="page-subtitle">${isEdit ? book.title : 'Enter book details'}</p>
        </div>
      </div>
    </div>
    <div class="card" style="max-width:800px">
      <form id="book-form">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Title <span class="form-required">*</span></label>
            <input type="text" class="form-input" id="book-title" value="${book?.title || ''}" required placeholder="Enter book title">
          </div>
          <div class="form-group">
            <label class="form-label">Subtitle</label>
            <input type="text" class="form-input" id="book-subtitle" value="${book?.subtitle || ''}" placeholder="Optional subtitle">
          </div>
        </div>
        <div class="form-row-3">
          <div class="form-group">
            <label class="form-label">ISBN</label>
            <input type="text" class="form-input" id="book-isbn" value="${book?.isbn || ''}" placeholder="978-0-000-00000-0">
          </div>
          <div class="form-group">
            <label class="form-label">Edition</label>
            <input type="text" class="form-input" id="book-edition" value="${book?.edition || ''}" placeholder="e.g. 3rd Edition">
          </div>
          <div class="form-group">
            <label class="form-label">Language</label>
            <input type="text" class="form-input" id="book-language" value="${book?.language || 'English'}" placeholder="English">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Authors (comma separated)</label>
          <input type="text" class="form-input" id="book-authors" value="${book?.authors?.map(a => a.name).join(', ') || ''}" placeholder="Author 1, Author 2">
        </div>
        <div class="form-group">
          <label class="form-label">Publisher</label>
          <input type="text" class="form-input" id="book-publisher" value="${book?.publisher_name || ''}" placeholder="Publisher name">
        </div>
        <div class="form-row-3">
          <div class="form-group">
            <label class="form-label">Category</label>
            <select class="form-select" id="book-category">
              <option value="">Select category</option>
              ${categories.map(c => `<option value="${c.id}" ${book?.category_id === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Shelf Location</label>
            <select class="form-select" id="book-shelf">
              <option value="">Select shelf</option>
              ${shelves.map(s => `<option value="${s.id}" ${book?.shelf_id === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Price</label>
            <input type="number" class="form-input" id="book-price" value="${book?.price || ''}" placeholder="0.00" step="0.01">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Subject</label>
            <input type="text" class="form-input" id="book-subject" value="${book?.subject || ''}" placeholder="e.g. Computer Science">
          </div>
          <div class="form-group">
            <label class="form-label">Keywords (comma separated)</label>
            <input type="text" class="form-input" id="book-keywords" value="${book?.keywords || ''}" placeholder="keyword1, keyword2">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Purchase Date</label>
            <input type="date" class="form-input" id="book-purchase-date" value="${book?.purchase_date || ''}">
          </div>
          <div class="form-group">
            <label class="form-label">Vendor</label>
            <input type="text" class="form-input" id="book-vendor" value="${book?.vendor || ''}" placeholder="Vendor name">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Description</label>
          <textarea class="form-textarea" id="book-description" placeholder="Brief description of the book">${book?.description || ''}</textarea>
        </div>
        ${!isEdit ? `
        <div class="form-group">
          <label class="form-label">Number of Copies</label>
          <input type="number" class="form-input" id="book-copies" value="1" min="1" max="100" style="max-width:120px">
          <div class="form-hint">Barcodes will be generated automatically</div>
        </div>
        ` : ''}
        <div style="display:flex;gap:12px;margin-top:24px">
          <button type="submit" class="btn btn-primary btn-lg">${isEdit ? 'Save Changes' : 'Add Book'}</button>
          <button type="button" class="btn btn-secondary btn-lg" onclick="history.back()">Cancel</button>
        </div>
      </form>
    </div>
  `

  document.getElementById('book-form').addEventListener('submit', async (e) => {
    e.preventDefault()
    const data = {
      title: document.getElementById('book-title').value.trim(),
      subtitle: document.getElementById('book-subtitle').value.trim(),
      isbn: document.getElementById('book-isbn').value.trim(),
      edition: document.getElementById('book-edition').value.trim(),
      language: document.getElementById('book-language').value.trim(),
      publisher: document.getElementById('book-publisher').value.trim(),
      categoryId: document.getElementById('book-category').value ? parseInt(document.getElementById('book-category').value) : null,
      shelfId: document.getElementById('book-shelf').value ? parseInt(document.getElementById('book-shelf').value) : null,
      price: document.getElementById('book-price').value ? parseFloat(document.getElementById('book-price').value) : null,
      subject: document.getElementById('book-subject').value.trim(),
      keywords: document.getElementById('book-keywords').value.trim(),
      purchaseDate: document.getElementById('book-purchase-date').value,
      vendor: document.getElementById('book-vendor').value.trim(),
      description: document.getElementById('book-description').value.trim(),
      authors: document.getElementById('book-authors').value.split(',').filter(a => a.trim()).map(a => ({ name: a.trim(), role: 'author' })),
      copies: !isEdit ? parseInt(document.getElementById('book-copies')?.value || '1') : undefined
    }

    if (!data.title) { showToast('error', 'Error', 'Title is required'); return }

    try {
      let result
      if (isEdit) {
        result = await window.api.books.update(parseInt(editId), data)
      } else {
        result = await window.api.books.create(data)
      }

      if (result.success) {
        showToast('success', isEdit ? 'Book Updated' : 'Book Added', data.title)
        router.navigate(isEdit ? `/books/${editId}` : `/books/${result.id}`)
      } else {
        showToast('error', 'Error', result.error)
      }
    } catch (err) {
      showToast('error', 'Error', err.message)
    }
  })
}
