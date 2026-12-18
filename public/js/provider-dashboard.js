var servicesCache = [];

/* ---------- Profile ---------- */
async function loadProfile() {
  var p = await api('/api/provider/profile');
  document.getElementById('business_name').value = p.business_name || '';
  document.getElementById('phone').value = p.phone || '';
  document.getElementById('city').value = p.city || '';
  document.getElementById('address').value = p.address || '';
  document.getElementById('description').value = p.description || '';

  var banner = document.getElementById('statusBanner');
  if (p.status === 'approved') {
    banner.innerHTML = '';
  } else if (p.status === 'pending') {
    banner.innerHTML = '<div class="alert info">Your business is waiting for admin approval. Customers cannot see it yet.</div>';
  } else {
    banner.innerHTML = '<div class="alert error" style="display:block">Your business was rejected by the admin. Please contact support.</div>';
  }
}

document.getElementById('profileForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  try {
    var result = await api('/api/provider/profile', 'PUT', {
      business_name: document.getElementById('business_name').value,
      phone: document.getElementById('phone').value,
      city: document.getElementById('city').value,
      address: document.getElementById('address').value,
      description: document.getElementById('description').value
    });
    showMessage('message', result.message, 'success');
  } catch (err) {
    showMessage('message', err.message, 'error');
  }
});

/* ---------- Services ---------- */
async function loadCategories() {
  var cats = await api('/api/categories');
  document.getElementById('category_id').innerHTML = cats.map(function (c) {
    return '<option value="' + c.id + '">' + esc(c.name) + '</option>';
  }).join('');
}

async function loadServices() {
  servicesCache = await api('/api/provider/services');
  var body = document.getElementById('serviceRows');
  if (servicesCache.length === 0) {
    body.innerHTML = '<tr><td colspan="6" class="muted">No services yet. Add your first service above.</td></tr>';
    return;
  }
  body.innerHTML = servicesCache.map(function (s) {
    return '<tr><td><strong>' + esc(s.title) + '</strong><br><span class="muted">' + esc(s.description || '') + '</span></td>' +
      '<td>' + esc(s.category) + '</td><td>' + money(s.price) + '</td><td>' + s.duration_mins + ' min</td>' +
      '<td>' + badge(s.active ? 'active' : 'blocked').replace('blocked', 'hidden') + '</td>' +
      '<td><button class="small edit-service" data-id="' + s.id + '">Edit</button>' +
      '<button class="small danger delete-service" data-id="' + s.id + '">Delete</button></td></tr>';
  }).join('');
}

function resetServiceForm() {
  document.getElementById('serviceForm').reset();
  document.getElementById('serviceId').value = '';
  document.getElementById('duration').value = 60;
  document.getElementById('active').checked = true;
  document.getElementById('serviceFormTitle').textContent = 'Add a Service';
}

document.getElementById('serviceReset').addEventListener('click', resetServiceForm);

document.getElementById('serviceForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  var id = document.getElementById('serviceId').value;
  var data = {
    title: document.getElementById('title').value,
    category_id: document.getElementById('category_id').value,
    price: document.getElementById('price').value,
    duration_mins: document.getElementById('duration').value,
    description: document.getElementById('sdescription').value,
    active: document.getElementById('active').checked
  };
  try {
    var result = id
      ? await api('/api/provider/services/' + id, 'PUT', data)
      : await api('/api/provider/services', 'POST', data);
    showMessage('message', result.message, 'success');
    resetServiceForm();
    loadServices();
  } catch (err) {
    showMessage('message', err.message, 'error');
  }
});

document.getElementById('serviceRows').addEventListener('click', async function (e) {
  var id = e.target.dataset.id;
  if (e.target.classList.contains('edit-service')) {
    var s = servicesCache.find(function (x) { return String(x.id) === id; });
    document.getElementById('serviceId').value = s.id;
    document.getElementById('title').value = s.title;
    document.getElementById('category_id').value = s.category_id;
    document.getElementById('price').value = s.price;
    document.getElementById('duration').value = s.duration_mins;
    document.getElementById('sdescription').value = s.description || '';
    document.getElementById('active').checked = !!s.active;
    document.getElementById('serviceFormTitle').textContent = 'Edit Service';
    window.scrollTo(0, 0);
  }
  if (e.target.classList.contains('delete-service')) {
    if (!confirm('Delete this service?')) return;
    try {
      var result = await api('/api/provider/services/' + id, 'DELETE');
      showMessage('message', result.message, 'success');
      loadServices();
    } catch (err) {
      showMessage('message', err.message, 'error');
    }
  }
});

