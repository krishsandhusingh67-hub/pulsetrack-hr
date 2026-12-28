/**
 * User Model for PulseTrack HR
 *
 * Represents a user in the system - either an employee or an admin.
 * Uses bcryptjs for password hashing and Mongoose for schema validation.
 *
 * Fields:
 * - employeeId: Unique employee identification code
 * - name: Full name of the user
 * - email: Email address (unique, used for login)
 * - password: Hashed password (bcrypt)
 * - role: 'admin' or 'employee' - determines access level
 * - department: Department name (e.g., Engineering, HR, Marketing)
 * - designation: Job title/position
 * - phone: Contact phone number
 * - joinDate: Date when employee joined the company
 * - status: Active/Inactive status
 * - createdAt/updatedAt: Timestamps
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  employeeId: { type: String, unique: true, required: true, trim: true },
  name: { type: String, required: [true, 'Name is required'], trim: true },
  email: { type: String, required: [true, 'Email is required'], unique: true, lowercase: true, trim: true },
  password: { type: String, required: [true, 'Password is required'], minlength: 6 },
  role: { type: String, enum: ['admin', 'employee'], default: 'employee' },
  department: { type: String, default: 'General' },
  designation: { type: String, default: 'Employee' },
  phone: { type: String, default: '' },
  joinDate: { type: Date, default: Date.now },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { timestamps: true });

// Password hash before save
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const saltRound = Number(process.env.BCRYPT_SALT_ROUNDS) || 12;
  this.password = await bcrypt.hash(this.password, saltRound);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);