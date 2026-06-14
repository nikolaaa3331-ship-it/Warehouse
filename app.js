'use strict';

/* ─── State ─────────────────────────────────────────────────────────────────── */
let products = JSON.parse(localStorage.getItem('sklad_products') || '[]');
let sortCol  = 'name';
let sortDir  = 'asc';
let deleteTarget = null;

/* ─── Persistence ───────────────────────────────────────────────────────────── */
function save() {
  localStorage.setItem('sklad_products', JSON.stringify(products));
}

/* ─── Navigation ────────────────────────────────────────────────────────────── */
function switchView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('view-' + name).classList.add('active');
  document.querySelector(`.nav-item[data-view="${name}"]`)?.classList.add('active');

  if (name === 'inventory') renderTable();
  if (name === 'dashboard') renderDashboard();
  if (name === 'add')       resetForm();
}

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    switchView(item.dataset.view);
  });
});

/* ─── Toast ─────────────────────────────────────────────────────────────────── */
const ICONS = {
  success: `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
  error:   `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
  info:    `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
};

function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `${ICONS[type]}<span>${msg}</span>`;
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    el.addEventListener('animationend', () => el.remove());
  }, 3000);
}

/* ─── Categories ────────────────────────────────────────────────────────────── */
function getCategories() {
  return [...new Set(products.map(p => p.category))].sort();
}

function refreshCategoryDropdowns() {
  const cats = getCategories();
  const filter = document.getElementById('categoryFilter');
  const saved  = filter.value;
  filter.innerHTML = '<option value="">Всички категории</option>';
  cats.forEach(c => { const o = document.createElement('option'); o.value = c; o.textContent = c; filter.appendChild(o); });
  filter.value = saved;

  const dl = document.getElementById('categoryList');
  dl.innerHTML = '';
  cats.forEach(c => { const o = document.createElement('option'); o.value = c; dl.appendChild(o); });
}

/* ─── Dashboard ─────────────────────────────────────────────────────────────── */
function renderDashboard() {
  const total    = products.length;
  const value    = products.reduce((s, p) => s + p.quantity * p.price, 0);
  const lowItems = products.filter(p => p.quantity < p.minThreshold);
  const cats     = getCategories().length;

  document.getElementById('statTotal').textContent      = total;
  document.getElementById('statValue').textContent      = fmtCurrency(value);
  document.getElementById('statLow').textContent        = lowItems.length;
  document.getElementById('statCategories').textContent = cats;

  const list = document.getElementById('lowStockList');
  if (lowItems.length === 0) {
    list.innerHTML = `<div class="empty-state">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
      <p>Всички наличности са достатъчни</p></div>`;
    return;
  }
  list.innerHTML = lowItems.map(p => `
    <div class="low-stock-item">
      <div>
        <div class="ls-name">${esc(p.name)}</div>
        <div class="ls-category">${esc(p.category)}</div>
      </div>
      <span class="ls-qty">${p.quantity} / мин. ${p.minThreshold}</span>
    </div>`).join('');
}

/* ─── Table ─────────────────────────────────────────────────────────────────── */
function renderTable() {
  refreshCategoryDropdowns();
  const search   = document.getElementById('searchInput').value.trim().toLowerCase();
  const catFilt  = document.getElementById('categoryFilter').value;
  const stockFilt= document.getElementById('stockFilter').value;

  let rows = products.filter(p => {
    const matchSearch = !search || p.name.toLowerCase().includes(search) || p.category.toLowerCase().includes(search);
    const matchCat    = !catFilt || p.category === catFilt;
    const isLow       = p.quantity < p.minThreshold;
    const matchStock  = !stockFilt || (stockFilt === 'low' ? isLow : !isLow);
    return matchSearch && matchCat && matchStock;
  });

  rows = rows.sort((a, b) => {
    let av = a[sortCol], bv = b[sortCol];
    if (typeof av === 'string') av = av.toLowerCase(), bv = bv.toLowerCase();
    return sortDir === 'asc' ? (av > bv ? 1 : av < bv ? -1 : 0) : (av < bv ? 1 : av > bv ? -1 : 0);
  });

  const body = document.getElementById('productsBody');
  const noRes= document.getElementById('noResults');

  if (rows.length === 0) {
    body.innerHTML = '';
    noRes.classList.remove('hidden');
  } else {
    noRes.classList.add('hidden');
    body.innerHTML = rows.map(p => {
      const isLow = p.quantity < p.minThreshold;
      const total = p.quantity * p.price;
      return `<tr class="${isLow ? 'row-low' : ''}" data-id="${p.id}">
        <td>
          <div class="product-name">${esc(p.name)}</div>
          ${p.desc ? `<div class="product-desc">${esc(p.desc)}</div>` : ''}
        </td>
        <td><span class="category-badge">${esc(p.category)}</span></td>
        <td><span class="qty-cell ${isLow ? 'qty-low' : 'qty-ok'}">${p.quantity}</span></td>
        <td style="color:var(--text-2)">${p.minThreshold}</td>
        <td>${fmtCurrency(p.price)}</td>
        <td style="font-weight:600">${fmtCurrency(total)}</td>
        <td><span class="status-badge ${isLow ? 'status-low' : 'status-ok'}">${isLow ? 'Под минимума' : 'Наличен'}</span></td>
        <td>
          <div class="actions-cell">
            <button class="btn-icon edit" title="Редактирай" onclick="editProduct('${p.id}')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="btn-icon delete" title="Изтрий" onclick="promptDelete('${p.id}')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            </button>
          </div>
        </td>
      </tr>`;
    }).join('');
  }

  document.querySelectorAll('.table th.sortable').forEach(th => {
    th.classList.remove('sort-asc', 'sort-desc');
    if (th.dataset.col === sortCol) th.classList.add(sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
  });
}

document.querySelectorAll('.table th.sortable').forEach(th => {
  th.addEventListener('click', () => {
    if (sortCol === th.dataset.col) sortDir = sortDir === 'asc' ? 'desc' : 'asc';
    else { sortCol = th.dataset.col; sortDir = 'asc'; }
    renderTable();
  });
});

['searchInput', 'categoryFilter', 'stockFilter'].forEach(id => {
  document.getElementById(id).addEventListener('input', renderTable);
});

/* ─── Form ──────────────────────────────────────────────────────────────────── */
function resetForm() {
  document.getElementById('productForm').reset();
  document.getElementById('editId').value = '';
  document.getElementById('formTitle').textContent = 'Добави продукт';
  document.getElementById('submitBtn').innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
      <polyline points="17 21 17 13 7 13 7 21"/>
      <polyline points="7 3 7 8 15 8"/>
    </svg> Запази`;
  clearErrors();
  updatePreview();
}

function clearErrors() {
  ['Name','Category','Qty','Min','Price'].forEach(f => {
    const el = document.getElementById('err' + f);
    if (el) el.textContent = '';
    const inp = document.getElementById('f' + f === 'fQty' ? 'fQty' : 'f' + (f === 'Qty' ? 'Qty' : f === 'Min' ? 'Min' : f === 'Price' ? 'Price' : f));
    if (inp) inp.classList.remove('error');
  });
}

function setError(field, msg) {
  const err = document.getElementById('err' + field);
  const inp = document.getElementById('f' + (field === 'Qty' ? 'Qty' : field === 'Min' ? 'Min' : field === 'Price' ? 'Price' : field));
  if (err) err.textContent = msg;
  if (inp) inp.classList.add('error');
}

function updatePreview() {
  const qty   = parseFloat(document.getElementById('fQty').value)   || 0;
  const price = parseFloat(document.getElementById('fPrice').value) || 0;
  const min   = parseFloat(document.getElementById('fMin').value)   || 0;
  const total = qty * price;
  const isLow = qty < min && (qty > 0 || min > 0);

  document.getElementById('previewTotal').textContent = fmtCurrency(total);
  const statusEl = document.getElementById('previewStatus');
  if (qty === 0 && price === 0) {
    statusEl.textContent = '—';
    statusEl.style.color = 'var(--text-2)';
  } else if (isLow) {
    statusEl.textContent = 'Под минимума';
    statusEl.style.color = 'var(--red)';
  } else {
    statusEl.textContent = 'Наличен';
    statusEl.style.color = 'var(--green)';
  }
}

['fQty','fPrice','fMin'].forEach(id => {
  document.getElementById(id).addEventListener('input', updatePreview);
});

document.getElementById('productForm').addEventListener('submit', e => {
  e.preventDefault();
  clearErrors();

  const name  = document.getElementById('fName').value.trim();
  const cat   = document.getElementById('fCategory').value.trim();
  const qty   = document.getElementById('fQty').value;
  const min   = document.getElementById('fMin').value;
  const price = document.getElementById('fPrice').value;
  const desc  = document.getElementById('fDesc').value.trim();

  let valid = true;
  if (!name)  { setError('Name', 'Моля въведете наименование.'); valid = false; }
  if (!cat)   { setError('Category', 'Моля въведете категория.'); valid = false; }
  if (qty === '' || isNaN(qty) || Number(qty) < 0) { setError('Qty', 'Въведете валидно количество (≥ 0).'); valid = false; }
  if (min === '' || isNaN(min) || Number(min) < 0) { setError('Min', 'Въведете валиден праг (≥ 0).'); valid = false; }
  if (price === '' || isNaN(price) || Number(price) < 0) { setError('Price', 'Въведете валидна цена (≥ 0).'); valid = false; }
  if (!valid) return;

  const editId = document.getElementById('editId').value;
  const data   = { name, category: cat, quantity: Number(qty), minThreshold: Number(min), price: Number(price), desc };

  if (editId) {
    const idx = products.findIndex(p => p.id === editId);
    if (idx !== -1) { products[idx] = { ...products[idx], ...data }; toast('Продуктът е обновен успешно.'); }
  } else {
    products.push({ id: uid(), ...data, createdAt: Date.now() });
    toast('Продуктът е добавен успешно.');
  }

  save();
  renderDashboard();
  switchView('inventory');
});

