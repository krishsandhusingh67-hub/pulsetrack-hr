/**
 * Authentication Middleware for PulseTrack HR
 *
 * Provides role-based authentication and authorization for API routes.
 * Handles JWT verification from httpOnly cookies and session management.
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');

const verifyToken = async (req, res, next) => {
  try {
    const token = req.cookies?.token || req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized - No token' });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production-2026');
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Unauthorized - Invalid token' });
  }
};

const isAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Admin access required' });
  }
  next();
};

module.exports = { verifyToken, isAdmin };