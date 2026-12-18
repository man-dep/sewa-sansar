const router = require('express').Router();
const db = require('../db');
const { wrap, clean, requireRole } = require('../middleware');

router.use(requireRole('provider'));

// Load this user's provider record for every route below
router.use(wrap(async function (req, res, next) {
  const [rows] = await db.query('SELECT * FROM providers WHERE user_id = ?', [req.user.id]);
  if (rows.length === 0) {
    return res.status(404).json({ error: 'Provider profile not found' });
  }
  req.provider = rows[0];
  next();
}));

/* ---------- Profile ---------- */
router.get('/profile', function (req, res) {
  res.json({
    business_name: req.provider.business_name,
    city: req.provider.city,
    address: req.provider.address,
    description: req.provider.description,
    status: req.provider.status,
    phone: req.user.phone,
    name: req.user.name
  });
});

router.put('/profile', wrap(async function (req, res) {
  const businessName = clean(req.body.business_name);
  const city = clean(req.body.city);
  const address = clean(req.body.address);
  const description = clean(req.body.description);
  const phone = clean(req.body.phone);

  if (!businessName || !city || !address) {
    return res.status(400).json({ error: 'Business name, city and address are required' });
  }
  await db.query('UPDATE providers SET business_name = ?, city = ?, address = ?, description = ? WHERE id = ?', [
    businessName,
    city,
    address,
    description,
    req.provider.id
  ]);
  await db.query('UPDATE users SET phone = ? WHERE id = ?', [phone, req.user.id]);
  res.json({ message: 'Profile saved' });
}));

/* ---------- Services ---------- */
function readService(body) {
  return {
    title: clean(body.title),
    category_id: parseInt(body.category_id, 10),
    description: clean(body.description),
    price: parseFloat(body.price),
    duration: parseInt(body.duration_mins, 10) || 60
  };
}

function serviceError(s) {
  if (!s.title || !s.category_id) return 'Title and category are required';
  if (isNaN(s.price) || s.price < 0) return 'Please enter a valid price';
  if (s.duration < 5) return 'Please enter a valid duration';
  return null;
}

router.get('/services', wrap(async function (req, res) {
  const [rows] = await db.query(
    'SELECT s.id, s.title, s.description, s.price, s.duration_mins, s.active, s.category_id, c.name AS category ' +
    'FROM services s JOIN categories c ON c.id = s.category_id WHERE s.provider_id = ? ORDER BY s.id DESC',
    [req.provider.id]
  );
  res.json(rows);
}));

router.post('/services', wrap(async function (req, res) {
  const s = readService(req.body);
  const err = serviceError(s);
  if (err) return res.status(400).json({ error: err });

  await db.query(
    'INSERT INTO services (provider_id, category_id, title, description, price, duration_mins) VALUES (?, ?, ?, ?, ?, ?)',
    [req.provider.id, s.category_id, s.title, s.description, s.price, s.duration]
  );
  res.json({ message: 'Service added' });
}));

router.put('/services/:id', wrap(async function (req, res) {
  const s = readService(req.body);
  const err = serviceError(s);
  if (err) return res.status(400).json({ error: err });
  const active = req.body.active === false || req.body.active === 0 ? 0 : 1;

  const [result] = await db.query(
    'UPDATE services SET category_id = ?, title = ?, description = ?, price = ?, duration_mins = ?, active = ? ' +
    'WHERE id = ? AND provider_id = ?',
    [s.category_id, s.title, s.description, s.price, s.duration, active, req.params.id, req.provider.id]
  );
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Service not found' });
  res.json({ message: 'Service updated' });
}));

router.delete('/services/:id', wrap(async function (req, res) {
  const [used] = await db.query('SELECT COUNT(*) AS n FROM bookings WHERE service_id = ?', [req.params.id]);
  if (used[0].n > 0) {
    // keep booking history: hide the service instead of deleting it
    await db.query('UPDATE services SET active = 0 WHERE id = ? AND provider_id = ?', [req.params.id, req.provider.id]);
    return res.json({ message: 'This service has bookings, so it was deactivated instead of deleted' });
  }
  const [result] = await db.query('DELETE FROM services WHERE id = ? AND provider_id = ?', [
    req.params.id,
    req.provider.id
  ]);
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Service not found' });
  res.json({ message: 'Service deleted' });
}));

/* ---------- Availability ---------- */
router.get('/availability', wrap(async function (req, res) {
  const [rows] = await db.query(
    'SELECT day_of_week, start_time, end_time FROM availability WHERE provider_id = ? ORDER BY day_of_week, start_time',
    [req.provider.id]
  );
  res.json(rows);
}));

// Replace all working hours with the list sent
router.put('/availability', wrap(async function (req, res) {
  const slots = Array.isArray(req.body.slots) ? req.body.slots : [];
  const clean_slots = [];

  for (const slot of slots) {
    const day = parseInt(slot.day_of_week, 10);
    let start = clean(slot.start_time);
    let end = clean(slot.end_time);
    if (!(day >= 0 && day <= 6) || !/^\d{2}:\d{2}/.test(start) || !/^\d{2}:\d{2}/.test(end)) {
      return res.status(400).json({ error: 'Invalid working hours' });
    }
    start = start.slice(0, 5) + ':00';
    end = end.slice(0, 5) + ':00';
    if (start >= end) {
      return res.status(400).json({ error: 'End time must be after start time' });
    }
    clean_slots.push([req.provider.id, day, start, end]);
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM availability WHERE provider_id = ?', [req.provider.id]);
    for (const row of clean_slots) {
      await conn.query(
        'INSERT INTO availability (provider_id, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?)',
        row
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  res.json({ message: 'Availability saved' });
}));

/* ---------- Bookings ---------- */
router.get('/bookings', wrap(async function (req, res) {
  const [rows] = await db.query(
    'SELECT b.id, b.booking_date, b.booking_time, b.address, b.notes, b.status, ' +
    's.title AS service, s.price, u.name AS customer, u.phone AS customer_phone ' +
    'FROM bookings b JOIN services s ON s.id = b.service_id JOIN users u ON u.id = b.customer_id ' +
    'WHERE b.provider_id = ? ORDER BY b.booking_date DESC, b.booking_time DESC',
    [req.provider.id]
  );
  res.json(rows);
}));

router.put('/bookings/:id', wrap(async function (req, res) {
  const status = clean(req.body.status);
  const allowed = {
    pending: ['approved', 'rejected'],
    approved: ['completed', 'cancelled']
  };

  const [rows] = await db.query('SELECT status FROM bookings WHERE id = ? AND provider_id = ?', [
    req.params.id,
    req.provider.id
  ]);
  if (rows.length === 0) return res.status(404).json({ error: 'Booking not found' });

  const options = allowed[rows[0].status] || [];
  if (options.indexOf(status) === -1) {
    return res.status(400).json({ error: 'You cannot change this booking to "' + status + '"' });
  }
  await db.query('UPDATE bookings SET status = ? WHERE id = ?', [status, req.params.id]);
  res.json({ message: 'Booking ' + status });
}));

module.exports = router;
