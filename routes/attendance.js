/**
 * Attendance API Routes for PulseTrack HR
 *
 * Handles check-in/check-out operations, attendance queries,
 * and monthly statistics for employees and admins.
 */

const express = require('express');
const router = express.Router();
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const { verifyToken, isEmployee, isAdmin } = require('../middleware/auth');

// --- Protected Middleware for Routes ---
/**
 * Ensures user is authenticated for attendance routes.
 * Attaches user from JWT to req.user if not already set.
 */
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

// --- Check-In Route ---
/**
 * POST /api/attendance/check-in
 * Records check-in for the authenticated user on current date.
 * If record exists, updates checkIn time.
 * If no record exists, creates new one.
 *
 * Body: { checkInTime: "HH:MM" } (optional - defaults to current time)
 */
router.post('/check-in', withAuth, async (req, res) => {
  try {
    const { checkInTime } = req.body;
    const userId = req.user._id;

    // Use current time if no check-in time provided
    let checkIn = checkInTime;
    if (!checkIn) {
      const now = new Date();
      checkIn = moment(now).format('HH:mm');
    }

    // Validate format
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(checkIn)) {
      return res.status(400).json({
        success: false,
        message: 'Check-in time must be in HH:MM format',
      });
    }

    // Record check-in
    const attendance = await Attendance.recordCheckIn(
      userId,
      moment().format('YYYY-MM-DD'),
      checkIn
    );

    // Calculate hours and update status
    await attendance.calculateTotalHours();

    return res.json({
      success: true,
      message: 'Check-in recorded successfully',
      attendance: {
        date: attendance.date,
        checkIn: attendance.checkIn,
        status: attendance.status,
        totalHours: attendance.totalHours,
      },
    });
  } catch (error) {
    console.error('❌ Check-in error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error recording check-in',
    });
  }
});

// --- Check-Out Route ---
/**
 * POST /api/attendance/check-out
 * Records check-out for the authenticated user on current date.
 * Calculates total hours and updates status.
 *
 * Body: { checkOutTime: "HH:MM" } (required)
 */
router.post('/check-out', withAuth, async (req, res) => {
  try {
    const { checkOutTime } = req.body;
    const userId = req.user._id;

    if (!checkOutTime) {
      return res.status(400).json({
        success: false,
        message: 'Check-out time is required',
      });
    }

    // Validate format
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(checkOutTime)) {
      return res.status(400).json({
        success: false,
        message: 'Check-out time must be in HH:MM format',
      });
    }

    // Record check-out and calculate hours
    const attendance = await Attendance.recordCheckOut(
      userId,
      moment().format('YYYY-MM-DD'),
      checkOutTime
    );

    return res.json({
      success: true,
      message: 'Check-out recorded successfully',
      attendance: {
        date: attendance.date,
        checkOut: attendance.checkOut,
        status: attendance.status,
        totalHours: attendance.totalHours,
      },
    });
  } catch (error) {
    console.error('❌ Check-out error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error recording check-out',
    });
  }
});

// --- Toggle Attendance (Check-in/Check-out) Route ---
/**
 * POST /api/attendance/toggle
 * Toggles between check-in and check-out for the user.
 * If no record exists for today => check-in
 * If record exists without checkOut => check-out
 * If record exists with checkOut => new day check-in
 *
 * Body: { checkInTime: "HH:MM", checkOutTime: "HH:MM" } (optional)
 */
router.post('/toggle', withAuth, async (req, res) => {
  try {
    const { checkInTime, checkOutTime } = req.body;
    const userId = req.user._id;
    const today = moment().format('YYYY-MM-DD');

    // Check if attendance record exists for today
    let attendance = await Attendance.findOne({ user: userId, date: today });

    if (!attendance) {
      // Create new record with check-in
      attendance = new Attendance({
        user: userId,
        date: today,
        checkIn: checkInTime || moment().format('HH:mm'),
      });
    } else if (!attendance.checkOut) {
      // Record exists, no check-out => check-out
      if (!checkOutTime) {
        return res.status(400).json({
          success: false,
          message: 'Check-out time is required',
        });
      }

      // Validate format
      if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(checkOutTime)) {
        return res.status(400).json({
          success: false,
          message: 'Check-out time must be in HH:MM format',
        });
      }

      attendance.checkOut = checkOutTime;
    } else {
      // Record exists with check-out => new day, start fresh with check-in
      attendance = new Attendance({
        user: userId,
        date: today,
        checkIn: checkInTime || moment().format('HH:mm'),
      });
    }

    await attendance.save();

    // Calculate hours and update status
    await attendance.calculateTotalHours();

    return res.json({
      success: true,
      message: attendance.checkOut ? 'Check-out recorded' : 'Check-in recorded',
      attendance: {
        date: attendance.date,
        checkIn: attendance.checkIn,
        checkOut: attendance.checkOut,
        status: attendance.status,
        totalHours: attendance.totalHours,
      },
    });
  } catch (error) {
    console.error('❌ Toggle attendance error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error toggling attendance',
    });
  }
});

