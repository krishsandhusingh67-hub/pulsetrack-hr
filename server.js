require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const morgan = require('morgan');
const path = require('path');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const flash = require('connect-flash');
const cookieParser = require('cookie-parser');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const attendanceRoutes = require('./routes/attendance');
const leaveRoutes = require('./routes/leave');
const adminRoutes = require('./routes/admin');

const app = express();
app.set('trust proxy', 1);

// --- MongoDB ---
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('📊 MongoDB connected successfully'))
  .catch(err => {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  });

// --- Middleware ---
app.use(morgan('dev'));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

const allowedOrigins = ['http://localhost:3000', process.env.FRONTEND_URL].filter(Boolean);
app.use(cors({
  origin: (origin, cb) => (!origin || allowedOrigins.includes(origin)) ? cb(null, true) : cb(new Error('Not allowed by CORS')),
  credentials: true,
}));

// --- Session ---
app.use(session({
  secret: process.env.JWT_SECRET || 'fallback-secret-key',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGO_URI,
    dbName: 'pulsetrack',
    collectionName: 'sessions',
    ttl: 7 * 24 * 60 * 60,
  }),
  cookie: {
    maxAge: 7 * 24 * 60 * 60 * 1000,
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  },
}));

app.use(flash());

app.use((req, res, next) => {
  res.locals.user = req.user || null;
  res.locals.isAuthenticated = !!(req.session && req.session.userId);
  res.locals.flash = req.flash();
  next();
});

// --- Static ---
app.use(express.static(path.join(__dirname, 'public')));

// --- API Routes ---
app.use('/api/auth', authRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/admin', adminRoutes);

// --- HTML Routes ---
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/login.html', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/forgot-password', (req, res) => res.sendFile(path.join(__dirname, 'public', 'forgot-password.html')));

app.get('/employee', (req, res) => {
  if (!res.locals.isAuthenticated) return res.redirect('/login.html');
  if (req.session.role !== 'employee') return res.redirect('/login.html');
  res.sendFile(path.join(__dirname, 'public', 'employee', 'dashboard.html'));
});

app.get('/admin', (req, res) => {
  if (!res.locals.isAuthenticated) return res.redirect('/login.html');
  if (req.session.role !== 'admin') return res.redirect('/login.html');
  res.sendFile(path.join(__dirname, 'public', 'admin', 'attendance.html'));
});

app.get('/admin/attendance', (req, res) => {
  if (!res.locals.isAuthenticated) return res.redirect('/login.html');
  if (req.session.role !== 'admin') return res.redirect('/login.html');
  res.sendFile(path.join(__dirname, 'public', 'admin', 'attendance.html'));
});

app.get('/admin/leaves', (req, res) => {
  if (!res.locals.isAuthenticated) return res.redirect('/login.html');
  if (req.session.role !== 'admin') return res.redirect('/login.html');
  res.sendFile(path.join(__dirname, 'public', 'admin', 'leaves.html'));
});

// --- 404 ---
app.use((req, res) => res.status(404).send('🔍 Page not found'));

// --- Start ---
const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`🚀 PulseTrack HR server running on http://localhost:${PORT}`);
    console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
  });
}

module.exports = app;