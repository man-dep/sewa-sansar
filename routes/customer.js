const router = require('express').Router();
const db = require('../db');
const { wrap, clean, requireRole } = require('../middleware');

router.use(requireRole('customer'));

// Create a booking request
router.post('/bookings', wrap(async function (req, res) {
  const serviceId = parseInt(req.body.service_id, 10);
  const date = clean(req.body.booking_date);
  let time = clean(req.body.booking_time);
  const address = clean(req.body.address);
  const notes = clean(req.body.notes);

  if (!serviceId || !date || !time || !address) {
    return res.status(400).json({ error: 'Service, date, time and address are required' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(:\d{2})?$/.test(time)) {
    return res.status(400).json({ error: 'Invalid date or time' });
  }
  if (time.length === 5) time += ':00';

  const when = new Date(date + 'T' + time);
  if (isNaN(when.getTime()) || when <= new Date()) {
    return res.status(400).json({ error: 'Please choose a date and time in the future' });
  }

  const [services] = await db.query(
    'SELECT s.id, s.provider_id FROM services s ' +
    'JOIN providers p ON p.id = s.provider_id JOIN users u ON u.id = p.user_id ' +
    "WHERE s.id = ? AND s.active = 1 AND p.status = 'approved' AND u.status = 'active'",
    [serviceId]
  );
  if (services.length === 0) {
    return res.status(400).json({ error: 'This service is not available' });
  }
  const providerId = services[0].provider_id;

  // Provider must work at this day/time
  const dayOfWeek = new Date(date + 'T00:00:00').getDay();
  const [slots] = await db.query(
    'SELECT id FROM availability WHERE provider_id = ? AND day_of_week = ? AND start_time <= ? AND end_time > ?',
    [providerId, dayOfWeek, time, time]
  );
  if (slots.length === 0) {
    return res.status(400).json({ error: 'The provider is not available at that day/time. Check the available hours.' });
  }

  // Slot must be free
  const [clash] = await db.query(
    "SELECT id FROM bookings WHERE provider_id = ? AND booking_date = ? AND booking_time = ? AND status IN ('pending','approved')",
    [providerId, date, time]
  );
  if (clash.length > 0) {
    return res.status(400).json({ error: 'That time slot is already booked. Please choose another time.' });
  }

  await db.query(
    'INSERT INTO bookings (customer_id, provider_id, service_id, booking_date, booking_time, address, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [req.user.id, providerId, serviceId, date, time, address, notes]
  );
  res.json({ message: 'Booking request sent. The provider will approve or reject it soon.' });
}));

// My bookings
router.get('/bookings', wrap(async function (req, res) {
  const [rows] = await db.query(
    'SELECT b.id, b.booking_date, b.booking_time, b.address, b.notes, b.status, ' +
    's.title AS service, s.price, p.id AS provider_id, p.business_name, ' +
    '(SELECT COUNT(*) FROM reviews r WHERE r.booking_id = b.id) AS reviewed ' +
    'FROM bookings b JOIN services s ON s.id = b.service_id JOIN providers p ON p.id = b.provider_id ' +
    'WHERE b.customer_id = ? ORDER BY b.booking_date DESC, b.booking_time DESC',
    [req.user.id]
  );
  res.json(rows);
}));

// Cancel my booking
router.put('/bookings/:id/cancel', wrap(async function (req, res) {
  const [rows] = await db.query('SELECT status FROM bookings WHERE id = ? AND customer_id = ?', [
    req.params.id,
    req.user.id
  ]);
  if (rows.length === 0) {
    return res.status(404).json({ error: 'Booking not found' });
  }
  if (rows[0].status !== 'pending' && rows[0].status !== 'approved') {
    return res.status(400).json({ error: 'This booking can no longer be cancelled' });
  }
  await db.query("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [req.params.id]);
  res.json({ message: 'Booking cancelled' });
}));

// Review a completed booking
router.post('/reviews', wrap(async function (req, res) {
  const bookingId = parseInt(req.body.booking_id, 10);
  const rating = parseInt(req.body.rating, 10);
  const comment = clean(req.body.comment);

  if (!bookingId || !(rating >= 1 && rating <= 5)) {
    return res.status(400).json({ error: 'Please give a rating from 1 to 5' });
  }
  const [rows] = await db.query('SELECT provider_id, status FROM bookings WHERE id = ? AND customer_id = ?', [
    bookingId,
    req.user.id
  ]);
  if (rows.length === 0) {
    return res.status(404).json({ error: 'Booking not found' });
  }
  if (rows[0].status !== 'completed') {
    return res.status(400).json({ error: 'You can only review completed services' });
  }
  const [done] = await db.query('SELECT id FROM reviews WHERE booking_id = ?', [bookingId]);
  if (done.length > 0) {
    return res.status(400).json({ error: 'You already reviewed this booking' });
  }

  await db.query(
    'INSERT INTO reviews (booking_id, customer_id, provider_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
    [bookingId, req.user.id, rows[0].provider_id, rating, comment]
  );
  res.json({ message: 'Thank you for your review!' });
}));

module.exports = router;
