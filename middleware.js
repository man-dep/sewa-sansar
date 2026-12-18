const db = require('./db');

// Lets us use async functions in routes without repeating try/catch
function wrap(fn) {
  return function (req, res, next) {
    fn(req, res, next).catch(next);
  };
}

// Turn any input into a trimmed string
function clean(value) {
  return String(value == null ? '' : value).trim();
}

const requireLogin = wrap(async function (req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Please log in first' });
  }
  const [rows] = await db.query(
    'SELECT id, name, email, phone, role, status FROM users WHERE id = ?',
    [req.session.userId]
  );
  if (rows.length === 0 || rows[0].status !== 'active') {
    req.session.destroy(function () {});
    return res.status(401).json({ error: 'Your account is not available' });
  }
  req.user = rows[0];
  next();
});

function requireRole(role) {
  return [
    requireLogin,
    function (req, res, next) {
      if (req.user.role !== role) {
        return res.status(403).json({ error: 'You are not allowed to do this' });
      }
      next();
    }
  ];
}

module.exports = { wrap, clean, requireLogin, requireRole };
