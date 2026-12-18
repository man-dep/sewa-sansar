var providerId = new URLSearchParams(window.location.search).get('id');
var currentUser = null;

async function loadProvider() {
  try {
    var data = await api('/api/providers/' + encodeURIComponent(providerId));
    var p = data.provider;
    document.title = p.business_name + ' - LocalFix';

    var rating = p.review_count > 0
      ? stars(p.avg_rating) + ' ' + p.avg_rating + ' (' + p.review_count + ' reviews)'
      : '<span class="muted">No reviews yet</span>';
    document.getElementById('profile').innerHTML =
      '<div class="card"><h1 style="margin-top:0">' + esc(p.business_name) + '</h1>' +
      '<div>' + rating + '</div>' +
      '<p>' + esc(p.address) + ', ' + esc(p.city) + (p.phone ? ' &nbsp;|&nbsp; Phone: ' + esc(p.phone) : '') + '</p>' +
      '<p>' + esc(p.description || '') + '</p></div>';

    // Services
    var servicesBox = document.getElementById('services');
    if (data.services.length === 0) {
      servicesBox.innerHTML = '<p class="muted">This provider has not added any services yet.</p>';
    } else {
      servicesBox.innerHTML = '<div class="table-wrap"><table><tr><th>Service</th><th>Price</th><th>Time</th><th></th></tr>' +
        data.services.map(function (s) {
          return '<tr><td><strong>' + esc(s.title) + '</strong><br><span class="tag">' + esc(s.category) + '</span>' +
            '<br><span class="muted">' + esc(s.description || '') + '</span></td>' +
            '<td>' + money(s.price) + '</td><td>' + s.duration_mins + ' min</td>' +
            '<td><button class="small book-btn" data-id="' + s.id + '" data-title="' + esc(s.title) + '">Book</button></td></tr>';
        }).join('') + '</table></div>';
    }

    // Working hours
    var availBox = document.getElementById('availability');
    if (data.availability.length === 0) {
      availBox.innerHTML = '<p class="muted">Working hours not set yet.</p>';
    } else {
      availBox.innerHTML = '<table>' + data.availability.map(function (a) {
        return '<tr><td>' + DAYS[a.day_of_week] + '</td><td>' + shortTime(a.start_time) + ' - ' + shortTime(a.end_time) + '</td></tr>';
      }).join('') + '</table>';
    }

    // Reviews
    var reviewsBox = document.getElementById('reviews');
    if (data.reviews.length === 0) {
      reviewsBox.innerHTML = '<p class="muted">No reviews yet.</p>';
    } else {
      reviewsBox.innerHTML = data.reviews.map(function (r) {
        return '<div style="border-bottom:1px solid #eee;padding:8px 0">' + stars(r.rating) +
          ' <strong>' + esc(r.customer) + '</strong> <span class="muted">' + esc(String(r.created_at).slice(0, 10)) + '</span>' +
          '<div>' + esc(r.comment || '') + '</div></div>';
      }).join('');
    }
  } catch (err) {
    showMessage('message', err.message, 'error');
    document.getElementById('bookingBox').style.display = 'none';
  }
}

function setupBooking() {
  var notice = document.getElementById('bookingNotice');
  var form = document.getElementById('bookingForm');

  if (!currentUser) {
    notice.innerHTML = '<p>Please <a href="/login.html">login</a> or <a href="/register.html">register</a> as a customer to book a service.</p>';
    return;
  }
  if (currentUser.role !== 'customer') {
    notice.innerHTML = '<p class="muted">Only customer accounts can book services.</p>';
    return;
  }
  form.style.display = 'block';
  document.getElementById('date').min = todayString();
}

// Click on a "Book" button chooses that service
document.addEventListener('click', function (e) {
  if (!e.target.classList.contains('book-btn')) return;
  if (!currentUser || currentUser.role !== 'customer') {
    document.getElementById('bookingBox').scrollIntoView();
    return;
  }
  document.getElementById('serviceId').value = e.target.dataset.id;
  document.getElementById('selectedService').textContent = 'Selected: ' + e.target.dataset.title;
  document.getElementById('bookingBox').scrollIntoView();
});

document.getElementById('bookingForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  if (!document.getElementById('serviceId').value) {
    showMessage('message', 'Please choose a service first (click Book next to a service).', 'error');
    return;
  }
  try {
    var result = await api('/api/customer/bookings', 'POST', {
      service_id: document.getElementById('serviceId').value,
      booking_date: document.getElementById('date').value,
      booking_time: document.getElementById('time').value,
      address: document.getElementById('address').value,
      notes: document.getElementById('notes').value
    });
    showMessage('message', result.message + ' You can follow it in My Bookings.', 'success');
    document.getElementById('bookingForm').reset();
    document.getElementById('serviceId').value = '';
    document.getElementById('selectedService').textContent = 'Choose a service from the list.';
    window.scrollTo(0, 0);
  } catch (err) {
    showMessage('message', err.message, 'error');
    window.scrollTo(0, 0);
  }
});

(async function () {
  currentUser = await buildNav();
  if (!providerId) {
    showMessage('message', 'No provider selected.', 'error');
    return;
  }
  setupBooking();
  loadProvider();
})();
