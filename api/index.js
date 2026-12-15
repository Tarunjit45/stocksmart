const app = require('../server/app');
const { connectDB, isDbConnected } = require('../server/config/db');
const { seedAdmin } = require('../server/utils/seedAdmin');

let initPromise = null;

async function ensureReady() {
  if (isDbConnected()) {
    return;
  }
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB(process.env.MONGODB_URI);
      await seedAdmin().catch((err) => {
        console.error('Admin seed skipped:', err.message);
      });
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

module.exports = async (req, res) => {
  try {
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Server configuration error: JWT_SECRET is not configured',
      });
    }
    if (!process.env.MONGODB_URI) {
      return res.status(500).json({
        success: false,
        message: 'Server configuration error: MONGODB_URI is not configured',
      });
    }
    await ensureReady();
    return app(req, res);
  } catch (err) {
    console.error('Serverless request error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Database connection error',
    });
  }
};
