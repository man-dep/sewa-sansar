buildNav();

document.getElementById('loginForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  try {
    var data = await api('/api/auth/login', 'POST', {
      email: document.getElementById('email').value,
      password: document.getElementById('password').value
    });
    var role = data.user.role;
    if (role === 'admin') window.location.href = '/admin.html';
    else if (role === 'provider') window.location.href = '/provider-dashboard.html';
    else window.location.href = '/';
  } catch (err) {
    showMessage('message', err.message, 'error');
  }
});
