/**
 * Leave Model for PulseTrack HR
 *
 * Tracks employee leave requests and approvals.
 *
 * Fields:
 * - user: Reference to User model
 * - leaveType: Type of leave (casual, sick, paid, unpaid)
 * - fromDate: Start date (YYYY-MM-DD)
 * - toDate: End date (YYYY-MM-DD)
 * - reason: Brief reason for leave
 * - status: pending | approved | rejected
 * - adminRemark: Remark from admin (for approved/rejected)
 * - createdAt: Timestamp when request was submitted
 */

const mongoose = require('mongoose');

const leaveSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },  // <-- YE COMMA ZAROORI HAI
  leaveType: {
    type: String,
    enum: ['casual', 'sick', 'paid', 'unpaid'],
    required: [true, 'Leave type is required']
  },  // <-- YE COMMA BHI
  fromDate: {
    type: String,
    required: [true, 'From date is required']
  },  // <-- YE COMMA BHI
  toDate: {
    type: String,
    required: [true, 'To date is required']
  },
  reason: {
    type: String,
    required: [true, 'Reason is required']
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  adminRemark: {
    type: String,
    default: ''
  }
}, { timestamps: true });
// --- Index: Queries by status and user ---
leaveSchema.index({ status: 1, user: 1 });
leaveSchema.index({ user: 1, status: 1 });

// --- Static Method: Submit Leave Request ---
/**
 * Submits a new leave request for a user.
 *
 * @param {string} userId - User ID
 * @param {Object} leaveData - Leave request data
 * @param {string} leaveData.leaveType - Type of leave
 * @param {string} leaveData.fromDate - Start date YYYY-MM-DD
 * @param {string} leaveData.toDate - End date YYYY-MM-DD
 * @param {string} leaveData.reason - Reason for leave
 * @returns {Promise<mongoose.Document>} - Saved leave document
 */
leaveSchema.statics.submitLeaveRequest = async function (userId, leaveData) {
  const { leaveType, fromDate, toDate, reason } = leaveData;

  // Validate date format
  const fromValid = /^\d{4}-\d{2}-\d{2}$/.test(fromDate);
  const toValid = /^\d{4}-\d{2}-\d{2}$/.test(toDate);

  if (!fromValid || !toValid) {
    throw new Error('Dates must be in YYYY-MM-DD format');
  }

  // Validate fromDate is before toDate
  const from = moment(fromDate, 'YYYY-MM-DD');
  const to = moment(toDate, 'YYYY-MM-DD');

  if (!from.isValid() || !to.isValid()) {
    throw new Error('Invalid date format');
  }

  if (from.isAfter(to)) {
    throw new Error('From date must be before To date');
  }

  // Check for overlapping leave requests for the same user
  const overlapping = await this.findOne({
    user: userId,
    status: 'pending',
    $or: [
      { fromDate: { $gte: fromDate, $lte: toDate } },
      { toDate: { $gte: fromDate, $lte: toDate } },
      { fromDate: { $lte: fromDate }, toDate: { $gte: toDate } },
    ],
  });

  if (overlapping) {
    throw new Error('There is an overlapping pending leave request for the same period');
  }

  // Create new leave request
  const leave = new this({
    user: userId,
    leaveType,
    fromDate,
    toDate,
    reason,
  });

  return leave.save();
};

// --- Static Method: Approve Leave Request ---
/**
 * Approves a leave request by an admin.
 *
 * @param {string} leaveId - Leave request ID
 * @param {string} adminRemark - Remark from admin (optional)
 * @returns {Promise<mongoose.Document>} - Updated leave document
 */
leaveSchema.statics.approveLeave = async function (leaveId, adminRemark) {
  const leave = await this.findByIdAndUpdate(
    leaveId,
    {
      status: 'approved',
      adminRemark,
      approvedAt: new Date(),
    },
    { new: true, runValidators: true }
  );

  if (!leave) {
    throw new Error('Leave request not found');
  }

  return leave;
};

