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

const attendanceSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  date: { type: String, required: true }, // YYYY-MM-DD
  checkIn: { type: String, default: null },
  checkOut: { type: String, default: null },
  totalHours: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['present', 'absent', 'late', 'half-day', 'leave'],
    default: 'present'
  },
  remark: { type: String, default: '' }
}, { timestamps: true });

attendanceSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);