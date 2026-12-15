require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const { seedAdmin } = require('../utils/seedAdmin');

async function run() {
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    console.error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in server/.env');
    process.exit(1);
  }

  await connectDB();
  const admin = await seedAdmin();
  console.log(`Admin user ready: ${admin.email} (role: ${admin.role})`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Failed to seed admin user:', err.message);
  process.exit(1);
});
