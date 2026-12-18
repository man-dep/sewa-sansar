buildNav();

var roleSelect = document.getElementById('role');
var providerFields = document.getElementById('providerFields');

roleSelect.addEventListener('change', function () {
  providerFields.style.display = roleSelect.value === 'provider' ? 'block' : 'none';
});

document.getElementById('registerForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  try {
    var result = await api('/api/auth/register', 'POST', {
      role: roleSelect.value,
      name: document.getElementById('name').value,
      email: document.getElementById('email').value,
      phone: document.getElementById('phone').value,
      password: document.getElementById('password').value,
      business_name: document.getElementById('business_name').value,
      city: document.getElementById('city').value,
      address: document.getElementById('address').value
    });
    document.getElementById('registerForm').reset();
    providerFields.style.display = 'none';
    showMessage('message', result.message + ' Redirecting to login...', 'success');
    setTimeout(function () { window.location.href = '/login.html'; }, 2000);
  } catch (err) {
    showMessage('message', err.message, 'error');
  }
});
