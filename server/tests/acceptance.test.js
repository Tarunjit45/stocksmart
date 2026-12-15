const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_stocksmart_secret_key_for_acceptance_suite';
process.env.JWT_EXPIRES_IN = '1d';

const app = require('../app');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Product = require('../models/Product');
const Movement = require('../models/Movement');
const { formatINR } = require('../utils/money');
const { seedAdmin } = require('../utils/seedAdmin');

let replSet;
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

async function runTests() {
  console.log('Starting MongoDB Replica Set for acceptance tests...');
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger', launchTimeout: 30000 },
  });
  const uri = replSet.getUri();
  await connectDB(uri);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api`;
  console.log(`Test API listening on ${baseUrl}`);

  const results = [];
  async function test(name, fn) {
    try {
      await fn();
      console.log(`  PASS: ${name}`);
      results.push({ name, passed: true });
    } catch (err) {
      console.error(`  FAIL: ${name}`);
      console.error(err);
      results.push({ name, passed: false, error: err.message });
    }
  }

  // Shared owner tokens
  let tokenA;
  let tokenB;

  await test('Test H: Authentication (Register, Hash, Duplicate Email, Login, /me, Invalid/Missing Token)', async () => {
    const regA = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        name: 'Aarav Sharma',
        shopName: 'Sharma Electronics',
        email: 'aarav@example.com',
        password: 'Password123',
      },
    });
    assert.equal(regA.status, 201);
    assert.equal(regA.body.success, true);
    assert.ok(regA.body.data.token);
    assert.equal(regA.body.data.user.password, undefined);
    tokenA = regA.body.data.token;

    // Duplicate email rejected
    const dup = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        name: 'Another Aarav',
        shopName: 'Dup Shop',
        email: 'AARAV@example.com',
        password: 'Password123',
      },
    });
    assert.equal(dup.status, 400);
    assert.equal(dup.body.success, false);

    // Password is bcrypt-hashed in DB
    const dbUser = await User.findOne({ email: 'aarav@example.com' }).select('+password');
    assert.ok(dbUser.password.startsWith('$2'));
    assert.notEqual(dbUser.password, 'Password123');

    // Incorrect password rejected
    const badLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'aarav@example.com', password: 'WrongPassword' },
    });
    assert.equal(badLogin.status, 401);

    // Correct login returns JWT
    const goodLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'aarav@example.com', password: 'Password123' },
    });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.body.data.token);
    assert.equal(goodLogin.body.data.user.password, undefined);

    // Missing token rejected
    const noToken = await apiRequest('/auth/me');
    assert.equal(noToken.status, 401);

    // Invalid token rejected
    const badToken = await apiRequest('/auth/me', { token: 'invalid.jwt.token' });
    assert.equal(badToken.status, 401);

    // Valid /me succeeds
    const me = await apiRequest('/auth/me', { token: tokenA });
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.email, 'aarav@example.com');
  });

  await test('Test A: SKU Validation (Valid & Invalid SKUs)', async () => {
    const validCases = [
      { name: 'Valid Elec 1', sku: 'ELE-0042-3', category: 'Electronics', sellingPrice: 10000 },
      { name: 'Valid Stat 1', sku: 'STA-1907-2', category: 'Stationery', sellingPrice: 5000 },
      { name: 'Valid Acc 1', sku: 'ACC-0008-3', category: 'Accessories', sellingPrice: 7500 },
      { name: 'Valid Elec X', sku: 'ELE-0016-X', category: 'Electronics', sellingPrice: 20000 },
    ];

    for (const item of validCases) {
      const res = await apiRequest('/products', {
        method: 'POST',
        token: tokenA,
        body: item,
      });
      assert.equal(res.status, 201, `Expected 201 for valid SKU ${item.sku}`);
      assert.equal(res.body.data.quantity, 0);
      assert.equal(res.body.data.stockValue, 0);
    }

    const invalidCases = [
      { name: 'Bad Check', sku: 'ELE-0042-4', category: 'Electronics', sellingPrice: 10000 },
      { name: 'Bad Stat Check', sku: 'STA-0042-3', category: 'Stationery', sellingPrice: 5000 },
      { name: 'Lowercase SKU', sku: 'ele-0042-3', category: 'Electronics', sellingPrice: 10000 },
      { name: 'Prefix Mismatch', sku: 'STA-1907-2', category: 'Electronics', sellingPrice: 10000 },
    ];

    for (const item of invalidCases) {
      const res = await apiRequest('/products', {
        method: 'POST',
        token: tokenA,
        body: item,
      });
      assert.equal(res.status, 400, `Expected 400 for invalid SKU ${item.sku}`);
      assert.equal(res.body.success, false);
    }
  });

  await test('Test B: Inventory Costing, Weighted Average, GST & Negative Protection', async () => {
    const create = await apiRequest('/products', {
      method: 'POST',
      token: tokenA,
      body: {
        name: 'USB-C Hub',
        sku: 'ELE-0100-7',
        category: 'Electronics',
        sellingPrice: 15000, // ₹150.00
        lowStockThreshold: 5,
      },
    });
    assert.equal(create.status, 201);
    const productId = create.body.data._id;

    // Step 1: Stock in 10 units at ₹100 (10000 paise)
    const s1 = await apiRequest(`/products/${productId}/movements`, {
      method: 'POST',
      token: tokenA,
      body: { type: 'in', quantity: 10, unitCost: 10000, note: 'Batch 1' },
    });
    assert.equal(s1.status, 201);
    assert.equal(s1.body.data.product.quantity, 10);
    assert.equal(s1.body.data.product.stockValue, 100000);

    // Step 2: Stock in 5 units at ₹130 (13000 paise)
    const s2 = await apiRequest(`/products/${productId}/movements`, {
      method: 'POST',
      token: tokenA,
      body: { type: 'in', quantity: 5, unitCost: 13000, note: 'Batch 2' },
    });
    assert.equal(s2.status, 201);
    assert.equal(s2.body.data.product.quantity, 15);
    assert.equal(s2.body.data.product.stockValue, 165000);
    assert.equal(s2.body.data.product.averageCost, 11000);

    // Step 3: Sell 6 units
    const s3 = await apiRequest(`/products/${productId}/movements`, {
      method: 'POST',
      token: tokenA,
      body: { type: 'sale', quantity: 6, note: 'Customer sale' },
    });
    assert.equal(s3.status, 201);
    const saleMov = s3.body.data.movement;
    assert.equal(saleMov.unitPrice, 15000);
    assert.equal(saleMov.taxable, 76271); // ₹762.71
    assert.equal(saleMov.gst, 13729); // ₹137.29
    assert.equal(saleMov.costRemoved, 66000); // ₹660.00
    assert.equal(saleMov.profit, 10271); // ₹102.71
    assert.equal(s3.body.data.product.quantity, 9);
    assert.equal(s3.body.data.product.stockValue, 99000); // ₹990.00

    // Step 4: Stock in 3 units at ₹122 (12200 paise)
    const s4 = await apiRequest(`/products/${productId}/movements`, {
      method: 'POST',
      token: tokenA,
      body: { type: 'in', quantity: 3, unitCost: 12200, note: 'Batch 3' },
    });
    assert.equal(s4.status, 201);
    assert.equal(s4.body.data.product.quantity, 12);
    assert.equal(s4.body.data.product.stockValue, 135600); // ₹1,356.00
    assert.equal(s4.body.data.product.averageCost, 11300); // ₹113.00

    // Step 5: Attempt to sell 13 units -> rejected
    const s5 = await apiRequest(`/products/${productId}/movements`, {
      method: 'POST',
      token: tokenA,
      body: { type: 'sale', quantity: 13 },
    });
    assert.equal(s5.status, 400);
    assert.equal(s5.body.success, false);
    assert.match(s5.body.message, /insufficient stock/i);

    const checkProd = await apiRequest(`/products/${productId}`, { token: tokenA });
    assert.equal(checkProd.body.data.quantity, 12);
    assert.equal(checkProd.body.data.stockValue, 135600);

    const movs = await apiRequest(`/products/${productId}/movements`, { token: tokenA });
    assert.equal(movs.body.data.length, 4);

    // Check Indian money formatting utility
    assert.equal(formatINR(135600), '₹1,356.00');
    assert.equal(formatINR(123456750), '₹12,34,567.50');
    assert.equal(formatINR(76271), '₹762.71');

    // Mass-assignment & price-tampering protection checks
    const tamperedCreate = await apiRequest('/products', {
      method: 'POST',
      token: tokenA,
      body: {
        name: 'Tamper Guard',
        sku: 'ELE-0200-9',
        category: 'Electronics',
        sellingPrice: 10000,
        quantity: 999,
        stockValue: 999999,
      },
    });
    assert.equal(tamperedCreate.status, 201);
    assert.equal(tamperedCreate.body.data.quantity, 0);
    assert.equal(tamperedCreate.body.data.stockValue, 0);

    const tamperedUpdate = await apiRequest(`/products/${tamperedCreate.body.data._id}`, {
      method: 'PUT',
      token: tokenA,
      body: {
        name: 'Tamper Guard Updated',
        quantity: 500,
        stockValue: 50000,
      },
    });
    assert.equal(tamperedUpdate.status, 200);
    assert.equal(tamperedUpdate.body.data.quantity, 0);
    assert.equal(tamperedUpdate.body.data.stockValue, 0);
  });

  await test('Test C: Concurrent Sales Protection (Promise.all)', async () => {
    const create = await apiRequest('/products', {
      method: 'POST',
      token: tokenA,
      body: {
        name: 'Concurrent Mouse',
        sku: 'ACC-0011-0',
        category: 'Accessories',
        sellingPrice: 50000,
        lowStockThreshold: 2,
      },
    });
    assert.equal(create.status, 201);
    const productId = create.body.data._id;

    // Seed 5 units
    const stockIn = await apiRequest(`/products/${productId}/movements`, {
      method: 'POST',
      token: tokenA,
      body: { type: 'in', quantity: 5, unitCost: 30000 },
    });
    assert.equal(stockIn.status, 201);

    const saleOf5 = () =>
      apiRequest(`/products/${productId}/movements`, {
        method: 'POST',
        token: tokenA,
        body: { type: 'sale', quantity: 5 },
      });

    const [r1, r2] = await Promise.all([saleOf5(), saleOf5()]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 400]);

    const after = await apiRequest(`/products/${productId}`, { token: tokenA });
    assert.equal(after.body.data.quantity, 0);
    assert.equal(after.body.data.stockValue, 0);

    const movs = await apiRequest(`/products/${productId}/movements?type=sale`, { token: tokenA });
    assert.equal(movs.body.data.length, 1);
  });

  await test('Test D: Timezone (IST Asia/Kolkata Date Formatting & Range Filter)', async () => {
    const create = await apiRequest('/products', {
      method: 'POST',
      token: tokenA,
      body: {
        name: 'Timezone Pen',
        sku: 'STA-0010-2',
        category: 'Stationery',
        sellingPrice: 11200,
        lowStockThreshold: 5,
      },
    });
    assert.equal(create.status, 201);
    const productId = create.body.data._id;

    await apiRequest(`/products/${productId}/movements`, {
      method: 'POST',
      token: tokenA,
      body: { type: 'in', quantity: 5, unitCost: 5000 },
    });

    const saleRes = await apiRequest(`/products/${productId}/movements`, {
      method: 'POST',
      token: tokenA,
      body: { type: 'sale', quantity: 1, note: 'Late UTC sale' },
    });
    assert.equal(saleRes.status, 201);
    const movId = saleRes.body.data.movement._id;

    // Set exact timestamp 2026-12-08T19:00:00Z (= 2026-12-09 00:30:00 IST) directly in MongoDB
    await Movement.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(movId) },
      { $set: { createdAt: new Date('2026-12-08T19:00:00Z') } }
    );

    const reportDec9 = await apiRequest('/sales?from=2026-12-09&to=2026-12-09', { token: tokenA });
    assert.equal(reportDec9.status, 200);
    const foundDec9 = reportDec9.body.data.sales.find((s) => s._id === movId);
    assert.ok(foundDec9, 'Sale at 2026-12-08T19:00:00Z should appear in 2026-12-09 IST');
    assert.equal(foundDec9.istDate, '9 December 2026');

    const reportDec8 = await apiRequest('/sales?from=2026-12-08&to=2026-12-08', { token: tokenA });
    assert.equal(reportDec8.status, 200);
    const foundDec8 = reportDec8.body.data.sales.find((s) => s._id === movId);
    assert.equal(foundDec8, undefined, 'Sale should NOT appear in 2026-12-08 IST');
  });

  await test('Test E: Low Stock Threshold Boundary (quantity < lowStockThreshold)', async () => {
    const mk = async (name, sku, qty) => {
      const p = await apiRequest('/products', {
        method: 'POST',
        token: tokenA,
        body: {
          name,
          sku,
          category: 'Other',
          sellingPrice: 2000,
          lowStockThreshold: 5,
        },
      });
      assert.equal(p.status, 201);
      if (qty > 0) {
        await apiRequest(`/products/${p.body.data._id}/movements`, {
          method: 'POST',
          token: tokenA,
          body: { type: 'in', quantity: qty, unitCost: 1000 },
        });
      }
      return p.body.data._id;
    };

    const idA = await mk('LowStock Test A', 'OTH-0001-2', 5);
    const idB = await mk('LowStock Test B', 'OTH-0002-6', 4);
    const idC = await mk('LowStock Test C', 'OTH-0003-X', 6);

    const lowList = await apiRequest('/products?lowStock=true', { token: tokenA });
    assert.equal(lowList.status, 200);
    const lowIds = lowList.body.data.map((p) => p._id);

    assert.equal(lowIds.includes(idA), false, 'qty 5 === threshold 5 must NOT be low stock');
    assert.equal(lowIds.includes(idB), true, 'qty 4 < threshold 5 MUST be low stock');
    assert.equal(lowIds.includes(idC), false, 'qty 6 > threshold 5 must NOT be low stock');
  });

  await test('Test F: Ownership & Multi-Tenant Isolation', async () => {
    const regB = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        name: 'Priya Nair',
        shopName: 'Nair Stationery',
        email: 'priya@example.com',
        password: 'Password123',
      },
    });
    assert.equal(regB.status, 201);
    tokenB = regB.body.data.token;

    const prodB = await apiRequest('/products', {
      method: 'POST',
      token: tokenB,
      body: {
        name: 'Owner B Notebook',
        sku: 'STA-0042-8',
        category: 'Stationery',
        sellingPrice: 8000,
        lowStockThreshold: 5,
      },
    });
    assert.equal(prodB.status, 201);
    const prodBId = prodB.body.data._id;

    // Owner B stocks in
    const movB = await apiRequest(`/products/${prodBId}/movements`, {
      method: 'POST',
      token: tokenB,
      body: { type: 'in', quantity: 10, unitCost: 4000 },
    });
    assert.equal(movB.status, 201);

    // Owner A list should NOT include Owner B product
    const listA = await apiRequest('/products', { token: tokenA });
    assert.equal(listA.body.data.some((p) => p._id === prodBId), false);

    // Owner B list should ONLY include Owner B product
    const listB = await apiRequest('/products', { token: tokenB });
    assert.equal(listB.body.data.length, 1);
    assert.equal(listB.body.data[0]._id, prodBId);

    // Owner A cannot read/modify/delete/move Owner B product
    const getByA = await apiRequest(`/products/${prodBId}`, { token: tokenA });
    assert.ok([403, 404].includes(getByA.status));

    const putByA = await apiRequest(`/products/${prodBId}`, {
      method: 'PUT',
      token: tokenA,
      body: { name: 'Hacked' },
    });
    assert.ok([403, 404].includes(putByA.status));

    const delByA = await apiRequest(`/products/${prodBId}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.ok([403, 404].includes(delByA.status));

    const movsByA = await apiRequest(`/products/${prodBId}/movements`, { token: tokenA });
    assert.ok([403, 404].includes(movsByA.status));

    const postMovByA = await apiRequest(`/products/${prodBId}/movements`, {
      method: 'POST',
      token: tokenA,
      body: { type: 'sale', quantity: 1 },
    });
    assert.ok([403, 404].includes(postMovByA.status));
  });

  await test('Test G: Cascade Deletion (Product + Movements, Other Owners Intact)', async () => {
    const ownerBMovementsBefore = await Movement.countDocuments({});
    const prodRes = await apiRequest('/products', {
      method: 'POST',
      token: tokenA,
      body: {
        name: 'Cascade Test Item',
        sku: 'OTH-0099-6',
        category: 'Other',
        sellingPrice: 5000,
        lowStockThreshold: 3,
      },
    });
    assert.equal(prodRes.status, 201);
    const prodId = prodRes.body.data._id;

    await apiRequest(`/products/${prodId}/movements`, {
      method: 'POST',
      token: tokenA,
      body: { type: 'in', quantity: 8, unitCost: 2000 },
    });
    await apiRequest(`/products/${prodId}/movements`, {
      method: 'POST',
      token: tokenA,
      body: { type: 'sale', quantity: 2 },
    });

    const movCountForProd = await Movement.countDocuments({ product: prodId });
    assert.equal(movCountForProd, 2);

    const delRes = await apiRequest(`/products/${prodId}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(delRes.status, 200);

    const prodExists = await Product.findById(prodId);
    assert.equal(prodExists, null);

    const movsExist = await Movement.countDocuments({ product: prodId });
    assert.equal(movsExist, 0);

    // Other movements unaffected
    const totalMovsAfter = await Movement.countDocuments({});
    assert.equal(totalMovsAfter, ownerBMovementsBefore);
  });

  await test('Adjustment Valuation Policy & Dashboard Stats', async () => {
    // Empty stock positive adjustment adds qty with zero stockValue
    const pRes = await apiRequest('/products', {
      method: 'POST',
      token: tokenB,
      body: {
        name: 'Adjustment Test Item',
        sku: 'ACC-0020-X',
        category: 'Accessories',
        sellingPrice: 10000,
        lowStockThreshold: 5,
      },
    });
    assert.equal(pRes.status, 201);
    const pid = pRes.body.data._id;

    const adjEmpty = await apiRequest(`/products/${pid}/movements`, {
      method: 'POST',
      token: tokenB,
      body: { type: 'adjustment', quantity: 2, note: 'Found 2 units on shelf' },
    });
    assert.equal(adjEmpty.status, 201);
    assert.equal(adjEmpty.body.data.product.quantity, 2);
    assert.equal(adjEmpty.body.data.product.stockValue, 0);

    // Stock in 2 units at ₹100 (10000 paise) -> qty 4, stockValue 20000 (avg 5000)
    await apiRequest(`/products/${pid}/movements`, {
      method: 'POST',
      token: tokenB,
      body: { type: 'in', quantity: 2, unitCost: 10000 },
    });

    // Negative adjustment of -1 removes at weighted avg (5000)
    const adjNeg = await apiRequest(`/products/${pid}/movements`, {
      method: 'POST',
      token: tokenB,
      body: { type: 'adjustment', quantity: -1, note: 'Damaged unit' },
    });
    assert.equal(adjNeg.status, 201);
    assert.equal(adjNeg.body.data.product.quantity, 3);
    assert.equal(adjNeg.body.data.product.stockValue, 15000);

    // Excessive negative adjustment rejected
    const adjOver = await apiRequest(`/products/${pid}/movements`, {
      method: 'POST',
      token: tokenB,
      body: { type: 'adjustment', quantity: -4 },
    });
    assert.equal(adjOver.status, 400);

    // Dashboard stats returns real numbers
    const statsRes = await apiRequest('/dashboard/stats', { token: tokenA });
    assert.equal(statsRes.status, 200);
    assert.ok(typeof statsRes.body.data.stats.totalProducts === 'number');
    assert.ok(typeof statsRes.body.data.stats.totalStockValue === 'number');
    assert.ok(typeof statsRes.body.data.stats.totalProfit === 'number');
    assert.ok(typeof statsRes.body.data.stats.unitsSoldLast7Days === 'number');
  });

  await test('Admin Account Seeding & Login', async () => {
    process.env.ADMIN_NAME = 'StockSmart Admin';
    process.env.ADMIN_SHOP_NAME = 'StockSmart HQ';
    process.env.ADMIN_EMAIL = 'admin@stocksmart.local';
    process.env.ADMIN_PASSWORD = 'AdminPassword123';

    const seeded1 = await seedAdmin();
    assert.ok(seeded1);
    assert.equal(seeded1.role, 'admin');

    // Idempotent second call does not duplicate or fail
    const seeded2 = await seedAdmin();
    assert.equal(seeded2._id.toString(), seeded1._id.toString());

    const adminLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'admin@stocksmart.local', password: 'AdminPassword123' },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.body.data.user.role, 'admin');
    assert.equal(adminLogin.body.data.user.password, undefined);
  });

  const failed = results.filter((r) => !r.passed);
  console.log(`\nAcceptance Summary: ${results.length - failed.length}/${results.length} passed`);
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

runTests()
  .catch((err) => {
    console.error('Fatal test harness error:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (server) await new Promise((r) => server.close(r));
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });
