/**
 * Admin API Routes for PulseTrack HR
 *
 * Handles admin-specific operations:
 * - Dashboard stats
 * - Attendance management (filter by date/status/department)
 * - Leave requests management
 * - Employee management (future)
 */

const express = require('express');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const { verifyToken, isAdmin } = require('../middleware/auth');

const router = express.Router();
const todayStr = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

// Stats
router.get('/stats', verifyToken, isAdmin, async (req, res) => {
  try {
    const date = todayStr();
    const totalEmployees = await User.countDocuments({ role: 'employee', status: 'active' });
    const presentToday = await Attendance.countDocuments({ date, status: { $in: ['present', 'late', 'half-day'] } });
    const onLeave = await Attendance.countDocuments({ date, status: 'leave' });
    const pendingLeaves = await Leave.countDocuments({ status: 'pending' });
    res.json({
      success: true,
      totalEmployees,
      presentToday,
      onLeave,
      absent: Math.max(totalEmployees - presentToday - onLeave, 0),
      pendingLeaves
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// All attendance
router.get('/attendance', verifyToken, isAdmin, async (req, res) => {
  try {
    const { date, status, department } = req.query;
    const filter = {};
    if (date) filter.date = date;
    if (status) filter.status = status;

    let records = await Attendance.find(filter)
      .populate('user', 'name employeeId department designation')
      .sort({ date: -1 });

    if (department) {
      records = records.filter(r => r.user?.department === department);
    }
    res.json(records);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// All employees
router.get('/employees', verifyToken, isAdmin, async (req, res) => {
  const users = await User.find({ role: 'employee' }).select('-password');
  res.json(users);
});

// All leaves
router.get('/leaves', verifyToken, isAdmin, async (req, res) => {
  const leaves = await Leave.find().populate('user', 'name employeeId department').sort({ createdAt: -1 });
  res.json(leaves);
});

// Approve / Reject leave
router.put('/leaves/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const { status, adminRemark } = req.body;
    const leave = await Leave.findByIdAndUpdate(
      req.params.id,
      { status, adminRemark },
      { new: true }
    );
    res.json({ success: true, leave });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;