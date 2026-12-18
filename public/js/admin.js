var categoriesCache = [];

function fail(err) {
  showMessage('message', err.message, 'error');
}

/* ---------- Overview ---------- */
async function loadStats() {
  var s = await api('/api/admin/stats');
  var items = [
    ['Customers', s.customers],
    ['Approved providers', s.providers],
    ['Providers awaiting approval', s.pending_providers],
    ['Total bookings', s.bookings],
    ['Pending bookings', s.pending_bookings],
    ['Categories', s.categories]
  ];
  document.getElementById('stats').innerHTML = items.map(function (i) {
    return '<div class="stat"><strong>' + i[1] + '</strong>' + i[0] + '</div>';
  }).join('');
}

/* ---------- Providers ---------- */
async function loadProviders() {
  var rows = await api('/api/admin/providers');
  var body = document.getElementById('providerRows');
  if (rows.length === 0) {
    body.innerHTML = '<tr><td colspan="6" class="muted">No providers registered yet.</td></tr>';
    return;
  }
  body.innerHTML = rows.map(function (p) {
    var actions = '';
    if (p.status !== 'approved') {
      actions += '<button class="small success provider-action" data-id="' + p.id + '" data-status="approved">Approve</button>';
    }
    if (p.status !== 'rejected') {
      actions += '<button class="small danger provider-action" data-id="' + p.id + '" data-status="rejected">Reject</button>';
    }
    return '<tr><td><strong>' + esc(p.business_name) + '</strong><br><span class="muted">' + esc(p.address) + '</span></td>' +
      '<td>' + esc(p.owner) + '<br><span class="muted">' + esc(p.email) + '<br>' + esc(p.phone || '') + '</span></td>' +
      '<td>' + esc(p.city) + '</td><td>' + p.service_count + '</td><td>' + badge(p.status) + '</td><td>' + actions + '</td></tr>';
  }).join('');
}

document.getElementById('providerRows').addEventListener('click', async function (e) {
  if (!e.target.classList.contains('provider-action')) return;
  try {
    var result = await api('/api/admin/providers/' + e.target.dataset.id + '/status', 'PUT', { status: e.target.dataset.status });
    showMessage('message', result.message, 'success');
    loadProviders();
    loadStats();
  } catch (err) { fail(err); }
});

/* ---------- Users ---------- */
async function loadUsers() {
  var rows = await api('/api/admin/users');
  document.getElementById('userRows').innerHTML = rows.map(function (u) {
    var actions = '';
    if (u.role !== 'admin') {
      actions = u.status === 'active'
        ? '<button class="small secondary user-action" data-id="' + u.id + '" data-status="blocked">Block</button>'
        : '<button class="small success user-action" data-id="' + u.id + '" data-status="active">Unblock</button>';
      actions += '<button class="small danger user-delete" data-id="' + u.id + '">Delete</button>';
    }
    return '<tr><td>' + esc(u.name) + '</td><td>' + esc(u.email) + '</td><td>' + esc(u.phone || '') + '</td>' +
      '<td>' + esc(u.role) + '</td><td>' + badge(u.status) + '</td><td>' + actions + '</td></tr>';
  }).join('');
}

document.getElementById('userRows').addEventListener('click', async function (e) {
  try {
    if (e.target.classList.contains('user-action')) {
      var result = await api('/api/admin/users/' + e.target.dataset.id + '/status', 'PUT', { status: e.target.dataset.status });
      showMessage('message', result.message, 'success');
      loadUsers();
    }
    if (e.target.classList.contains('user-delete')) {
      if (!confirm('Delete this user and all their data (bookings, services, reviews)?')) return;
      var res = await api('/api/admin/users/' + e.target.dataset.id, 'DELETE');
      showMessage('message', res.message, 'success');
      loadUsers();
      loadProviders();
      loadBookings();
      loadStats();
    }
  } catch (err) { fail(err); }
});

/* ---------- Categories ---------- */
async function loadCategories() {
  categoriesCache = await api('/api/categories');
  var body = document.getElementById('categoryRows');
  body.innerHTML = categoriesCache.map(function (c) {
    return '<tr><td>' + esc(c.name) + '</td><td>' + esc(c.description || '') + '</td>' +
      '<td><button class="small edit-category" data-id="' + c.id + '">Edit</button>' +
      '<button class="small danger delete-category" data-id="' + c.id + '">Delete</button></td></tr>';
  }).join('');
}

function resetCategoryForm() {
  document.getElementById('categoryForm').reset();
  document.getElementById('categoryId').value = '';
  document.getElementById('categoryFormTitle').textContent = 'Add Category';
}

document.getElementById('categoryReset').addEventListener('click', resetCategoryForm);

document.getElementById('categoryForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  var id = document.getElementById('categoryId').value;
  var data = {
    name: document.getElementById('cname').value,
    description: document.getElementById('cdescription').value
  };
  try {
    var result = id
      ? await api('/api/admin/categories/' + id, 'PUT', data)
      : await api('/api/admin/categories', 'POST', data);
    showMessage('message', result.message, 'success');
    resetCategoryForm();
    loadCategories();
    loadStats();
  } catch (err) { fail(err); }
});

document.getElementById('categoryRows').addEventListener('click', async function (e) {
  var id = e.target.dataset.id;
  if (e.target.classList.contains('edit-category')) {
    var c = categoriesCache.find(function (x) { return String(x.id) === id; });
    document.getElementById('categoryId').value = c.id;
    document.getElementById('cname').value = c.name;
    document.getElementById('cdescription').value = c.description || '';
    document.getElementById('categoryFormTitle').textContent = 'Edit Category';
  }
  if (e.target.classList.contains('delete-category')) {
    if (!confirm('Delete this category?')) return;
    try {
      var result = await api('/api/admin/categories/' + id, 'DELETE');
      showMessage('message', result.message, 'success');
      loadCategories();
      loadStats();
    } catch (err) { fail(err); }
  }
});

/* ---------- Bookings ---------- */
async function loadBookings() {
  var rows = await api('/api/admin/bookings');
  var body = document.getElementById('bookingRows');
  if (rows.length === 0) {
    body.innerHTML = '<tr><td colspan="7" class="muted">No bookings yet.</td></tr>';
    return;
  }
  body.innerHTML = rows.map(function (b) {
    var action = (b.status === 'pending' || b.status === 'approved')
      ? '<button class="small danger booking-cancel" data-id="' + b.id + '">Cancel</button>' : '';
    return '<tr><td>' + b.id + '</td><td>' + esc(b.customer) + '</td><td>' + esc(b.business_name) + '</td>' +
      '<td>' + esc(b.service) + '</td><td>' + esc(b.booking_date) + ' ' + shortTime(b.booking_time) + '</td>' +
      '<td>' + badge(b.status) + '</td><td>' + action + '</td></tr>';
  }).join('');
}

document.getElementById('bookingRows').addEventListener('click', async function (e) {
  if (!e.target.classList.contains('booking-cancel')) return;
  if (!confirm('Cancel this booking?')) return;
  try {
    var result = await api('/api/admin/bookings/' + e.target.dataset.id + '/cancel', 'PUT');
    showMessage('message', result.message, 'success');
    loadBookings();
    loadStats();
  } catch (err) { fail(err); }
});

/* ---------- Start ---------- */
(async function () {
  var user = await guard('admin');
  if (!user) return;
  initTabs();
  try {
    await Promise.all([loadStats(), loadProviders(), loadUsers(), loadCategories(), loadBookings()]);
  } catch (err) { fail(err); }
})();
