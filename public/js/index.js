async function loadCategories() {
  var categories = await api('/api/categories');
  var select = document.getElementById('category');
  categories.forEach(function (c) {
    var option = document.createElement('option');
    option.value = c.id;
    option.textContent = c.name;
    select.appendChild(option);
  });
}

async function searchProviders() {
  var params = new URLSearchParams();
  var search = document.getElementById('search').value.trim();
  var category = document.getElementById('category').value;
  var city = document.getElementById('city').value.trim();
  if (search) params.set('search', search);
  if (category) params.set('category', category);
  if (city) params.set('city', city);

  var box = document.getElementById('results');
  try {
    var providers = await api('/api/providers?' + params.toString());
    document.getElementById('resultTitle').textContent = providers.length + ' provider(s) found';

    if (providers.length === 0) {
      box.innerHTML = '<p class="muted">No providers match your search. Try different words.</p>';
      return;
    }
    box.innerHTML = providers.map(function (p) {
      var rating = p.review_count > 0
        ? stars(p.avg_rating) + ' ' + p.avg_rating + ' (' + p.review_count + ')'
        : '<span class="muted">No reviews yet</span>';
      var tags = (p.categories || '').split(', ').filter(Boolean).map(function (c) {
        return '<span class="tag">' + esc(c) + '</span>';
      }).join('');
      var price = p.min_price != null ? 'Services from ' + money(p.min_price) : 'No services listed yet';

      return '<div class="card provider-card">' +
        '<h3><a href="/provider.html?id=' + p.id + '">' + esc(p.business_name) + '</a></h3>' +
        '<div>' + rating + '</div>' +
        '<p class="muted">' + esc(p.city) + ' - ' + esc(p.address) + '</p>' +
        '<div>' + tags + '</div>' +
        '<p>' + esc((p.description || '').slice(0, 110)) + '</p>' +
        '<p><strong>' + price + '</strong></p>' +
        '<a class="btn" href="/provider.html?id=' + p.id + '">View &amp; Book</a>' +
        '</div>';
    }).join('');
  } catch (err) {
    box.innerHTML = '<p class="alert error" style="display:block">' + esc(err.message) + '</p>';
  }
}

document.getElementById('searchForm').addEventListener('submit', function (e) {
  e.preventDefault();
  searchProviders();
});

buildNav();
loadCategories();
searchProviders();
