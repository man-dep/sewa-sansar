# LocalFix - Local Repair and Service Booking Platform

Built only with HTML, CSS, JavaScript, Node.js, Express.js and MySQL.

## What you need
- Node.js 18 or newer
- MySQL (or MariaDB) running on your computer

## How to run
1. Open a terminal in this folder and install packages:
   ```
   npm install
   ```
2. Copy `.env.example` to `.env` and put your MySQL password in `DB_PASSWORD`.
3. Create the database, tables, default categories and admin account:
   ```
   npm run setup
   ```
4. Start the website:
   ```
   npm start
   ```
5. Open http://localhost:3000

Default admin login: `admin@localfix.com` / `admin123` (change it in `.env` before running setup).

## Who can do what
**Customer** - search providers by keyword, category and city; view profiles, services, working hours and reviews; book a service; cancel bookings; review completed work.

**Service provider** - register a business, manage profile, add/edit/delete services with price and duration, set weekly working hours, approve/reject bookings and mark them completed. A new provider is visible to customers only after the admin approves it.

**Admin** - dashboard numbers, approve/reject providers, block/unblock/delete users, manage categories, view and cancel bookings.

## Booking rules
- Date and time must be in the future.
- The time must be inside the provider's working hours for that weekday.
- The same provider cannot be booked twice at the same date and time (pending/approved bookings).
- Only completed bookings can be reviewed, once each.

## Folder structure
```
server.js            starts Express
db.js                MySQL connection
middleware.js        login / role checks
routes/              auth, public, customer, provider, admin APIs
database/schema.sql  tables
database/setup.js    creates tables + admin
public/              all pages (HTML), css/style.css, js/ (browser scripts)
```

## Notes
- Sessions are kept in memory, so everyone is logged out when the server restarts (fine for a project/demo).
- Passwords are stored hashed with bcrypt.
