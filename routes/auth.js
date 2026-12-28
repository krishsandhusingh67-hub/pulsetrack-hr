/**
 * Authentication Routes for PulseTrack HR
 *
 * Handles user login, logout, registration, forgot password,
 * and role-based redirects.
 */

const express = require('express');
const router = express.Router();
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const session = require('express-session');

// --- Login Route ---
/**
 * POST /api/auth/login
 * Authenticates user with email and password.
 * Sets JWT cookie on success and redirects based on role.
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Check if user is active
    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Account is disabled. Contact administrator.',
      });
    }

    // Compare password
    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production-2026',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    // Set JWT in httpOnly cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      sameSite: 'strict',
    });

    // Store user info in session for HTML routes
    req.session.userId = user._id;
    req.session.role = user.role;
    req.session.employeeId = user.employeeId;
    req.session.name = user.name;
    req.session.department = user.department;

    // Role-based response
    if (user.role === 'admin') {
      return res.json({
        success: true,
        message: 'Login successful',
        role: 'admin',
        redirect: '/admin',
      });
    } else {
      return res.json({
        success: true,
        message: 'Login successful',
        role: 'employee',
        redirect: '/employee',
      });
    }
  } catch (error) {
    console.error('❌ Login error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error during login',
    });
  }
});

// --- Logout Route ---
/**
 * GET /api/auth/logout
 * Clears JWT cookie and session, redirects to login.
 */
router.get('/logout', (req, res) => {
  // Clear JWT cookie
  res.clearCookie('token');

  // Destroy session
  if (req.session) {
    req.session.destroy((err) => {
      if (err) {
        console.error('❌ Session destroy error:', err);
      }
    });
  }

  return res.json({
    success: true,
    message: 'Logged out successfully',
  });
});

// --- Forgot Password Route (Simulated) ---
/**
 * POST /api/auth/forgot-password
 * Simulates password reset email sending.
 * In production, would integrate with email service.
 */
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required',
      });
    }

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      // Don't reveal if email exists or not - security best practice
      return res.json({
        success: true,
        message: 'If an account with that email exists, a password reset link has been sent.',
      });
    }

    // Simulated: In a real app, would send email with reset token
    // For now, just generate a simulated reset token and store it
    const resetToken = jwt.sign(
      { userId: user._id, type: 'reset-password' },
      process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production-2026',
      { expiresIn: '1h' }
    );

    console.log(`📧 Simulated password reset token for ${user.email}: ${resetToken}`);

    return res.json({
      success: true,
      message: 'If an account with that email exists, a password reset link has been sent.',
      simulated: true, // For demo purposes
    });
  } catch (error) {
    console.error('❌ Forgot password error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error during password reset request',
    });
  }
});

// --- Reset Password Route (Simulated) ---
/**
 * POST /api/auth/reset-password
 * Simulates password reset with token.
 * In production, would verify token and update password.
 */
router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Token and new password are required',
      });
    }

    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production-2026');
    } catch (jwtError) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token',
      });
    }

    // Find user and update password
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Hash new password
    const saltRound = Number(process.env.BCRYPT_SALT_ROUNDS) || 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRound);

    user.password = hashedPassword;
    await user.save();

    return res.json({
      success: true,
      message: 'Password has been reset successfully. Please log in with your new password.',
    });
  } catch (error) {
    console.error('❌ Reset password error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error during password reset',
    });
  }
});

module.exports = router;