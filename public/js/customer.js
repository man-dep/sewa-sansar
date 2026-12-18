async function loadBookings() {
  var body = document.getElementById('bookings');
  try {
    var bookings = await api('/api/customer/bookings');
    if (bookings.length === 0) {
      body.innerHTML = '<tr><td colspan="6" class="muted">You have no bookings yet. <a href="/">Find a service</a>.</td></tr>';
      return;
    }
    body.innerHTML = bookings.map(function (b) {
      var action = '';
      if (b.status === 'pending' || b.status === 'approved') {
        action = '<button class="small danger cancel-btn" data-id="' + b.id + '">Cancel</button>';
      } else if (b.status === 'completed' && !Number(b.reviewed)) {
        action = '<button class="small review-btn" data-id="' + b.id + '">Review</button>';
      } else if (b.status === 'completed') {
        action = '<span class="muted">Reviewed</span>';
      }
      return '<tr>' +
        '<td>' + esc(b.service) + '<br><span class="muted">' + money(b.price) + '</span></td>' +
        '<td><a href="/provider.html?id=' + b.provider_id + '">' + esc(b.business_name) + '</a></td>' +
        '<td>' + esc(b.booking_date) + '<br>' + shortTime(b.booking_time) + '</td>' +
        '<td>' + esc(b.address) + '</td>' +
        '<td>' + badge(b.status) + '</td>' +
        '<td>' + action + '</td></tr>';
    }).join('');
  } catch (err) {
    showMessage('message', err.message, 'error');
  }
}

document.addEventListener('click', async function (e) {
  if (e.target.classList.contains('cancel-btn')) {
    if (!confirm('Cancel this booking?')) return;
    try {
      var result = await api('/api/customer/bookings/' + e.target.dataset.id + '/cancel', 'PUT');
      showMessage('message', result.message, 'success');
      loadBookings();
    } catch (err) {
      showMessage('message', err.message, 'error');
    }
  }
  if (e.target.classList.contains('review-btn')) {
    document.getElementById('reviewBookingId').value = e.target.dataset.id;
    document.getElementById('comment').value = '';
    showMessage('reviewMessage', '');
    document.getElementById('reviewModal').classList.add('open');
  }
});

document.getElementById('reviewCancel').addEventListener('click', function () {
  document.getElementById('reviewModal').classList.remove('open');
});

document.getElementById('reviewForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  try {
    var result = await api('/api/customer/reviews', 'POST', {
      booking_id: document.getElementById('reviewBookingId').value,
      rating: document.getElementById('rating').value,
      comment: document.getElementById('comment').value
    });
    document.getElementById('reviewModal').classList.remove('open');
    showMessage('message', result.message, 'success');
    loadBookings();
  } catch (err) {
    showMessage('reviewMessage', err.message, 'error');
  }
});

(async function () {
  var user = await guard('customer');
  if (user) loadBookings();
})();
