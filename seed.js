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

/**
 * Connect to MongoDB and seed data
 */
async function seedDatabase() {
  try {
    console.log('🌱 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB connected');

    // Clean existing data (comment out in production)
    await User.deleteMany({});
    await Attendance.deleteMany({});
    await Leave.deleteMany({});
    console.log('🧹 Cleared existing data');

    // 1. Create Sample Users
    console.log('👥 Creating sample users...');

    // Admin user
    const adminUser = new User({
      employeeId: 'ADM001',
      name: 'Sarah Chen',
      email: 'sarah@company.com',
        password: 'emp123',
      password: 'admin123',
      role: 'admin',
      department: 'Human Resources',
      designation: 'HR Manager',
      phone: '+1-555-0101',
      joinDate: new Date('2023-01-15'),
      status: 'active',
    });

    await adminUser.save();
    console.log('  ✓ Created admin: Sarah Chen (ADM001)');

    // Employee users
    const employees = [
      {
        employeeId: 'EMP001',
        name: 'John Doe',
        email: 'john.doe@company.com',
        password: 'emp123',
        role: 'employee',
        department: 'Engineering',
        designation: 'Software Engineer',
        phone: '+1-555-0102',
        joinDate: new Date('2024-03-01'),
        status: 'active',
      },
      {
        employeeId: 'EMP002',
        name: 'Jane Smith',
        email: 'jane.smith@company.com',
        password: 'emp123',
        role: 'employee',
        department: 'Engineering',
        designation: 'Frontend Developer',
        phone: '+1-555-0103',
        joinDate: new Date('2024-04-10'),
        status: 'active',
      },
      {
        employeeId: 'EMP003',
        name: 'Michael Brown',
        email: 'michael.brown@company.com',
        password: 'emp123',
        role: 'employee',
        department: 'Marketing',
        designation: 'Marketing Specialist',
        phone: '+1-555-0104',
        joinDate: new Date('2024-02-15'),
        status: 'active',
      },
      {
        employeeId: 'EMP004',
        name: 'Emily Johnson',
        email: 'emily.johnson@company.com',
        password: 'emp123',
        role: 'employee',
        department: 'Marketing',
        designation: 'Content Writer',
        phone: '+1-555-0105',
        joinDate: new Date('2024-01-20'),
        status: 'active',
      },
      {
        employeeId: 'EMP005',
        name: 'David Wilson',
        email: 'david.wilson@company.com',
        password: 'emp123',
        role: 'employee',
        department: 'Finance',
        designation: 'Accountant',
        phone: '+1-555-0106',
        joinDate: new Date('2024-05-01'),
        status: 'active',
      },
      {
        employeeId: 'EMP006',
        name: 'Lisa Park',
        email: 'lisa.park@company.com',
        password: 'emp123',
        role: 'employee',
        department: 'Engineering',
        designation: 'QA Engineer',
        phone: '+1-555-0107',
        joinDate: new Date('2024-06-15'),
        status: 'active',
      },
      {
        employeeId: 'EMP007',
        name: 'Robert Taylor',
        email: 'robert.taylor@company.com',
        password: 'emp123',
        role: 'employee',
        department: 'HR',
        designation: 'Recruiter',
        phone: '+1-555-0108',
        joinDate: new Date('2023-11-01'),
        status: 'active',
      },
      {
        employeeId: 'EMP008',
        name: 'Sarah Connor',
        email: 'sarah.connor@company.com',
        password: 'emp123',
        role: 'employee',
        department: 'Finance',
        designation: 'Financial Analyst',
        phone: '+1-555-0109',
        joinDate: new Date('2024-02-20'),
        status: 'active',
      },
    ];

    const savedEmployees = [];
    for (const empData of employees) {
      const emp = new User(empData);
      await emp.save();
      savedEmployees.push(emp);
      console.log(`  ✓ Created employee: ${emp.name} (${emp.employeeId})`);
    }

    // 2. Create Attendance Records
    console.log('📊 Creating attendance records...');

    // Get all users except admin
    const allUsers = [adminUser, ...savedEmployees].filter(
      (u, index) => index > 0 // Skip admin at index 0
    );

    // Generate attendance for the last 30 days
    const today = moment();
    const attendanceRecords = [];

    for (let i = 0; i < 30; i++) {
      const date = today.clone().subtract(i, 'days').format('YYYY-MM-DD');

      // Each employee has one attendance record per day
      for (const user of allUsers.slice(1, 5)) { // First 4 employees for demo
        // Random check-in time between 08:00 and 10:00
        const checkInHour = 8 + Math.floor(Math.random() * 2); // 8 or 9
        const checkInMin = Math.floor(Math.random() * 60); // 0-59
        let checkInTime = `${checkInHour.toString().padStart(2, '0')}:${checkInMin
          .toString()
          .padStart(2, '0')}`;

        // Check-out time depends on check-in
        // If check-in after 09:15 => late, otherwise present
        let checkOutHour = 17 + Math.floor(Math.random() * 2); // 17-18 or 18-19
        let checkOutMin = Math.floor(Math.random() * 60);
        let checkOutTime = `${checkOutHour
          .toString()
          .padStart(2, '0')}:${checkOutMin.toString().padStart(2, '0')}`;

        // Adjust check-out based on status
        const isLate = Math.random() > 0.7; // 30% chance of being late
        const isHalfDay = Math.random() > 0.8; // 20% chance of half-day

        if (isLate) {
          // Late check-in around 09:30-10:00
          checkInTime = `09:${Math.floor(Math.random() * 30 + 30).toString().padStart(2, '0')}`;
          checkOutTime = `${(17 + Math.floor(Math.random() * 2))
            .toString()
            .padStart(2, '0')}:${Math.floor(Math.random() * 60)
            .toString()
            .padStart(2, '0')}`;
        }

        if (isHalfDay) {
          // Half-day: check-out around 13:00
          checkOutTime = `13:${Math.floor(Math.random() * 60)
            .toString()
            .padStart(2, '0')}`;
        }

        // Calculate total hours
        const checkIn = moment(checkInTime, 'HH:mm');
        const checkOut = moment(checkOutTime, 'HH:mm');
        const totalMinutes = checkOut.diff(checkIn, 'minutes');
        const totalHours = Math.max(Math.round((totalMinutes / 60) * 100) / 100, 0);

        let status;
        if (isHalfDay) {
          status = 'half-day';
        } else if (isLate) {
          status = 'late';
        } else if (totalHours < 4 && totalHours > 0) {
          status = 'half-day';
        } else {
          status = 'present';
        }

        attendanceRecords.push({
          user: user._id,
          date,
          checkIn: checkInTime,
          checkOut: checkOutTime,
          totalHours,
          status,
          remark: isLate ? 'Arrived after 09:15' : null,
        });
      }
    }

    // Insert attendance records in batches
    if (attendanceRecords.length > 0) {
      await Attendance.insertMany(attendanceRecords);
      console.log(`  ✓ Created ${attendanceRecords.length} attendance records`);
    }

    // 3. Create Leave Requests
    console.log('📝 Creating leave requests...');

    const leaveRequests = [
      {
        user: savedEmployees[0]._id, // John Doe
        leaveType: 'casual',
        fromDate: '2026-01-15',
        toDate: '2026-01-17',
        reason: 'Personal family matters',
        status: 'pending',
      },
      {
        user: savedEmployees[1]._id, // Jane Smith
        leaveType: 'sick',
        fromDate: '2026-02-10',
        toDate: '2026-02-12',
        reason: 'Flu and fever',
        status: 'approved',
        adminRemark: 'Approved - recover soon',
      },
      {
        user: savedEmployees[2]._id, // Michael Brown
        leaveType: 'paid',
        fromDate: '2026-03-05',
        toDate: '2026-03-09',
        reason: 'Vacation trip',
        status: 'rejected',
        adminRemark: 'Denied - critical period',
      },
      {
        user: savedEmployees[3]._id, // Emily Johnson
        leaveType: 'casual',
        fromDate: '2026-04-01',
        toDate: '2026-04-03',
        reason: 'Family function',
        status: 'pending',
      },
      {
        user: savedEmployees[4]._id, // David Wilson
        leaveType: 'unpaid',
        fromDate: '2026-05-20',
        toDate: '2026-05-22',
        reason: 'Personal reasons',
        status: 'pending',
      },
      {
        user: savedEmployees[5]._id, // Lisa Park
        leaveType: 'sick',
        fromDate: '2026-06-01',
        toDate: '2026-06-03',
        reason: 'Medical appointment',
        status: 'approved',
        adminRemark: 'Approved - doctor\'s note submitted',
      },
    ];

    for (const leaveData of leaveRequests) {
      const leave = new Leave(leaveData);
      await leave.save();
      console.log(`  ✓ Created leave request: ${leaveData.user.toString().slice(-6)}... - ${leave.leaveType} (${leave.status})`);
    }

    console.log('\\n🌱 Database seeded successfully!');
    console.log('\\nSummary:');
    console.log(`  - 1 Admin user`);
    console.log(`  - ${savedEmployees.length} Employee users`);
    console.log(`  - ${attendanceRecords.length} Attendance records (30 days)`);
    console.log(`  - ${leaveRequests.length} Leave requests`);

    // Disconnect
    await mongoose.disconnect();
    console.log('\\n👋 Disconnected from MongoDB');

  } catch (error) {
    console.error('❌ Error seeding database:', error);
    await mongoose.disconnect();
    process.exit(1);
  }
}

// Run seed
seedDatabase();




