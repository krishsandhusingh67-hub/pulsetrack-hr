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
    required: [true, 'User reference is required']
  },
  leaveType: {
    type: String,
    enum: ['casual', 'sick', 'paid', 'unpaid'],
    required: [true, 'Leave type is required']
  },
  fromDate: { type: String, required: [true, 'From date is required'] },
  toDate: { type: String, required: [true, 'To date is required'] },
  reason: { type: String, required: [true, 'Reason is required'] },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  adminRemark: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('Leave', leaveSchema);