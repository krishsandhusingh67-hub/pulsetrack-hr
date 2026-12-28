/**
 * Database Configuration for PulseTrack HR
 */

require('dotenv').config();
const mongoose = require('mongoose');

/**
 * Connects to MongoDB using the URI from environment variables.
 */
const connectDB = async () => {
  try {
    // Fallback check taaki debug aasan ho
    const uri = process.env.MONGO_URI;

    if (!uri) {
      console.error('❌ MONGO_URI is undefined! Check your .env file.');
      process.exit(1);
    }

    const conn = await mongoose.connect(uri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log(`📊 MongoDB Connected: ${conn.connection.host}`);
    console.log(`📡 Connection: ${conn.connection.name}`);
    console.log(`🟢 MongoDB connection state: ${mongoose.connection.readyState}`);

    mongoose.connection.on('error', err => {
      console.error('📡 MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('📡 MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('📡 MongoDB reconnected');
    });

    return conn;
  } catch (error) {
    console.error(`❌ MongoDB connection error: ${error.message}`);
    console.error('💡 Make sure MongoDB is running and MONGO_URI is correct.');
    process.exit(1);
  }
};

process.on('SIGTERM', async () => {
  try {
    await mongoose.connection.close();
    console.log('📡 MongoDB connection closed through app termination');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error closing MongoDB connection:', err.message);
    process.exit(1);
  }
});

process.on('SIGINT', async () => {
  try {
    await mongoose.connection.close();
    console.log('📡 MongoDB connection closed through app termination');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error closing MongoDB connection:', err.message);
    process.exit(1);
  }
});

module.exports = connectDB;
