require('dotenv').config();
const app = require('./app');
const { connectDB, supportsTransactions } = require('./config/db');
const { seedAdmin } = require('./utils/seedAdmin');

const PORT = process.env.PORT || 5000;

async function startServer() {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET must be set in environment variables');
    process.exit(1);
  }

  try {
    await connectDB();
    const admin = await seedAdmin();
    if (admin) {
      console.log(`Admin account ready: ${admin.email}`);
    }
    console.log(
      `MongoDB connected (transactions ${supportsTransactions() ? 'enabled (replica set)' : 'disabled (standalone fallback)'})`
    );
    app.listen(PORT, () => {
      console.log(`StockSmart server listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start StockSmart server:', err.message);
    process.exit(1);
  }
}

startServer();
