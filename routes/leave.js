/**
 * Leave API Routes for PulseTrack HR
 *
 * Handles leave request submissions, admin approval/rejection,
 * and leave history queries.
 */

const express = require('express');
const Leave = require('../models/Leave');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// Apply leave
router.post('/', verifyToken, async (req, res) => {
  try {
    const { leaveType, fromDate, toDate, reason } = req.body;
    const leave = await Leave.create({
      user: req.user.userId, leaveType, fromDate, toDate, reason
    });
    res.json({ success: true, leave });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// My leaves
router.get('/my', verifyToken, async (req, res) => {
  const leaves = await Leave.find({ user: req.user.userId }).sort({ createdAt: -1 });
  res.json(leaves);
});

module.exports = router;