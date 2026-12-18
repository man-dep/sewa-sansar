// Helper functions shared by every page

var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Call the backend and return JSON. Throws an Error with the server message on failure.
async function api(url, method, body) {
  var options = { method: method || 'GET', headers: {} };
  if (body) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  var res = await fetch(url, options);
  var data = {};
  try {
    data = await res.json();
  } catch (e) {}
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong');
  }
  return data;
}

// Escape text before putting it into HTML (prevents script injection)
function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function showMessage(id, text, type) {
  var el = document.getElementById(id);
  if (!el) return;
  el.textContent = text || '';
  el.className = 'alert ' + (type || 'error');
  el.style.display = text ? 'block' : 'none';
}

function badge(status) {
  return '<span class="badge badge-' + esc(status) + '">' + esc(status) + '</span>';
}

function stars(rating) {
  var n = Math.round(rating || 0);
  return '<span class="stars">' + '★'.repeat(n) + '☆'.repeat(5 - n) + '</span>';
}

function shortTime(t) {
  return String(t || '').slice(0, 5);
}

function money(v) {
  return 'Rs. ' + Number(v).toFixed(0);
}

// Today as YYYY-MM-DD in the user's own timezone
function todayString() {
  var d = new Date();
  var m = String(d.getMonth() + 1).padStart(2, '0');
  var day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + day;
}

async function getUser() {
  try {
    var data = await api('/api/auth/me');
    return data.user;
  } catch (e) {
    return null;
  }
}

// Fill the top menu depending on who is logged in. Returns the user (or null).
async function buildNav() {
  var user = await getUser();
  var html = '<a href="/">Find Services</a>';
  if (!user) {
    html += '<a href="/login.html">Login</a><a href="/register.html">Register</a>';
  } else {
    if (user.role === 'customer') html += '<a href="/customer.html">My Bookings</a>';
    if (user.role === 'provider') html += '<a href="/provider-dashboard.html">My Dashboard</a>';
    if (user.role === 'admin') html += '<a href="/admin.html">Admin Panel</a>';
    html += '<a href="#" id="logoutLink">Logout (' + esc(user.name) + ')</a>';
  }
  var nav = document.getElementById('nav');
  if (nav) nav.innerHTML = html;

  var logout = document.getElementById('logoutLink');
  if (logout) {
    logout.addEventListener('click', async function (e) {
      e.preventDefault();
      await api('/api/auth/logout', 'POST');
      window.location.href = '/';
    });
  }
  return user;
}

// For private pages: send visitors to login if they are not the right role
async function guard(role) {
  var user = await buildNav();
  if (!user || (role && user.role !== role)) {
    window.location.href = '/login.html';
    return null;
  }
  return user;
}

// Simple tab switching: buttons with data-tab, panels with that id
function initTabs(onOpen) {
  var buttons = document.querySelectorAll('.tab-btn');
  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      buttons.forEach(function (b) { b.classList.remove('active'); });
      document.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.remove('active'); });
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
      if (onOpen) onOpen(btn.dataset.tab);
    });
  });
}
