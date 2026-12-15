const mongoose = require('mongoose');

let cachedSupportsTransactions = null;

async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }

  const conn = await mongoose.connect(mongoUri);
  cachedSupportsTransactions = null;
  await detectTransactionSupport();
  return conn;
}

async function detectTransactionSupport() {
  if (cachedSupportsTransactions !== null) {
    return cachedSupportsTransactions;
  }
  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    cachedSupportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    cachedSupportsTransactions = false;
  }
  return cachedSupportsTransactions;
}

function supportsTransactions() {
  return Boolean(cachedSupportsTransactions);
}

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

module.exports = {
  connectDB,
  detectTransactionSupport,
  supportsTransactions,
  isDbConnected,
};
