/**
 * Attendance Model for PulseTrack HR
 *
 * Tracks employee attendance records.
 * One attendance record per user per date (unique index enforced).
 *
 * Fields:
 * - user: Reference to User model
 * - date: Attendance date (YYYY-MM-DD format)
 * - checkIn: Check-in time (HH:MM format or Date)
 * - checkOut: Check-out time (HH:MM format or Date)
 * - totalHours: Calculated total hours (2 decimal places)
 * - status: Present/Late/Absent/Half-day/Leave
 * - remark: Additional notes/comments
 * - createdAt/updatedAt: Timestamps
 */

const mongoose = require('mongoose');
const moment = require('moment'); // For time manipulation

// --- Schema Definition ---
const attendanceSchema = new mongoose.Schema({
user: {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'User',
  required: [true, 'User reference is required']
},
  date: {
    type: String,
    required: [true, 'Attendance date is required'],
    validate: {
      validator: function (v) {
        // Validate YYYY-MM-DD format
        return /^\d{4}-\d{2}-\d{2}$/.test(v);
      },
      message: 'Date must be in YYYY-MM-DD format',
    },
  },
  checkIn: {
    type: String,
    default: null,
    validate: {
      validator: function (v) {
        if (!v) return true; // Optional field
        // Validate HH:MM format
        return /^([01]\d|2[0-3]):([0-5]\d)$/.test(v);
      },
      message: 'Check-in time must be in HH:MM format',
    },
  },
  checkOut: {
    type: String,
    default: null,
    validate: {
      validator: function (v) {
        if (!v) return true; // Optional field
        // Validate HH:MM format
        return /^([01]\d|2[0-3]):([0-5]\d)$/.test(v);
      },
      message: 'Check-out time must be in HH:MM format',
    },
  },
  totalHours: {
    type: Number,
    min: [0, 'Total hours cannot be negative'],
    default: 0,
  },
  status: {
    type: String,
    enum: ['present', 'late', 'absent', 'half-day', 'leave'],
    default: 'present',
  },
  remark: {
    type: String,
    trim: true,
    maxlength: [200, 'Remark must not exceed 200 characters'],
  },
}, {
  timestamps: true,
  _id: false, // We'll use compound key (user, date) instead of auto _id
});

// --- Compound Index: One attendance per user per date ---
// This enforces the business rule: "One attendance per user per date"
attendanceSchema.index({ user: 1, date: 1 }, { unique: true });

// --- Instance Method: Calculate Total Hours ---
/**
 * Calculates total hours between check-in and check-out.
 * Updates the totalHours field and determines status based on business rules:
 * - Check-in after 09:15:00 => status "late"
 * - Check-out: totalHours = (checkOut - checkIn) in hours (2 decimals)
 * - If totalHours < 4 => status "half-day"
 *
 * @returns {Promise<Object>} - Updated attendance document
 */
attendanceSchema.methods.calculateTotalHours = async function () {
  if (!this.checkIn || !this.checkOut) {
    this.totalHours = 0;
    this.status = 'absent';
    return this.save();
  }

  try {
    // Parse check-in and check-out times
    const checkInTime = moment(this.checkIn, 'HH:mm');
    const checkOutTime = moment(this.checkOut, 'HH:mm');

    if (!checkInTime.isValid() || !checkOutTime.isValid()) {
      this.totalHours = 0;
      this.status = 'absent';
      return this.save();
    }

    // Calculate difference in minutes
    const diffMinutes = checkOutTime.diff(checkInTime, 'minutes');

    // If check-out is before check-in (overnight or error), set to 0
    const totalMinutes = diffMinutes > 0 ? diffMinutes : 0;

    // Convert to hours with 2 decimal places
    this.totalHours = Math.round((totalMinutes / 60) * 100) / 100;

    // Determine status based on business rules
    // 1. Check if late: check-in after 09:15:00
    const lateThreshold = moment('09:15', 'HH:mm');
    const isLate = checkInTime.isAfter(lateThreshold);

    // 2. Check if half-day: totalHours < 4
    const isHalfDay = this.totalHours < 4 && this.totalHours > 0;

    // Assign status (priority: half-day > late > present > absent)
    if (isHalfDay) {
      this.status = 'half-day';
    } else if (isLate) {
      this.status = 'late';
    } else if (this.totalHours > 0) {
      this.status = 'present';
    } else {
      this.status = 'absent';
    }

    return this.save();
  } catch (error) {
    console.error('❌ Error calculating total hours:', error);
    this.totalHours = 0;
    this.status = 'absent';
    return this.save();
  }
};

// --- Static Method: Record Check-In ---
/**
 * Records a check-in for a user on a specific date.
 * If an attendance record exists, it updates checkIn.
 * If no record exists, it creates a new one.
 *
 * @param {string} userId - User ID
 * @param {string} date - Date in YYYY-MM-DD format
 * @param {string} checkInTime - Check-in time in HH:MM format
 * @returns {Promise<mongoose.Document>} - Saved attendance document
 */
