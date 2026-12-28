/**
 * PulseTrack HR - Main Server Entry Point
 *
 * Sets up Express app, MongoDB connection, middleware, and API routes.
 * Handles role-based routing: admin -> /admin/attendance, employee -> /employee
 */

require('dotenv').config();

require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const morgan = require('morgan');
const path = require('path');
const session = require('express-session');
const flash = require('connect-flash');

// Route files
const authRoutes = require('./routes/auth');
const attendanceRoutes = require('./routes/attendance');
const leaveRoutes = require('./routes/leave');
const adminRoutes = require('./routes/admin');

const app = express();

// --- MongoDB Connection ---
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('📊 MongoDB connected successfully'))
  .catch(err => {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  });

// --- Event handlers for mongoose ---
mongoose.connection.on('error', err => console.error('📡 MongoDB connection error:', err));
mongoose.connection.on('disconnected', () => console.warn('📡 MongoDB disconnected'));

// --- Middleware ---
app.use(morgan('dev'));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Session configuration - for auth state between requests
app.use(session({
  secret: process.env.JWT_SECRET || 'fallback-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    secure: false, // set true if using HTTPS in production
    httpOnly: true // prevents XSS attacks accessing cookie via JavaScript
  }
}));

app.use(flash());

// Make session user available to all views
app.use((req, res, next) => {
  res.locals.user = req.user || null;
  res.locals.isAuthenticated = req.isAuthenticated || (req.session && req.session.userId);
  res.locals.flash = req.flash();
  next();
});

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// --- API Routes ---
app.use('/api/auth', authRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/admin', adminRoutes);

// --- HTML Routes (Fallback for client-side routing) ---
app.get('/', (req, res) => res.redirect('/api/auth/login'));
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/forgot-password', (req, res) => res.sendFile(path.join(__dirname, 'public', 'forgot-password.html')));

// Employee dashboard - serve with auth check
app.get('/employee', (req, res) => {
  if (!res.locals.isAuthenticated) {
    return res.redirect('/api/auth/login');
  }
  // Check role from session
  if (req.session && req.session.role !== 'employee') {
    return res.redirect('/api/auth/login');
  }
  res.sendFile(path.join(__dirname, 'public', 'employee', 'dashboard.html'));
});

// Admin dashboard - serve with auth check
app.get('/admin', (req, res) => {
  if (!res.locals.isAuthenticated) {
    return res.redirect('/api/auth/login');
  }
  // Check role from session
  if (req.session && req.session.role !== 'admin') {
    return res.redirect('/api/auth/login');
  }
  res.sendFile(path.join(__dirname, 'public', 'admin', 'attendance.html'));
});

// Admin leaves page
app.get('/admin/leaves', (req, res) => {
  if (!res.locals.isAuthenticated) {
    return res.redirect('/api/auth/login');
  }
  if (req.session && req.session.role !== 'admin') {
    return res.redirect('/api/auth/login');
  }
  res.sendFile(path.join(__dirname, 'public', 'admin', 'leaves.html'));
});

// --- 404 Handler ---
app.use((req, res) => {
  res.status(404).send('🔍 Page not found');
});

// --- Start Server ---
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 PulseTrack HR server running on http://localhost:${PORT}`);
  console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;

