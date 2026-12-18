// Run with:  npm run setup
// Creates the database, tables, default categories and the admin account.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function main() {
  const dbName = process.env.DB_NAME || 'repair_booking';
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  });

  let sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  sql = sql.replace(/repair_booking/g, dbName);
  await conn.query(sql);
  await conn.query('USE `' + dbName + '`');
  console.log('Tables are ready.');

  const categories = [
    ['Computer Repair', 'Laptops, desktops, virus removal, upgrades'],
    ['Mobile Repair', 'Screen, battery and software problems'],
    ['Plumbing', 'Leaks, taps, pipes and bathroom fittings'],
    ['Electrical Work', 'Wiring, switches, fans and lighting'],
    ['Bike Repair', 'Servicing and repair for bikes and scooters'],
    ['Appliance Repair', 'Fridge, washing machine, TV and more']
  ];
  for (const c of categories) {
    await conn.query('INSERT IGNORE INTO categories (name, description) VALUES (?, ?)', c);
  }
  console.log('Default categories added.');

  const email = (process.env.ADMIN_EMAIL || 'admin@localfix.com').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const [rows] = await conn.query('SELECT id FROM users WHERE email = ?', [email]);
  if (rows.length === 0) {
    const hash = await bcrypt.hash(password, 10);
    await conn.query(
      "INSERT INTO users (name, email, password, role) VALUES ('Administrator', ?, ?, 'admin')",
      [email, hash]
    );
    console.log('Admin created -> ' + email + ' / ' + password);
  } else {
    console.log('Admin already exists (' + email + ').');
  }

  await conn.end();
  console.log('Setup finished. Start the app with: npm start');
}

main().catch(function (err) {
  console.error('Setup failed:', err.code || '', err.message, err.errors || '');
  process.exit(1);
});