attendanceSchema.statics.recordCheckIn = async function (userId, date, checkInTime) {
  const dateFormat = moment(date, 'YYYY-MM-DD');
  if (!dateFormat.isValid()) {
    throw new Error('Invalid date format. Use YYYY-MM-DD');
  }

  // Try to find existing record for this user+date
  let attendance = await this.findOne({ user: userId, date: dateFormat.format() });

  if (attendance) {
    // Update existing record's checkIn
    attendance.checkIn = checkInTime;
    return attendance.save();
  } else {
    // Create new record
    attendance = new this({
      user: userId,
      date: dateFormat.format(),
      checkIn: checkInTime,
    });
    return attendance.save();
  }
};

// --- Static Method: Record Check-Out ---
/**
 * Records a check-out for a user on a specific date and calculates total hours.
 *
 * @param {string} userId - User ID
 * @param {string} date - Date in YYYY-MM-DD format
 * @param {string} checkOutTime - Check-out time in HH:MM format
 * @returns {Promise<mongoose.Document>} - Saved attendance document with calculated hours
 */
attendanceSchema.statics.recordCheckOut = async function (userId, date, checkOutTime) {
  const dateFormat = moment(date, 'YYYY-MM-DD');
  if (!dateFormat.isValid()) {
    throw new Error('Invalid date format. Use YYYY-MM-DD');
  }

  // Find existing record for this user+date
  const attendance = await this.findOne({ user: userId, date: dateFormat.format() });

  if (!attendance) {
    throw new Error('No attendance record found for this user and date. Check-in first.');
  }

  // Update check-out time
  attendance.checkOut = checkOutTime;

  // Calculate total hours and update status
  return attendance.calculateTotalHours();
};

// --- Static Method: Get Attendance Records ---
/**
 * Retrieves attendance records with optional filtering.
 *
 * @param {Object} filter - Mongoose filter criteria
 * @param {Object} options - Query options (limit, skip, sort)
 * @returns {Promise<Array>} - Array of attendance documents
 */
attendanceSchema.statics.getAttendanceRecords = async function (filter = {}, options = {}) {
  return this.find(filter)
    .populate('user', 'name employeeId role department') // Populate user info
    .sort({ date: -1 }) // Most recent first
    .limit(options.limit || 50)
    .skip(options.skip || 0);
};

// --- Static Method: Get Today's Attendance ---
/**
 * Gets today's attendance records for all users or filtered users.
 *
 * @param {Object} filter - Optional filter (e.g., { department: 'Engineering' })
 * @returns {Promise<Array>} - Array of today's attendance records
 */
attendanceSchema.statics.getTodayAttendance = async function (filter = {}) {
  const today = moment().format('YYYY-MM-DD');
  return this.find({
    ...filter,
    date: today,
  })
    .populate('user', 'name employeeId role department')
    .sort({ 'user.department': 1, 'user.name': 1 });
};

// --- Static Method: Get Monthly Stats ---
/**
 * Gets monthly attendance statistics for a user.
 *
 * @param {string} userId - User ID
 * @param {string} yearMonth - Year and month in YYYY-MM format
 * @returns {Promise<Object>} - Monthly statistics
 */
attendanceSchema.statics.getMonthlyStats = async function (userId, yearMonth) {
  const startDate = moment(yearMonth, 'YYYY-MM').startOf('month').format('YYYY-MM-DD');
  const endDate = moment(yearMonth, 'YYYY-MM').endOf('month').format('YYYY-MM-DD');

  const records = await this.find({
    user: userId,
    date: { $gte: startDate, $lte: endDate },
  });

  const totalDays = records.length;
  const presentDays = records.filter(r => r.status === 'present').length;
  const lateDays = records.filter(r => r.status === 'late').length;
  const halfDayRecords = records.filter(r => r.status === 'half-day');
  const absentDays = records.filter(r => r.status === 'absent').length;
  const leaveDays = records.filter(r => r.status === 'leave').length;

  // Calculate total hours
  const totalHours = records.reduce((sum, r) => sum + (r.totalHours || 0), 0);

  // Calculate late minutes total
  const lateMinutes = records
    .filter(r => r.status === 'late')
    .reduce((sum, r) => {
      const checkIn = moment(r.checkIn, 'HH:mm');
      const lateThreshold = moment('09:15', 'HH:mm');
      if (checkIn.isAfter(lateThreshold)) {
        const lateMins = checkIn.diff(lateThreshold, 'minutes');
        return sum + lateMins;
      }
      return sum;
    }, 0);

  return {
    totalDays,
    presentDays,
    lateDays,
    halfDay: halfDayRecords.length,
    absentDays,
    leaveDays,
    totalHours,
    lateMinutes: Math.round((lateMinutes / 60) * 100) / 100,
  };
};

// --- Method: Get Status Badge Class ---
/**
 * Returns CSS class for status badge styling.
 * Useful for frontend display.
 *
 * @returns {string} - CSS class name
 */
attendanceSchema.methods.getStatusBadgeClass = function () {
  const classes = {
    present: 'badge-present',
    late: 'badge-late',
    absent: 'badge-absent',
    'half-day': 'badge-half-day',
    leave: 'badge-leave',
  };
  return classes[this.status] || 'badge-present';
};

// --- Model Export ---
const Attendance = mongoose.model('Attendance', attendanceSchema);

module.exports = Attendance;