require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');

const app = express();

app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'localfix-dev-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 * 8 } // 8 hours
  })
);

app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/public'));
app.use('/api/customer', require('./routes/customer'));
app.use('/api/provider', require('./routes/provider'));
app.use('/api/admin', require('./routes/admin'));

// Unknown API URL
app.use('/api', function (req, res) {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use(function (err, req, res, next) {
  console.error(err);
  res.status(500).json({ error: 'Server error, please try again' });
});

const port = process.env.PORT || 3000;
app.listen(port, function () {
  console.log('LocalFix running at http://localhost:' + port);
});
