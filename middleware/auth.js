/**
 * Authentication Middleware for PulseTrack HR
 *
 * Provides role-based authentication and authorization for API routes.
 * Handles JWT verification from httpOnly cookies and session management.
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');

// --- JWT Extraction from Cookies ---
/**
 * Extracts JWT token from httpOnly cookies.
 * Looks for 'token' cookie name.
 *
 * @param {Object} req - Express request object
 * @returns {string|null} - JWT token or null if not found
 */
const extractTokenFromCookie = (req) => {
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  // Also check session for backward compatibility
  if (req.session && req.session.token) {
    return req.session.token;
  }
  return null;
};

// --- Verify JWT Token ---
/**
 * Verifies the JWT token and attaches user data to req.user.
 * Handles token expiration and invalid tokens.
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void}
 */
const verifyToken = async (req, res, next) => {
  try {
    const token = extractTokenFromCookie(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.',
      });
    }

    // Verify JWT payload
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production-2026');

    // Attach user to request object (excluding password)
    req.user = await User.findById(decoded.userId).select('-password');

    if (!req.user) {
      return res.status(404).json({
        success: false,
        message: 'User not found. Token may be invalid.',
      });
    }

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token. Please log in again.',
      });
    }

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired. Please log in again.',
      });
    }

    console.error('❌ Token verification error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error during token verification',
    });
  }
};

// --- Role Authorization Middleware ---
/**
 * Checks if the authenticated user has the required role.
 *
 * @param {String[]} allowedRoles - Array of roles allowed to access this route
 * @returns {Function} - Express middleware function
 */
const authorizeRoles = (...allowedRoles) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized. No user found.',
        });
      }

      if (!allowedRoles.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: `Access denied. Required roles: ${allowedRoles.join(', ')}, but your role is: ${req.user.role}`,
        });
      }

      next();
    } catch (error) {
      console.error('❌ Role authorization error:', error.message);
      return res.status(500).json({
        success: false,
        message: 'Server error during role authorization',
      });
    }
  };
};

// --- Check if User is Authenticated (for HTML routes) ---
/**
 * Middleware for HTML routes - sets res.locals.user and checks authentication.
 * If not authenticated, redirects to login.
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void}
 */
const isAuthenticatedHTML = (req, res, next) => {
  // Check if user is authenticated via session
  const isAuth = req.isAuthenticated || (req.session && req.session.userId);

  if (!isAuth) {
    return res.redirect('/login');
  }

  // Check role from session
  if (req.session && req.session.role) {
    res.locals.userRole = req.session.role;
  } else if (req.user && req.user.role) {
    res.locals.userRole = req.user.role;
  }

  // Fetch full user data for the view
  if (req.user) {
    res.locals.user = req.user;
  }

  next();
};

// --- Check if User is Employee ---
/**
 * Middleware specifically for employee-only routes.
 * Redirects admins and unauthenticated users appropriately.
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void}
 */
const isEmployee = (req, res, next) => {
  if (!req.user || req.user.role !== 'employee') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Employee role required.',
    });
  }
  next();
};

// --- Check if User is Admin ---
/**
 * Middleware specifically for admin-only routes.
 * Redirects employees and unauthenticated users appropriately.
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {void}
 */
const isAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin role required.',
    });
  }
  next();
};

// --- Export All Middleware Functions ---
module.exports = {
  extractTokenFromCookie,
  verifyToken,
  authorizeRoles,
  isAuthenticatedHTML,
  isEmployee,
  isAdmin,
};