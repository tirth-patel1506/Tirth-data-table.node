const API = '/api/products';
const $ = (sel) => document.querySelector(sel);

const CATEGORIES = [
  'Electronics',
  'Clothing',
  'Footwear',
  'Accessories',
  'Sports & Fitness',
];

const PER_PAGE = 10; 

const state = {
  products: [],
  status: 'loading',
  errorMsg: '',
  search: '',
  category: '',
  sort: '',
  page: 1,
  editId: null,
  deleteId: null,
};

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- API ---------- */
async function api(path = '', options = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  let data = null;
  try { data = await res.json(); } catch { /* no body */ }
  if (!res.ok) throw new Error((data && data.message) || `Request failed (${res.status})`);
  return data;
}

async function loadProducts() {
  state.status = 'loading';
  render();
  try {
    state.products = await api();
    state.status = 'ready';
  } catch (err) {
    state.status = 'error';
    state.errorMsg = err.message || 'Could not reach the server.';
  }
  render();
}

/* ---------- Toast ---------- */
function toast(message, type = 'success') {
  const el = document.createElement('div');
  el.className = 'toast' + (type === 'error' ? ' error' : '');
  el.textContent = message;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

/* ---------- Categories ---------- */
function allCategories() {
  return [...new Set([...CATEGORIES, ...state.products.map((p) => p.category)])].sort((a, b) =>
    a.localeCompare(b)
  );
}

function renderCategoryOptions() {
  const cats = allCategories();
  $('#category').innerHTML =
    '<option value="">All categories</option>' +
    cats
      .map((c) => `<option value="${esc(c)}" ${c === state.category ? 'selected' : ''}>${esc(c)}</option>`)
      .join('');
}

/* ---------- Render ---------- */
function getVisible() {
  const q = state.search.trim().toLowerCase();
  let list = state.products.filter(
    (p) =>
      (!state.category || p.category === state.category) &&
      (!q || [p.name, p.brand, p.category].some((v) => String(v).toLowerCase().includes(q)))
  );
  const [key, dir] = state.sort.split('-');
  if (key) {
    list = [...list].sort((a, b) =>
      key === 'price'
        ? a.price - b.price
        : a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    );
    if (dir === 'desc') list.reverse();
  }
  return list;
}

function renderStats() {
  const prices = state.products.map((p) => Number(p.price));
  const cats = new Set(state.products.map((p) => p.category));
  $('#statTotal').textContent = state.products.length;
  $('#statCats').textContent = cats.size;
  $('#statAvg').textContent = prices.length
    ? money.format(prices.reduce((a, b) => a + b, 0) / prices.length)
    : '–';
  $('#statMax').textContent = prices.length ? money.format(Math.max(...prices)) : '–';
}

function renderState(visibleCount) {
  const box = $('#state');
  let html = '';
  if (state.status === 'loading') {
    html = '<strong>Loading products…</strong>';
  } else if (state.status === 'error') {
    html = `<strong>Could not load products</strong>${esc(state.errorMsg)}<br>
            <button class="btn primary" data-action="retry" type="button">Try again</button>`;
  } else if (state.products.length === 0) {
    html = '<strong>No products yet</strong>Click “Add product” to create your first one.';
  } else if (visibleCount === 0) {
    html = '<strong>No matching products</strong>Try a different search or reset the filters.';
  }
  box.innerHTML = html;
  box.hidden = !html;
}

function render() {
  renderStats();
  renderCategoryOptions();

  const all = state.status === 'ready' ? getVisible() : [];
  const total = all.length;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  if (state.page > pages) state.page = pages;
  if (state.page < 1) state.page = 1;

  const startIdx = (state.page - 1) * PER_PAGE;
  const list = all.slice(startIdx, startIdx + PER_PAGE);

  $('#rows').innerHTML = list
    .map(
      (p) => `
    <tr>
      <td class="name" data-label="Product">${esc(p.name)}</td>
      <td class="price" data-label="Price">${money.format(Number(p.price))}</td>
      <td data-label="Category"><span class="tag">${esc(p.category)}</span></td>
      <td data-label="Brand">${esc(p.brand)}</td>
      <td class="actions">
        <button class="btn ghost" data-action="edit" data-id="${esc(p._id)}" type="button">Edit</button>
        <button class="btn danger" data-action="delete" data-id="${esc(p._id)}" type="button">Delete</button>
      </td>
    </tr>`
    )
    .join('');

  if (state.status === 'ready' && total > 0) {
    const endIdx = startIdx + list.length;
    const filtered = total !== state.products.length ? ` (filtered from ${state.products.length})` : '';
    $('#count').textContent = `Showing ${startIdx + 1}–${endIdx} of ${total} products${filtered}`;
  } else {
    $('#count').textContent = '';
  }

  $('#pager').hidden = !(state.status === 'ready' && pages > 1);
  $('#prevBtn').disabled = state.page <= 1;
  $('#nextBtn').disabled = state.page >= pages;

  renderState(total);
}

/* ---------- Add / Edit ---------- */
function showFormError(msg) {
  const el = $('#formError');
  el.textContent = msg;
  el.hidden = !msg;
}

function openForm(id) {
  state.editId = id || null;
  const p = state.products.find((x) => x._id === id) || { name: '', price: '', category: '', brand: '' };
  $('#dlgTitle').textContent = id ? 'Edit product' : 'Add product';
  $('#fName').value = p.name;
  $('#fPrice').value = p.price;

  $('#fCat').innerHTML =
    '<option value="">Select category</option>' +
    allCategories()
      .map((c) => `<option value="${esc(c)}">${esc(c)}</option>`)
      .join('');
  $('#fCat').value = p.category;

  $('#fBrand').value = p.brand;
  $('#saveAddBtn').hidden = !!id;
  showFormError('');
  $('#dlg').showModal();
  $('#fName').focus();
}

function setSaving(isSaving) {
  $('#saveBtn').disabled = isSaving;
  $('#saveAddBtn').disabled = isSaving;
  $('#saveBtn').textContent = isSaving ? 'Saving…' : 'Save product';
}

async function submitForm(e, keepOpen = false) {
  if (e) e.preventDefault();
  const data = {
    name: $('#fName').value.trim(),
    price: Number($('#fPrice').value),
    category: $('#fCat').value.trim(),
    brand: $('#fBrand').value.trim(),
  };

  if (!data.name || !data.category || !data.brand || $('#fPrice').value === '') {
    return showFormError('Please fill in all fields.');
  }
  if (!Number.isFinite(data.price) || data.price < 0) {
    return showFormError('Price must be a number of 0 or more.');
  }

  setSaving(true);
  try {
    if (state.editId) {
      await api(`/${state.editId}`, { method: 'PUT', body: JSON.stringify(data) });
      toast('Product updated');
      $('#dlg').close();
    } else {
      await api('', { method: 'POST', body: JSON.stringify(data) });
      toast('Product added');
      if (keepOpen) {
        $('#fName').value = '';
        $('#fPrice').value = '';
        showFormError('');
        $('#fName').focus();
      } else {
        $('#dlg').close();
      }
    }
    await loadProducts();
  } catch (err) {
    showFormError(err.message);
  } finally {
    setSaving(false);
  }
}

/* ---------- Delete ---------- */
function askDelete(id) {
  const p = state.products.find((x) => x._id === id);
  if (!p) return;
  state.deleteId = id;
  $('#confirmText').innerHTML = `Are you sure you want to delete <b>${esc(p.name)}</b>? This cannot be undone.`;
  $('#confirmDlg').showModal();
}

async function confirmDelete() {
  const btn = $('#confirmOk');
  btn.disabled = true;
  try {
    await api(`/${state.deleteId}`, { method: 'DELETE' });
    toast('Product deleted');
    $('#confirmDlg').close();
    await loadProducts();
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

/* ---------- Events ---------- */
let searchTimer;
$('#search').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = e.target.value;
    state.page = 1;
    render();
  }, 150);
});
$('#category').addEventListener('change', (e) => { state.category = e.target.value; state.page = 1; render(); });
$('#sort').addEventListener('change', (e) => { state.sort = e.target.value; state.page = 1; render(); });

$('#resetBtn').addEventListener('click', () => {
  state.search = state.category = state.sort = '';
  state.page = 1;
  $('#search').value = '';
  $('#sort').value = '';
  render();
});

// Pagination
$('#prevBtn').addEventListener('click', () => { state.page -= 1; render(); });
$('#nextBtn').addEventListener('click', () => { state.page += 1; render(); });

// Add / Edit form
$('#addBtn').addEventListener('click', () => openForm());
$('#cancel').addEventListener('click', () => $('#dlg').close());
$('#form').addEventListener('submit', (e) => submitForm(e, false));
$('#saveAddBtn').addEventListener('click', () => submitForm(null, true));

// Delete dialog
$('#confirmCancel').addEventListener('click', () => $('#confirmDlg').close());
$('#confirmOk').addEventListener('click', confirmDelete);
['#dlg', '#confirmDlg'].forEach((sel) => {
  $(sel).addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
});

$('#rows').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  if (btn.dataset.action === 'edit') openForm(btn.dataset.id);
  if (btn.dataset.action === 'delete') askDelete(btn.dataset.id);
});

$('#state').addEventListener('click', (e) => {
  if (e.target.closest('[data-action="retry"]')) loadProducts();
});

loadProducts();