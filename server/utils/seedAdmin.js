const User = require('../models/User');

/**
 * Idempotently seeds the default admin user when ADMIN_EMAIL and ADMIN_PASSWORD
 * are provided in environment variables.
 */
async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    return null;
  }

  if (password.length < 6) {
    throw new Error('ADMIN_PASSWORD must be at least 6 characters');
  }

  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save();
    }
    return existing;
  }

  const adminUser = await User.create({
    name: (process.env.ADMIN_NAME || 'StockSmart Admin').trim(),
    shopName: (process.env.ADMIN_SHOP_NAME || 'StockSmart HQ').trim(),
    email,
    password,
    role: 'admin',
  });

  return adminUser;
}

module.exports = {
  seedAdmin,
};
