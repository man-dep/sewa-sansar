const router = require('express').Router();
const db = require('../db');
const { wrap, clean } = require('../middleware');

router.get('/categories', wrap(async function (req, res) {
  const [rows] = await db.query('SELECT id, name, description FROM categories ORDER BY name');
  res.json(rows);
}));

// Search approved providers (by keyword, category and city)
router.get('/providers', wrap(async function (req, res) {
  const search = clean(req.query.search);
  const city = clean(req.query.city);
  const category = parseInt(req.query.category, 10);

  let sql =
    'SELECT p.id, p.business_name, p.city, p.address, p.description, ' +
    '(SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.provider_id = p.id) AS avg_rating, ' +
    '(SELECT COUNT(*) FROM reviews r WHERE r.provider_id = p.id) AS review_count, ' +
    '(SELECT MIN(s.price) FROM services s WHERE s.provider_id = p.id AND s.active = 1) AS min_price, ' +
    '(SELECT GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ", ") FROM services s ' +
    ' JOIN categories c ON c.id = s.category_id WHERE s.provider_id = p.id AND s.active = 1) AS categories ' +
    'FROM providers p JOIN users u ON u.id = p.user_id ' +
    "WHERE p.status = 'approved' AND u.status = 'active'";
  const params = [];

  if (search) {
    sql +=
      ' AND (p.business_name LIKE ? OR p.description LIKE ? OR EXISTS ' +
      '(SELECT 1 FROM services s WHERE s.provider_id = p.id AND s.active = 1 AND s.title LIKE ?))';
    const like = '%' + search + '%';
    params.push(like, like, like);
  }
  if (city) {
    sql += ' AND p.city LIKE ?';
    params.push('%' + city + '%');
  }
  if (category) {
    sql +=
      ' AND EXISTS (SELECT 1 FROM services s WHERE s.provider_id = p.id AND s.active = 1 AND s.category_id = ?)';
    params.push(category);
  }
  sql += ' ORDER BY avg_rating IS NULL, avg_rating DESC, p.business_name';

  const [rows] = await db.query(sql, params);
  res.json(rows);
}));

// Full public profile of one provider
router.get('/providers/:id', wrap(async function (req, res) {
  const id = parseInt(req.params.id, 10);
  const [providers] = await db.query(
    'SELECT p.id, p.business_name, p.city, p.address, p.description, u.phone, ' +
    '(SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.provider_id = p.id) AS avg_rating, ' +
    '(SELECT COUNT(*) FROM reviews r WHERE r.provider_id = p.id) AS review_count ' +
    'FROM providers p JOIN users u ON u.id = p.user_id ' +
    "WHERE p.id = ? AND p.status = 'approved' AND u.status = 'active'",
    [id]
  );
  if (providers.length === 0) {
    return res.status(404).json({ error: 'Provider not found' });
  }

  const [services] = await db.query(
    'SELECT s.id, s.title, s.description, s.price, s.duration_mins, c.name AS category ' +
    'FROM services s JOIN categories c ON c.id = s.category_id ' +
    'WHERE s.provider_id = ? AND s.active = 1 ORDER BY s.title',
    [id]
  );
  const [availability] = await db.query(
    'SELECT day_of_week, start_time, end_time FROM availability WHERE provider_id = ? ORDER BY day_of_week, start_time',
    [id]
  );
  const [reviews] = await db.query(
    'SELECT r.rating, r.comment, r.created_at, u.name AS customer ' +
    'FROM reviews r JOIN users u ON u.id = r.customer_id ' +
    'WHERE r.provider_id = ? ORDER BY r.created_at DESC LIMIT 20',
    [id]
  );

  res.json({ provider: providers[0], services: services, availability: availability, reviews: reviews });
}));

module.exports = router;
