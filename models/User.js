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

// --- Schema Definition ---
const userSchema = new mongoose.Schema({
  employeeId: {
    type: String,
    required: [true, 'Employee ID is required'],
    unique: true,
    trim: true,
    minlength: [4, 'Employee ID must be at least 4 characters'],
    maxlength: [20, 'Employee ID must not exceed 20 characters'],
  },
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [50, 'Name must not exceed 50 characters'],
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
      'Please provide a valid email address',
    ],
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false, // Don't include password by default in queries
  },
  role: {
    type: String,
    enum: ['admin', 'employee'],
    default: 'employee',
    required: true,
  },
  department: {
    type: String,
    trim: true,
    maxlength: [50, 'Department must not exceed 50 characters'],
  },
  designation: {
    type: String,
    trim: true,
    maxlength: [50, 'Designation must not exceed 50 characters'],
  },
  phone: {
    type: String,
    trim: true,
    maxlength: [20, 'Phone must not exceed 20 characters'],
  },
  joinDate: {
    type: Date,
    default: Date.now,
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'on-leave'],
    default: 'active',
  },
}, {
  timestamps: true, // Automatically add createdAt and updatedAt
});

// --- Indexes for Performance ---
// Ensure unique index on email for fast login lookups
userSchema.index({ email: 1 }, { unique: true });
// Ensure unique index on employeeId for HR lookup
userSchema.index({ employeeId: 1 }, { unique: true });

// --- Instance Method: Compare Password ---
/**
 * Compares a candidate password with the hashed password.
 * @param {string} candidatePassword - Plain text password to check
 * @returns {Promise<boolean>} - True if password matches, false otherwise
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  try {
    const isMatch = await bcrypt.compare(candidatePassword, this.password);
    return isMatch;
  } catch (error) {
    throw error;
  }
};

// --- Static Method: Find User by Email ---
/**
 * Finds a user by email address (case-insensitive due to lowercase: true).
 * @param {string} email - Email address to search for
 * @returns {Promise<mongoose.Document>} - User document or null
 */
userSchema.statics.findByEmail = async function (email) {
  return this.findOne({ email: email.toLowerCase() });
};

// --- Static Method: Find User by Employee ID ---
/**
 * Finds a user by employee ID.
 * @param {string} employeeId - Employee ID to search for
 * @returns {Promise<mongoose.Document>} - User document or null
 */
userSchema.statics.findByEmployeeId = async function (employeeId) {
  return this.findOne({ employeeId });
};

// --- Pre-Save Hook: Hash Password Before Saving ---
/**
 * Runs before saving the user document. Hashes the password if it's modified.
 * This ensures passwords are always stored as bcrypt hashes.
 */
userSchema.pre('save', async function (next) {
  // Only hash the password if it's modified (or new)
  if (!this.isModified('password')) return next();

  try {
    const saltRound = Number(process.env.BCRYPT_SALT_ROUNDS) || 12;
    const hashedPassword = await bcrypt.hash(this.password, saltRound);
    this.password = hashedPassword;
    next();
  } catch (error) {
    next(error);
  }
});

// --- Method: Get Public Profile ---
/**
 * Returns a sanitized version of the user document (without password).
 * Useful for sending user data in API responses.
 * @returns {Object} - User object without sensitive password field
 */
userSchema.methods.getPublicProfile = function () {
  const user = this.toObject();
  delete user.password;
  delete user.__v; // Remove version key
  return user;
};

// --- Model Export ---
const User = mongoose.model('User', userSchema);

module.exports = User;