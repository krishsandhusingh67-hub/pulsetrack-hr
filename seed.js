/**
 * Seed Script for PulseTrack HR
 *
 * Creates sample users, attendance records, and leave requests
 * for development and testing purposes.
 *
 * Run with: node seed.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Attendance = require('./models/Attendance');
const Leave = require('./models/Leave');
const moment = require('moment');

async function seedDatabase() {
  try {
    console.log('🌱 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB connected');

    await User.deleteMany({});
    await Attendance.deleteMany({});
    await Leave.deleteMany({});
    console.log('🧹 Cleared existing data');

    console.log('👥 Creating sample users...');
    const adminUser = new User({
      employeeId: 'ADM001',
      name: 'Sarah Chen',
      email: 'sarah@company.com',
      password: 'admin123',
      role: 'admin',
      department: 'Human Resources',
      designation: 'HR Manager',
      phone: '+1-555-0101',
      status: 'active',
    });
    await adminUser.save();
    console.log('  ✓ Created admin: Sarah Chen (ADM001)');

    const employees = [
      { employeeId: 'EMP001', name: 'John Doe', email: 'john.doe@company.com', password: 'emp123', role: 'employee', department: 'Engineering', designation: 'Software Engineer', phone: '+1-555-0102', status: 'active' },
      { employeeId: 'EMP002', name: 'Jane Smith', email: 'jane.smith@company.com', password: 'emp123', role: 'employee', department: 'Engineering', designation: 'Frontend Developer', phone: '+1-555-0103', status: 'active' },
      { employeeId: 'EMP003', name: 'Michael Brown', email: 'michael.brown@company.com', password: 'emp123', role: 'employee', department: 'Marketing', designation: 'Marketing Specialist', phone: '+1-555-0104', status: 'active' },
      { employeeId: 'EMP004', name: 'Emily Johnson', email: 'emily.johnson@company.com', password: 'emp123', role: 'employee', department: 'Marketing', designation: 'Content Writer', phone: '+1-555-0105', status: 'active' },
      { employeeId: 'EMP005', name: 'David Wilson', email: 'david.wilson@company.com', password: 'emp123', role: 'employee', department: 'Finance', designation: 'Accountant', phone: '+1-555-0106', status: 'active' },
      { employeeId: 'EMP006', name: 'Lisa Park', email: 'lisa.park@company.com', password: 'emp123', role: 'employee', department: 'Engineering', designation: 'QA Engineer', phone: '+1-555-0107', status: 'active' },
      { employeeId: 'EMP007', name: 'Robert Taylor', email: 'robert.taylor@company.com', password: 'emp123', role: 'employee', department: 'HR', designation: 'Recruiter', phone: '+1-555-0108', status: 'active' },
      { employeeId: 'EMP008', name: 'Sarah Connor', email: 'sarah.connor@company.com', password: 'emp123', role: 'employee', department: 'Finance', designation: 'Financial Analyst', phone: '+1-555-0109', status: 'active' },
    ];

    const savedEmployees = [];
    for (const empData of employees) {
      const emp = new User(empData);
      await emp.save();
      savedEmployees.push(emp);
      console.log(`  ✓ Created employee: ${emp.name} (${emp.employeeId})`);
    }

    console.log('📊 Creating attendance records...');
    const today = moment();
    const attendanceRecords = [];
    for (let i = 0; i < 30; i++) {
      const date = today.clone().subtract(i, 'days').format('YYYY-MM-DD');
      for (const user of savedEmployees.slice(0, 4)) {
        let checkInHour = 8 + Math.floor(Math.random() * 2);
        let checkInMin = Math.floor(Math.random() * 60);
        let checkInTime = `${checkInHour.toString().padStart(2, '0')}:${checkInMin.toString().padStart(2, '0')}`;

        let checkOutHour = 17 + Math.floor(Math.random() * 2);
        let checkOutMin = Math.floor(Math.random() * 60);
        let checkOutTime = `${checkOutHour.toString().padStart(2, '0')}:${checkOutMin.toString().padStart(2, '0')}`;

        const isLate = Math.random() > 0.7;
        const isHalfDay = Math.random() > 0.8;

        if (isLate) {
          checkInTime = `09:${Math.floor(Math.random() * 30 + 30).toString().padStart(2, '0')}`;
        }
        if (isHalfDay) {
          checkOutTime = `13:${Math.floor(Math.random() * 60).toString().padStart(2, '0')}`;
        }

        const checkIn = moment(checkInTime, 'HH:mm');
        const checkOut = moment(checkOutTime, 'HH:mm');
        const totalMinutes = checkOut.diff(checkIn, 'minutes');
        const totalHours = Math.max(Math.round((totalMinutes / 60) * 100) / 100, 0);

        let status = 'present';
        if (isHalfDay) status = 'half-day';
        else if (isLate) status = 'late';
        else if (totalHours < 4 && totalHours > 0) status = 'half-day';

        attendanceRecords.push({
          user: user._id, date, checkIn: checkInTime, checkOut: checkOutTime, totalHours, status,
          remark: isLate ? 'Arrived after 09:15' : null,
        });
      }
    }

    if (attendanceRecords.length > 0) {
      await Attendance.insertMany(attendanceRecords);
      console.log(`  ✓ Created ${attendanceRecords.length} attendance records`);
    }

    console.log('📝 Creating leave requests...');
    const leaveRequests = [
      { user: savedEmployees[0]._id, leaveType: 'casual', fromDate: '2026-01-15', toDate: '2026-01-17', reason: 'Personal family matters', status: 'pending' },
      { user: savedEmployees[1]._id, leaveType: 'sick', fromDate: '2026-02-10', toDate: '2026-02-12', reason: 'Flu and fever', status: 'approved', adminRemark: 'Approved - recover soon' },
      { user: savedEmployees[2]._id, leaveType: 'paid', fromDate: '2026-03-05', toDate: '2026-03-09', reason: 'Vacation trip', status: 'rejected', adminRemark: 'Denied - critical period' },
      { user: savedEmployees[3]._id, leaveType: 'casual', fromDate: '2026-04-01', toDate: '2026-04-03', reason: 'Family function', status: 'pending' },
      { user: savedEmployees[4]._id, leaveType: 'unpaid', fromDate: '2026-05-20', toDate: '2026-05-22', reason: 'Personal reasons', status: 'pending' },
      { user: savedEmployees[5]._id, leaveType: 'sick', fromDate: '2026-06-01', toDate: '2026-06-03', reason: 'Medical appointment', status: 'approved', adminRemark: 'Approved' },
    ];

    for (const leaveData of leaveRequests) {
      await new Leave(leaveData).save();
    }
    console.log(`  ✓ Created ${leaveRequests.length} leave requests`);
    console.log('\n🌱 Database seeded successfully!');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    await mongoose.disconnect();
    process.exit(1);
  }
}

seedDatabase();



