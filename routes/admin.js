const router = require('express').Router();
const db = require('../db');
const { wrap, clean, requireRole } = require('../middleware');

router.use(requireRole('admin'));

/* ---------- Overview ---------- */
router.get('/stats', wrap(async function (req, res) {
  const [[customers]] = await db.query("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'");
  const [[providers]] = await db.query("SELECT COUNT(*) AS n FROM providers WHERE status = 'approved'");
  const [[pending]] = await db.query("SELECT COUNT(*) AS n FROM providers WHERE status = 'pending'");
  const [[bookings]] = await db.query('SELECT COUNT(*) AS n FROM bookings');
  const [[openBookings]] = await db.query("SELECT COUNT(*) AS n FROM bookings WHERE status = 'pending'");
  const [[categories]] = await db.query('SELECT COUNT(*) AS n FROM categories');
  res.json({
    customers: customers.n,
    providers: providers.n,
    pending_providers: pending.n,
    bookings: bookings.n,
    pending_bookings: openBookings.n,
    categories: categories.n
  });
}));

/* ---------- Users ---------- */
router.get('/users', wrap(async function (req, res) {
  const [rows] = await db.query(
    'SELECT id, name, email, phone, role, status, created_at FROM users ORDER BY id DESC'
  );
  res.json(rows);
}));

router.put('/users/:id/status', wrap(async function (req, res) {
  const status = clean(req.body.status);
  if (status !== 'active' && status !== 'blocked') {
    return res.status(400).json({ error: 'Invalid status' });
  }
  const [rows] = await db.query('SELECT role FROM users WHERE id = ?', [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
  if (rows[0].role === 'admin') return res.status(400).json({ error: 'Admin accounts cannot be changed' });

  await db.query('UPDATE users SET status = ? WHERE id = ?', [status, req.params.id]);
  res.json({ message: 'User ' + status });
}));

router.delete('/users/:id', wrap(async function (req, res) {
  const [rows] = await db.query('SELECT role FROM users WHERE id = ?', [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
  if (rows[0].role === 'admin') return res.status(400).json({ error: 'Admin accounts cannot be deleted' });

  await db.query('DELETE FROM users WHERE id = ?', [req.params.id]);
  res.json({ message: 'User deleted' });
}));

/* ---------- Providers ---------- */
router.get('/providers', wrap(async function (req, res) {
  const [rows] = await db.query(
    'SELECT p.id, p.business_name, p.city, p.address, p.status, u.name AS owner, u.email, u.phone, ' +
    '(SELECT COUNT(*) FROM services s WHERE s.provider_id = p.id) AS service_count ' +
    'FROM providers p JOIN users u ON u.id = p.user_id ORDER BY p.status = "pending" DESC, p.id DESC'
  );
  res.json(rows);
}));

router.put('/providers/:id/status', wrap(async function (req, res) {
  const status = clean(req.body.status);
  if (['approved', 'rejected', 'pending'].indexOf(status) === -1) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  const [result] = await db.query('UPDATE providers SET status = ? WHERE id = ?', [status, req.params.id]);
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Provider not found' });
  res.json({ message: 'Provider ' + status });
}));

/* ---------- Categories ---------- */
router.post('/categories', wrap(async function (req, res) {
  const name = clean(req.body.name);
  const description = clean(req.body.description);
  if (!name) return res.status(400).json({ error: 'Category name is required' });

  const [dup] = await db.query('SELECT id FROM categories WHERE name = ?', [name]);
  if (dup.length > 0) return res.status(400).json({ error: 'This category already exists' });

  await db.query('INSERT INTO categories (name, description) VALUES (?, ?)', [name, description]);
  res.json({ message: 'Category added' });
}));

router.put('/categories/:id', wrap(async function (req, res) {
  const name = clean(req.body.name);
  const description = clean(req.body.description);
  if (!name) return res.status(400).json({ error: 'Category name is required' });

  const [dup] = await db.query('SELECT id FROM categories WHERE name = ? AND id <> ?', [name, req.params.id]);
  if (dup.length > 0) return res.status(400).json({ error: 'Another category already uses this name' });

  const [result] = await db.query('UPDATE categories SET name = ?, description = ? WHERE id = ?', [
    name,
    description,
    req.params.id
  ]);
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Category not found' });
  res.json({ message: 'Category updated' });
}));

router.delete('/categories/:id', wrap(async function (req, res) {
  const [used] = await db.query('SELECT COUNT(*) AS n FROM services WHERE category_id = ?', [req.params.id]);
  if (used[0].n > 0) {
    return res.status(400).json({ error: 'This category is used by ' + used[0].n + ' service(s) and cannot be deleted' });
  }
  await db.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
  res.json({ message: 'Category deleted' });
}));

/* ---------- Bookings ---------- */
router.get('/bookings', wrap(async function (req, res) {
  const [rows] = await db.query(
    'SELECT b.id, b.booking_date, b.booking_time, b.status, s.title AS service, ' +
    'p.business_name, u.name AS customer ' +
    'FROM bookings b JOIN services s ON s.id = b.service_id ' +
    'JOIN providers p ON p.id = b.provider_id JOIN users u ON u.id = b.customer_id ' +
    'ORDER BY b.booking_date DESC, b.booking_time DESC'
  );
  res.json(rows);
}));

router.put('/bookings/:id/cancel', wrap(async function (req, res) {
  const [rows] = await db.query('SELECT status FROM bookings WHERE id = ?', [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: 'Booking not found' });
  if (rows[0].status !== 'pending' && rows[0].status !== 'approved') {
    return res.status(400).json({ error: 'This booking can no longer be cancelled' });
  }
  await db.query("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [req.params.id]);
  res.json({ message: 'Booking cancelled' });
}));

module.exports = router;