document.getElementById('cancelBtn').addEventListener('click', () => switchView('inventory'));

/* ─── Edit ──────────────────────────────────────────────────────────────────── */
function editProduct(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  switchView('add');
  document.getElementById('formTitle').textContent = 'Редактирай продукт';
  document.getElementById('editId').value    = p.id;
  document.getElementById('fName').value     = p.name;
  document.getElementById('fCategory').value = p.category;
  document.getElementById('fQty').value      = p.quantity;
  document.getElementById('fMin').value      = p.minThreshold;
  document.getElementById('fPrice').value    = p.price;
  document.getElementById('fDesc').value     = p.desc || '';
  document.getElementById('submitBtn').innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
      <polyline points="17 21 17 13 7 13 7 21"/>
      <polyline points="7 3 7 8 15 8"/>
    </svg> Запази промените`;
  updatePreview();
}

/* ─── Delete ────────────────────────────────────────────────────────────────── */
function promptDelete(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  deleteTarget = id;
  document.getElementById('deleteProductName').textContent = p.name;
  document.getElementById('deleteModal').classList.remove('hidden');
}

document.getElementById('cancelDelete').addEventListener('click', () => {
  deleteTarget = null;
  document.getElementById('deleteModal').classList.add('hidden');
});

document.getElementById('confirmDelete').addEventListener('click', () => {
  if (!deleteTarget) return;
  products = products.filter(p => p.id !== deleteTarget);
  save();
  renderTable();
  renderDashboard();
  deleteTarget = null;
  document.getElementById('deleteModal').classList.add('hidden');
  toast('Продуктът е изтрит.', 'info');
});

document.getElementById('deleteModal').addEventListener('click', e => {
  if (e.target === e.currentTarget) {
    deleteTarget = null;
    document.getElementById('deleteModal').classList.add('hidden');
  }
});

/* ─── Export CSV ─────────────────────────────────────────────────────────────── */
document.getElementById('exportBtn').addEventListener('click', () => {
  if (products.length === 0) { toast('Няма продукти за експорт.', 'error'); return; }
  const header = ['Наименование','Категория','Количество','Мин. праг','Ед. цена (лв.)','Обща стойност (лв.)','Статус','Бележки'];
  const rows   = products.map(p => [
    csvCell(p.name),
    csvCell(p.category),
    p.quantity,
    p.minThreshold,
    p.price.toFixed(2),
    (p.quantity * p.price).toFixed(2),
    p.quantity < p.minThreshold ? 'Под минимума' : 'Наличен',
    csvCell(p.desc || ''),
  ]);
  const csv    = [header, ...rows].map(r => r.join(',')).join('\r\n');
  const blob   = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url    = URL.createObjectURL(blob);
  const a      = document.createElement('a');
  a.href       = url;
  a.download   = `sklad_${fmtDate(new Date())}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast('CSV файлът е изтеглен успешно.');
});

/* ─── Helpers ────────────────────────────────────────────────────────────────── */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function esc(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function fmtCurrency(n) {
  return n.toLocaleString('bg-BG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' лв.';
}
function fmtDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function csvCell(v) {
  const s = String(v);
  return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g,'""')}"` : s;
}

/* ─── Demo data ──────────────────────────────────────────────────────────────── */
function loadDemo() {
  products = [
    { id: uid(), name: 'Офис стол',        category: 'Мебели',      quantity: 12, minThreshold: 5,  price: 289.99, desc: 'Ергономичен, с регулируема височина', createdAt: Date.now() },
    { id: uid(), name: 'Принтер HP LaserJet', category: 'Техника',  quantity: 3,  minThreshold: 5,  price: 549.00, desc: '',    createdAt: Date.now() },
    { id: uid(), name: 'Пишеща машина',    category: 'Офис',        quantity: 0,  minThreshold: 2,  price: 45.00,  desc: '',    createdAt: Date.now() },
    { id: uid(), name: 'Хартия A4 (пакет)',category: 'Консумативи', quantity: 80, minThreshold: 20, price: 8.99,   desc: '500 листа, 80 g/m²', createdAt: Date.now() },
    { id: uid(), name: 'Тонер касета',     category: 'Консумативи', quantity: 4,  minThreshold: 6,  price: 129.00, desc: 'за HP LaserJet', createdAt: Date.now() },
    { id: uid(), name: 'Монитор 27"',      category: 'Техника',     quantity: 7,  minThreshold: 3,  price: 699.00, desc: 'IPS, 4K', createdAt: Date.now() },
    { id: uid(), name: 'Клавиатура',       category: 'Техника',     quantity: 15, minThreshold: 5,  price: 89.00,  desc: 'Безжична', createdAt: Date.now() },
    { id: uid(), name: 'Химикалки (кутия)',category: 'Офис',        quantity: 25, minThreshold: 10, price: 6.50,   desc: 'Сини, 50 броя', createdAt: Date.now() },
  ];
  save();
}

/* ─── Init ───────────────────────────────────────────────────────────────────── */
if (products.length === 0) loadDemo();
renderDashboard();
renderTable();
