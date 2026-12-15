const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_stocksmart_standalone_secret';
process.env.JWT_EXPIRES_IN = '1d';

const app = require('../app');
const { connectDB, supportsTransactions } = require('../config/db');
const Movement = require('../models/Movement');

let mongod;
let server;
let baseUrl;

async function apiRequest(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const json = await res.json();
  return { status: res.status, body: json };
}

async function runStandaloneTests() {
  console.log('Starting standalone MongoDB (no replica set) for fallback tests...');
  mongod = await MongoMemoryServer.create({
    instance: { launchTimeout: 30000 },
  });
  await connectDB(mongod.getUri());
  assert.equal(supportsTransactions(), false, 'Standalone mongod must report transactions disabled');

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const reg = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Standalone Tester',
      shopName: 'Standalone Shop',
      email: 'standalone@example.com',
      password: 'Password123',
    },
  });
  assert.equal(reg.status, 201);
  const token = reg.body.data.token;

  const prodRes = await apiRequest('/products', {
    method: 'POST',
    token,
    body: {
      name: 'Standalone Keyboard',
      sku: 'ELE-0042-3',
      category: 'Electronics',
      sellingPrice: 15000,
      lowStockThreshold: 5,
    },
  });
  assert.equal(prodRes.status, 201);
  const productId = prodRes.body.data._id;

  // Costing & GST in standalone mode
  await apiRequest(`/products/${productId}/movements`, {
    method: 'POST',
    token,
    body: { type: 'in', quantity: 10, unitCost: 10000 },
  });
  await apiRequest(`/products/${productId}/movements`, {
    method: 'POST',
    token,
    body: { type: 'in', quantity: 5, unitCost: 13000 },
  });
  const saleRes = await apiRequest(`/products/${productId}/movements`, {
    method: 'POST',
    token,
    body: { type: 'sale', quantity: 6 },
  });
  assert.equal(saleRes.status, 201);
  assert.equal(saleRes.body.data.movement.taxable, 76271);
  assert.equal(saleRes.body.data.movement.gst, 13729);
  assert.equal(saleRes.body.data.movement.costRemoved, 66000);
  assert.equal(saleRes.body.data.movement.profit, 10271);
  assert.equal(saleRes.body.data.product.quantity, 9);
  assert.equal(saleRes.body.data.product.stockValue, 99000);
  console.log('  PASS: Standalone costing & GST');

  // Compensating rollback test when Movement.create fails
  const origCreate = Movement.create.bind(Movement);
  Movement.create = async () => {
    throw new Error('Simulated Movement.create DB failure');
  };
  try {
    const failSale = await apiRequest(`/products/${productId}/movements`, {
      method: 'POST',
      token,
      body: { type: 'sale', quantity: 4 },
    });
    assert.equal(failSale.status, 500);
  } finally {
    Movement.create = origCreate;
  }

  const afterRollback = await apiRequest(`/products/${productId}`, { token });
  assert.equal(afterRollback.body.data.quantity, 9, 'Quantity must roll back after Movement.create failure');
  assert.equal(afterRollback.body.data.stockValue, 99000, 'StockValue must roll back after Movement.create failure');
  console.log('  PASS: Standalone compensating rollback on Movement.create failure');

  // Concurrent sales in standalone mode: set qty to 5 via adjustment -4
  await apiRequest(`/products/${productId}/movements`, {
    method: 'POST',
    token,
    body: { type: 'adjustment', quantity: -4, note: 'Reset to 5' },
  });

  const saleOf5 = () =>
    apiRequest(`/products/${productId}/movements`, {
      method: 'POST',
      token,
      body: { type: 'sale', quantity: 5 },
    });

  const [c1, c2] = await Promise.all([saleOf5(), saleOf5()]);
  const statuses = [c1.status, c2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 400]);

  const afterConcurrent = await apiRequest(`/products/${productId}`, { token });
  assert.equal(afterConcurrent.body.data.quantity, 0);
  assert.equal(afterConcurrent.body.data.stockValue, 0);
  console.log('  PASS: Standalone concurrent sales protection');

  // Cascade delete fallback
  const delRes = await apiRequest(`/products/${productId}`, {
    method: 'DELETE',
    token,
  });
  assert.equal(delRes.status, 200);
  const remainingMovs = await Movement.countDocuments({ product: productId });
  assert.equal(remainingMovs, 0);
  console.log('  PASS: Standalone cascade deletion fallback');

  console.log('\nStandalone Summary: 4/4 passed');
}

runStandaloneTests()
  .catch((err) => {
    console.error('Standalone test failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (server) await new Promise((r) => server.close(r));
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });
