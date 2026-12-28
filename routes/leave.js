/**
 * Leave API Routes for PulseTrack HR
 *
 * Handles leave request submissions, admin approval/rejection,
 * and leave history queries.
 */

const express = require('express');
const router = express.Router();
const Leave = require('../models/Leave');
const User = require('../models/User');
const { verifyToken, isEmployee, isAdmin } = require('../middleware/auth');

// --- Protected Middleware for Routes ---
const withAuth = async (req, res, next) => {
  try {
    if (req.user) {
      return next();
    }

    const token = req.cookies?.token;
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production-2026');
    req.user = await User.findById(decoded.userId).select('-password');

    if (!req.user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    next();
  } catch (error) {
    console.error('❌ Auth middleware error:', error.message);
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
    });
  }
};

// --- Submit Leave Request (Employee) ---
/**
 * POST /api/leave/request
 * Employees submit a new leave request.
 * Requires authentication as employee.
 *
 * Body: {
 *   leaveType: "casual|sick|paid|unpaid",
 *   fromDate: "YYYY-MM-DD",
 *   toDate: "YYYY-MM-DD",
 *   reason: "string"
 * }
 */
router.post('/request', withAuth, isEmployee, async (req, res) => {
  try {
    const { leaveType, fromDate, toDate, reason } = req.body;
    const userId = req.user._id;

    if (!leaveType || !fromDate || !toDate || !reason) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required: leaveType, fromDate, toDate, reason',
      });
    }

    const leave = await Leave.submitLeaveRequest(userId, {
      leaveType,
      fromDate,
      toDate,
      reason,
    });

    return res.json({
      success: true,
      message: 'Leave request submitted successfully',
      leave: {
        id: leave._id,
        leaveType: leave.leaveType,
        fromDate: leave.fromDate,
        toDate: leave.toDate,
        status: leave.status,
        reason: leave.reason,
      },
    });
  } catch (error) {
    console.error('❌ Submit leave request error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error submitting leave request',
    });
  }
});

// --- Get Pending Leave Requests (Admin) ---
/**
 * GET /api/leave/pending
 * Admin retrieves all pending leave requests.
 */
router.get('/pending', withAuth, isAdmin, async (req, res) => {
  try {
    const pendingLeaves = await Leave.getByStatus('pending');

    return res.json({
      success: true,
      count: pendingLeaves.length,
      leaves: pendingLeaves,
    });
  } catch (error) {
    console.error('❌ Get pending leaves error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error fetching pending leave requests',
    });
  }
});

// --- Get All Leave Requests (Admin with filters) ---
/**
 * GET /api/leave/all
 * Admin retrieves leave requests with optional filtering.
 * Query params: status, leaveType, userId
 */
router.get('/all', withAuth, isAdmin, async (req, res) => {
  try {
    const { status, leaveType } = req.query;

    let filter = {};

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (leaveType) {
      filter.leaveType = leaveType;
    }

    const leaves = await Leave.find(filter)
      .populate('user', 'name employeeId role department')
      .sort({ createdAt: -1 });

    const total = await Leave.countDocuments(filter);

    return res.json({
      success: true,
      total,
      leaves,
    });
  } catch (error) {
    console.error('❌ Get all leaves error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error fetching leave requests',
    });
  }
});

// --- Get User's Leave History ---
/**
 * GET /api/leave/history
 * Employee retrieves their own leave history.
 */
router.get('/history', withAuth, isEmployee, async (req, res) => {
  try {
    const userId = req.user._id;

    const leaves = await Leave.getUserLeaveHistory(userId);

    return res.json({
      success: true,
      count: leaves.length,
      leaves,
    });
  } catch (error) {
    console.error('❌ Get leave history error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error fetching leave history',
    });
  }
});

// --- Admin: Approve Leave Request ---
/**
 * PUT /api/leave/approve/:leaveId
 * Admin approves a leave request with optional remark.
 */
router.put('/approve/:leaveId', withAuth, isAdmin, async (req, res) => {
  try {
    const { leaveId } = req.params;
    const { adminRemark } = req.body;

    const leave = await Leave.approveLeave(leaveId, adminRemark);

    return res.json({
      success: true,
      message: 'Leave request approved',
      leave: {
        id: leave._id,
        leaveType: leave.leaveType,
        fromDate: leave.fromDate,
        toDate: leave.toDate,
        status: leave.status,
        adminRemark: leave.adminRemark,
      },
    });
  } catch (error) {
    console.error('❌ Approve leave error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error approving leave request',
    });
  }
});

// --- Admin: Reject Leave Request ---
/**
 * PUT /api/leave/reject/:leaveId
 * Admin rejects a leave request with remark.
 */
router.put('/reject/:leaveId', withAuth, isAdmin, async (req, res) => {
  try {
    const { leaveId } = req.params;
    const { adminRemark } = req.body;

    const leave = await Leave.rejectLeave(leaveId, adminRemark);

    return res.json({
      success: true,
      message: 'Leave request rejected',
      leave: {
        id: leave._id,
        leaveType: leave.leaveType,
        fromDate: leave.fromDate,
        toDate: leave.toDate,
        status: leave.status,
        adminRemark: leave.adminRemark,
      },
    });
  } catch (error) {
    console.error('❌ Reject leave error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error rejecting leave request',
    });
  }
});

module.exports = router;