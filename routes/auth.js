const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { wrap, clean } = require('../middleware');

// Register a customer or a service provider
router.post('/register', wrap(async function (req, res) {
  const name = clean(req.body.name);
  const email = clean(req.body.email).toLowerCase();
  const password = String(req.body.password || '');
  const phone = clean(req.body.phone);
  const role = clean(req.body.role);
  const businessName = clean(req.body.business_name);
  const city = clean(req.body.city);
  const address = clean(req.body.address);

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email and password are required' });
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  if (role !== 'customer' && role !== 'provider') {
    return res.status(400).json({ error: 'Please choose a valid account type' });
  }
  if (role === 'provider' && (!businessName || !city || !address)) {
    return res.status(400).json({ error: 'Business name, city and address are required for providers' });
  }

  const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
  if (existing.length > 0) {
    return res.status(400).json({ error: 'This email is already registered' });
  }

  const hash = await bcrypt.hash(password, 10);
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      'INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, ?)',
      [name, email, hash, phone, role]
    );
    if (role === 'provider') {
      await conn.query(
        'INSERT INTO providers (user_id, business_name, city, address) VALUES (?, ?, ?, ?)',
        [result.insertId, businessName, city, address]
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  res.json({
    message:
      role === 'provider'
        ? 'Registered! Your business will appear to customers after the admin approves it.'
        : 'Registered successfully. You can log in now.'
  });
}));

router.post('/login', wrap(async function (req, res) {
  const email = clean(req.body.email).toLowerCase();
  const password = String(req.body.password || '');

  const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
  if (rows.length === 0 || !(await bcrypt.compare(password, rows[0].password))) {
    return res.status(400).json({ error: 'Wrong email or password' });
  }
  const user = rows[0];
  if (user.status !== 'active') {
    return res.status(403).json({ error: 'Your account has been blocked. Please contact the admin.' });
  }

  req.session.userId = user.id;
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));

router.post('/logout', function (req, res) {
  req.session.destroy(function () {
    res.json({ message: 'Logged out' });
  });
});

// Who is logged in right now? (user is null when nobody is)
router.get('/me', wrap(async function (req, res) {
  if (!req.session.userId) {
    return res.json({ user: null });
  }
  const [rows] = await db.query(
    'SELECT id, name, email, phone, role, status FROM users WHERE id = ?',
    [req.session.userId]
  );
  if (rows.length === 0 || rows[0].status !== 'active') {
    return res.json({ user: null });
  }
  res.json({ user: rows[0] });
}));

module.exports = router;