// --- Static Method: Reject Leave Request ---
/**
 * Rejects a leave request by an admin.
 *
 * @param {string} leaveId - Leave request ID
 * @param {string} adminRemark - Reason for rejection
 * @returns {Promise<mongoose.Document>} - Updated leave document
 */
leaveSchema.statics.rejectLeave = async function (leaveId, adminRemark) {
  const leave = await this.findByIdAndUpdate(
    leaveId,
    {
      status: 'rejected',
      adminRemark,
      rejectedAt: new Date(),
    },
    { new: true, runValidators: true }
  );

  if (!leave) {
    throw new Error('Leave request not found');
  }

  return leave;
};

// --- Static Method: Get Leave Requests by Status ---
/**
 * Retrieves leave requests filtered by status.
 *
 * @param {string} status - Filter by 'pending', 'approved', or 'rejected'
 * @param {Object} filter - Additional filter criteria (e.g., { user: userId })
 * @returns {Promise<Array>} - Array of leave requests
 */
leaveSchema.statics.getByStatus = async function (status, filter = {}) {
  return this.find({ ...filter, status })
    .populate('user', 'name employeeId role department')
    .sort({ createdAt: -1 });
};

// --- Static Method: Get User's Leave History ---
/**
 * Gets all leave requests for a specific user.
 *
 * @param {string} userId - User ID
 * @param {Object} options - Query options
 * @returns {Promise<Array>} - Array of leave requests
 */
leaveSchema.statics.getUserLeaveHistory = async function (userId, options = {}) {
  return this.find({ user: userId })
    .populate('user', 'name employeeId role department')
    .sort({ createdAt: -1 })
    .limit(options.limit || 50);
};

// --- Method: Get Duration in Days ---
/**
 * Calculates the number of days for this leave request.
 * Includes both start and end dates.
 *
 * @returns {number} - Number of leave days
 */
leaveSchema.methods.getDurationInDays = function () {
  const from = moment(this.fromDate, 'YYYY-MM-DD');
  const to = moment(this.toDate, 'YYYY-MM-DD');

  if (!from.isValid() || !to.isValid()) {
    return 0;
  }

  // Days inclusive of both start and end date
  const duration = to.diff(from, 'days') + 1;
  return Math.max(duration, 0);
};

// --- Method: Is Leave Approved ---
/**
 * Checks if this leave request is approved.
 *
 * @returns {boolean} - True if approved, false otherwise
 */
leaveSchema.methods.isApproved = function () {
  return this.status === 'approved';
};

// --- Method: Is Leave Pending ---
/**
 * Checks if this leave request is pending.
 *
 * @returns {boolean} - True if pending, false otherwise
 */
leaveSchema.methods.isPending = function () {
  return this.status === 'pending';
};

// --- Method: Is Leave Rejected ---
/**
 * Checks if this leave request is rejected.
 *
 * @returns {boolean} - True if rejected, false otherwise
 */
leaveSchema.methods.isRejected = function () {
  return this.status === 'rejected';
};

// --- Method: Get Status Badge Class ---
/**
 * Returns CSS class for status badge styling.
 *
 * @returns {string} - CSS class name
 */
leaveSchema.methods.getStatusBadgeClass = function () {
  const classes = {
    pending: 'badge-pending',
    approved: 'badge-approved',
    rejected: 'badge-rejected',
  };
  return classes[this.status] || 'badge-pending';
};

// --- Method: Get Leave Type Display Name ---
/**
 * Returns a user-friendly display name for the leave type.
 *
 * @returns {string} - Display name
 */
leaveSchema.methods.getLeaveTypeDisplay = function () {
  const types = {
    casual: 'Casual Leave',
    sick: 'Sick Leave',
    paid: 'Paid Leave',
    unpaid: 'Unpaid Leave',
  };
  return types[this.leaveType] || this.leaveType;
};

// --- Model Export ---
const Leave = mongoose.model('Leave', leaveSchema);

module.exports = Leave;