/* ---------- Availability ---------- */
async function loadAvailability() {
  var slots = await api('/api/provider/availability');
  var html = '';
  // Monday first, Sunday last
  [1, 2, 3, 4, 5, 6, 0].forEach(function (day) {
    var slot = slots.find(function (s) { return s.day_of_week === day; });
    html += '<div class="row" style="align-items:center;margin-bottom:8px" data-day="' + day + '">' +
      '<div><label class="inline-check"><input type="checkbox" class="day-on"' + (slot ? ' checked' : '') + '> ' + DAYS[day] + '</label></div>' +
      '<div><input type="time" class="day-start" value="' + (slot ? shortTime(slot.start_time) : '09:00') + '"></div>' +
      '<div><input type="time" class="day-end" value="' + (slot ? shortTime(slot.end_time) : '17:00') + '"></div></div>';
  });
  document.getElementById('availabilityRows').innerHTML = html;
}

document.getElementById('saveAvailability').addEventListener('click', async function () {
  var slots = [];
  document.querySelectorAll('#availabilityRows [data-day]').forEach(function (row) {
    if (row.querySelector('.day-on').checked) {
      slots.push({
        day_of_week: row.dataset.day,
        start_time: row.querySelector('.day-start').value,
        end_time: row.querySelector('.day-end').value
      });
    }
  });
  try {
    var result = await api('/api/provider/availability', 'PUT', { slots: slots });
    showMessage('message', result.message, 'success');
  } catch (err) {
    showMessage('message', err.message, 'error');
  }
});

/* ---------- Bookings ---------- */
async function loadBookings() {
  var bookings = await api('/api/provider/bookings');
  var body = document.getElementById('bookingRows');
  if (bookings.length === 0) {
    body.innerHTML = '<tr><td colspan="6" class="muted">No booking requests yet.</td></tr>';
    return;
  }
  body.innerHTML = bookings.map(function (b) {
    var actions = '';
    if (b.status === 'pending') {
      actions = '<button class="small success booking-action" data-id="' + b.id + '" data-status="approved">Approve</button>' +
        '<button class="small danger booking-action" data-id="' + b.id + '" data-status="rejected">Reject</button>';
    } else if (b.status === 'approved') {
      actions = '<button class="small success booking-action" data-id="' + b.id + '" data-status="completed">Mark Done</button>' +
        '<button class="small danger booking-action" data-id="' + b.id + '" data-status="cancelled">Cancel</button>';
    }
    return '<tr><td>' + esc(b.customer) + '<br><span class="muted">' + esc(b.customer_phone || '') + '</span></td>' +
      '<td>' + esc(b.service) + '<br><span class="muted">' + money(b.price) + '</span></td>' +
      '<td>' + esc(b.booking_date) + '<br>' + shortTime(b.booking_time) + '</td>' +
      '<td>' + esc(b.address) + '<br><span class="muted">' + esc(b.notes || '') + '</span></td>' +
      '<td>' + badge(b.status) + '</td><td>' + actions + '</td></tr>';
  }).join('');
}

document.getElementById('bookingRows').addEventListener('click', async function (e) {
  if (!e.target.classList.contains('booking-action')) return;
  try {
    var result = await api('/api/provider/bookings/' + e.target.dataset.id, 'PUT', { status: e.target.dataset.status });
    showMessage('message', result.message, 'success');
    loadBookings();
  } catch (err) {
    showMessage('message', err.message, 'error');
  }
});

/* ---------- Start ---------- */
(async function () {
  var user = await guard('provider');
  if (!user) return;
  initTabs();
  try {
    await loadProfile();
    await loadCategories();
    loadServices();
    loadAvailability();
    loadBookings();
  } catch (err) {
    showMessage('message', err.message, 'error');
  }
})();
