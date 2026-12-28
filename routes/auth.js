const express = require('express');
const router = express.Router();
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// LOGIN
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Account is disabled' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production-2026',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    });

    if (req.session) {
      req.session.userId = user._id.toString();
      req.session.role = user.role;
      req.session.name = user.name;
    }

    return res.json({
      success: true,
      message: 'Login successful',
      role: user.role,
      redirect: user.role === 'admin' ? '/admin' : '/employee',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        designation: user.designation,
      },
    });

  } catch (error) {
    console.error('❌ Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error during login: ' + error.message,
    });
  }
});

// ME
router.get('/me', async (req, res) => {
  try {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ success: false, message: 'Not authenticated' });
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production-2026');
    const user = await User.findById(decoded.userId).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    return res.json({ success: true, user });
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
});

// LOGOUT
const logoutHandler = (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  });
  if (req.session) req.session.destroy(() => {});
  return res.json({ success: true, message: 'Logged out successfully' });
};
router.get('/logout', logoutHandler);
router.post('/logout', logoutHandler);

// FORGOT PASSWORD
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });
    const user = await User.findOne({ email: email.toLowerCase() });
    if (user) {
      const resetToken = jwt.sign(
        { userId: user._id, type: 'reset-password' },
        process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production-2026',
        { expiresIn: '1h' }
      );
      console.log(`📧 Reset token for ${user.email}: ${resetToken}`);
    }
    return res.json({ success: true, message: 'If an account exists, a reset link has been sent.', simulated: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// RESET PASSWORD
router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) return res.status(400).json({ success: false, message: 'Token and new password required' });
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production-2026');
    const user = await User.findById(decoded.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    user.password = newPassword; // pre-save hook hash kar dega
    await user.save();
    return res.json({ success: true, message: 'Password reset successfully' });
  } catch (err) {
    return res.status(400).json({ success: false, message: 'Invalid or expired token' });
  }
});

module.exports = router;