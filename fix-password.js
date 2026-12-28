require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    // Admin ka password update karo
    const adminHash = await bcrypt.hash('admin123', 12);
    const adminResult = await User.updateOne(
      { email: 'sarah@company.com' },
      { $set: { password: adminHash } }
    );
    console.log('Admin updated:', adminResult.modifiedCount);

    // Saare employees ka password update karo
    const empHash = await bcrypt.hash('emp123', 12);
    const empResult = await User.updateMany(
      { role: 'employee' },
      { $set: { password: empHash } }
    );
    console.log('Employees updated:', empResult.modifiedCount);

    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();