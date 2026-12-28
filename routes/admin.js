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
const router = express.Router();
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const User = require('../models/User');
const { verifyToken, isAdmin } = require('../middleware/auth');

// --- Protected Middleware for Admin Routes ---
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

// --- Get Dashboard Stats ---
/**
 * GET /api/admin/dashboard/stats
 * Returns admin dashboard statistics:
 * - total employees
 * - present today
 * - on leave
 * - absent
 * - pending leaves
 */
router.get('/dashboard/stats', withAuth, isAdmin, async (req, res) => {
  try {
    const today = moment().format('YYYY-MM-DD');

    // Total employees
    const totalEmployees = await User.countDocuments({ status: 'active' });

    // Today's attendance stats
    const todayAttendance = await Attendance.find({ date: today })
      .populate('user', 'name role department');

    const presentToday = todayAttendance.filter(r => r.status === 'present').length;
    const lateToday = todayAttendance.filter(r => r.status === 'late').length;
    const halfDayToday = todayAttendance.filter(r => r.status === 'half-day').length;
    const absentToday = todayAttendance.filter(r => r.status === 'absent').length;
    const onLeaveToday = todayAttendance.filter(r => r.status === 'leave').length;

    // Pending leaves
    const pendingLeaves = await Leave.countDocuments({ status: 'pending' });

    // On leave (approved leaves starting or ending today, or currently on leave)
    // Simple count of approved leaves where dates include today
    const onLeaveCount = await Leave.countDocuments({
      status: 'approved',
      fromDate: { $lte: today },
      toDate: { $gte: today },
    });

    return res.json({
      success: true,
      stats: {
        totalEmployees,
        presentToday,
        late: lateToday,
        halfDay: halfDayToday,
        absent: absentToday,
        onLeave: onLeaveCount,
        pendingLeaves,
      },
    });
  } catch (error) {
    console.error('❌ Get dashboard stats error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error fetching dashboard statistics',
    });
  }
});

// --- Get All Attendance Records (Admin Management) ---
/**
 * GET /api/admin/attendance
 * Admin gets all attendance records with filtering.
 * Query params: date, status, department, employeeId
 */
router.get('/attendance', withAuth, isAdmin, async (req, res) => {
  try {
    let filter = {};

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

    // Filter by employee ID
    if (req.query.employeeId) {
      filter['user.employeeId'] = req.query.employeeId;
    }

    // Get records with population
    const records = await Attendance.getAttendanceRecords(filter, {
      limit: Number(req.query.limit) || 50,
    });

    // Get total count
    const total = await Attendance.countDocuments(filter);

    return res.json({
      success: true,
      total,
      records,
    });
  } catch (error) {
    console.error('❌ Get admin attendance error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error fetching attendance records',
    });
  }
});

// --- Get Department Attendance Summary (Admin) ---
/**
 * GET /api/admin/attendance/department-summary
 * Gets attendance summary grouped by department for admin.
 */
router.get('/attendance/department-summary', withAuth, isAdmin, async (req, res) => {
  try {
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
    console.error('❌ Get admin department summary error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error fetching department summary',
    });
  }
});

// --- Get Leave Requests (Admin) ---
/**
 * GET /api/admin/leaves
 * Admin gets all leave requests with optional filtering.
 * Query params: status, leaveType
 */
router.get('/leaves', withAuth, isAdmin, async (req, res) => {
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
    console.error('❌ Get admin leaves error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error fetching leave requests',
    });
  }
});

// --- Search Employees (Admin) ---
/**
 * GET /api/admin/employees
 * Admin searches for employees.
 * Query params: name, department, designation
 */
router.get('/employees', withAuth, isAdmin, async (req, res) => {
  try {
    const { name, department, designation } = req.query;
    let filter = { status: 'active' };

    if (name) {
      filter.name = { $regex: name, $options: 'i' };
    }

    if (department) {
      filter.department = department;
    }

    if (designation) {
      filter.designation = { $regex: designation, $options: 'i' };
    }

    const employees = await User.find(filter)
      .select('employeeId name email role department designation phone joinDate')
      .sort({ name: 1 });

    const total = await User.countDocuments(filter);

    return res.json({
      success: true,
      total,
      employees,
    });
  } catch (error) {
    console.error('❌ Search employees error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Error searching employees',
    });
  }
});

module.exports = router;