// --- Get Today's Attendance ---
/**
 * GET /api/attendance/today
 * Gets today's attendance for the authenticated user.
 */
router.get('/today', withAuth, async (req, res) => {
  try {
    const userId = req.user._id;
    const today = moment().format('YYYY-MM-DD');

    const attendance = await Attendance.findOne({ user: userId, date: today })
      .populate('user', 'name employeeId role department');

    if (!attendance) {
      return res.json({
        success: true,
        message: 'No attendance record for today',
        attendance: null,
      });
    }

    return res.json({
      success: true,
      attendance: {
        date: attendance.date,
        checkIn: attendance.checkIn,
        checkOut: attendance.checkOut,
        totalHours: attendance.totalHours,
        status: attendance.status,
        remark: attendance.remark,
      },
    });
  } catch (error) {
    console.error('❌ Get today attendance error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error fetching today\'s attendance',
    });
  }
});

// --- Get Monthly Stats ---
/**
 * GET /api/attendance/monthly-stats
 * Gets monthly attendance statistics for the authenticated user.
 * Query param: month=YYYY-MM (defaults to current month)
 */
router.get('/monthly-stats', withAuth, async (req, res) => {
  try {
    const userId = req.user._id;
    const month = req.query.month || moment().format('YYYY-MM');

    const stats = await Attendance.getMonthlyStats(userId, month);

    return res.json({
      success: true,
      month,
      stats,
    });
  } catch (error) {
    console.error('❌ Get monthly stats error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error fetching monthly statistics',
    });
  }
});

// --- Get All Attendance Records (Admin only) ---
/**
 * GET /api/attendance/all
 * Gets all attendance records with optional filtering.
 * Admin can filter by date, status, department.
 * Employee sees only their own records.
 */
router.get('/all', withAuth, async (req, res) => {
  try {
    let filter = {};

    // Employee can only see their own records
    if (req.user.role === 'employee') {
      filter.user = req.user._id;
    }

    // Admin filters
    if (req.user.role === 'admin') {
      // Filter by date
      if (req.query.date) {
        const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date);
        if (dateValid) {
          filter.date = req.query.date;
        }
      }

      // Filter by status
      if (req.query.status && req.query.status !== 'all') {
        filter.status = req.query.status;
      }

      // Filter by department
      if (req.query.department) {
        filter['user.department'] = req.query.department;
      }
    }

    // Get attendance records
    const records = await Attendance.getAttendanceRecords(filter, {
      limit: Number(req.query.limit) || 100,
    });

    // Get total count
    const total = await Attendance.countDocuments(filter);

    return res.json({
      success: true,
      total,
      records,
    });
  } catch (error) {
    console.error('❌ Get all attendance error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error fetching attendance records',
    });
  }
});

// --- Get Department Attendance Summary ---
/**
 * GET /api/attendance/department-summary
 * Gets attendance summary grouped by department.
 * Admin only.
 */
router.get('/department-summary', withAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin access required',
      });
    }

    // Get all users to map departments
    const users = await User.find({}, 'department _id');

    // Build department map
    const deptMap = {};
    users.forEach(user => {
      if (!deptMap[user.department]) {
        deptMap[user.department] = [];
      }
      deptMap[user.department].push(user._id);
    });

    // Get today's attendance for each department
    const today = moment().format('YYYY-MM-DD');
    const attendanceRecords = await Attendance.find({
      date: today,
      user: { $in: Object.values(deptMap) },
    }).populate('user', 'name employeeId role department');

    // Group by department
    const summary = {};

    // Initialize all departments
    Object.keys(deptMap).forEach(dept => {
      summary[dept] = {
        totalEmployees: deptMap[dept].length,
        present: 0,
        late: 0,
        absent: 0,
        halfDay: 0,
        leave: 0,
      };
    });

    // Count attendance per department
    attendanceRecords.forEach(record => {
      const dept = record.user.department;
      if (summary[dept]) {
        summary[dept][record.status]++;
      }
    });

    return res.json({
      success: true,
      summary,
      generatedAt: new Date(),
    });
  } catch (error) {
    console.error('❌ Get department summary error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error fetching department summary',
    });
  }
});

module.exports = router;