# StockSmart — Inventory & Sales Management System

StockSmart is a full-stack MERN (MongoDB, Express.js, React, Node.js) inventory and sales management application built for independent electronics and stationery shop owners. It provides multi-tenant owner isolation, weighted-average inventory costing in integer paise, GST-inclusive sale breakdowns, strict mod-11 SKU validation, atomic concurrency-safe stock movements, and IST (`Asia/Kolkata`) sales reporting.

---

## 1. Project Overview

StockSmart enables independent shop owners to track products, record incoming stock purchases, process sales with automatic GST and profit computation, apply inventory adjustments, detect low-stock items, and review real-time business metrics from a responsive dashboard.

## 2. Problem Statement

Small electronics and stationery retailers frequently struggle with spreadsheet drift, floating-point currency rounding bugs, inaccurate profit reporting when purchase prices fluctuate, overselling under concurrent checkouts, and UTC vs. IST date mismatches in daily sales reports. StockSmart solves these problems with backend-enforced accounting rules, exact integer paise arithmetic, atomic MongoDB updates, and explicit IST calendar boundaries.

## 3. Features

- **Multi-Owner Authentication:** Secure registration and login with `bcryptjs` password hashing and Bearer JWT authentication.
- **Strict Tenant Isolation:** Every product, movement, sales report, and dashboard metric is scoped to the authenticated `owner` extracted from the verified JWT.
- **Product Management & SKU Validation:** Full CRUD with compound per-owner SKU uniqueness (`{ owner, sku }`), search by name/SKU, category filtering, low-stock filtering (`quantity < lowStockThreshold`), and cascade movement deletion.
- **Stock Movement Engine:** Supports `in`, `sale`, and `adjustment` movements with weighted-average costing and negative-inventory protection.
- **Atomic Concurrency Control:** Prevents overselling under simultaneous sales using MongoDB replica-set ACID transactions with conditional Compare-And-Swap (`findOneAndUpdate`) and retry on `WriteConflict`, plus an atomic aggregation-pipeline `findOneAndUpdate` fallback when transactions are unavailable.
- **GST & Profit Accounting:** Calculates taxable value, GST, cost of goods removed (`costRemoved`), and profit from GST-inclusive selling prices using exact `BigInt` half-up rounding.
- **IST Sales Reporting:** Filters and formats sales in `Asia/Kolkata` (`IST`), preserving historical financial values saved on each `Sale` movement.
- **Dashboard Analytics:** Displays 6 live KPI cards, category stock value chart (Recharts), low-stock alerts, and recent stock movements.

## 4. Technology Stack

- **Frontend:** React 18, Vite, JavaScript, Tailwind CSS, React Router DOM, Axios, Lucide React, Recharts.
- **Backend:** Node.js, Express.js, Mongoose 8, `bcryptjs`, `jsonwebtoken`, `dotenv`, `cors`, `express-validator`.
- **Database:** MongoDB (WiredTiger replica set recommended for full multi-document ACID transactions).
- **Testing:** Node built-in `assert` + `mongodb-memory-server` (`MongoMemoryReplSet`) acceptance suite.

## 5. Architecture

- **Client (`client/`):** Single-page React application communicating with the REST API over JSON via Axios (`Authorization: Bearer <token>`). All monetary inputs in rupees are converted to integer paise cleanly before transmission; all displayed amounts use `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`.
- **Server (`server/`):** Layered Express architecture separating routes, request validators (`express-validator`), authentication/error middleware, controllers, Mongoose models, and pure accounting utilities (`skuValidator`, `money`, `gst`, `dateUtils`). The backend is the sole authority for inventory quantities, `stockValue`, GST, and profit.

## 6. Project Folder Structure

```text
stocksmart/
├── client/
│   ├── src/
│   │   ├── api/axios.js
│   │   ├── components/
│   │   │   ├── common/ (Button, ConfirmDialog, EmptyState, Input, Loader, Modal)
│   │   │   ├── layout/ (DashboardLayout, Header, Sidebar)
│   │   │   └── products/ (ProductForm, ProductTable, StockMovementForm)
│   │   ├── context/AuthContext.jsx
│   │   ├── pages/ (Dashboard, Login, NotFound, ProductDetails, Products, Register, Sales)
│   │   └── utils/ (currency, date, validation)
│   ├── .env.example
│   └── package.json
├── server/
│   ├── config/db.js
│   ├── controllers/ (auth, dashboard, movement, product, sales)
│   ├── middleware/ (authMiddleware, errorMiddleware, validateRequest)
│   ├── models/ (Movement, Product, User)
│   ├── routes/ (auth, dashboard, movement, product, sales)
│   ├── scripts/local-mongo.js
│   ├── tests/acceptance.test.js
│   ├── utils/ (dateUtils, gst, money, skuValidator)
│   ├── app.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

## 7. Installation Instructions

```bash
# 1. Install backend dependencies
cd server
npm install

# 2. Install frontend dependencies
cd ../client
npm install
```

## 8. Environment Variables

Copy the example files and configure your secrets before running:

### `server/.env` (see `server/.env.example`)
| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | Express API port | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/stocksmart?replicaSet=rs0` |
| `JWT_SECRET` | Secret used to sign/verify JWTs | `replace_with_a_long_random_secret_string` |
| `JWT_EXPIRES_IN` | JWT lifetime | `7d` |
| `CLIENT_ORIGIN` | Allowed frontend origin for CORS | `http://localhost:5173` |
| `ADMIN_NAME` | Optional seeded admin display name | `StockSmart Admin` |
| `ADMIN_SHOP_NAME` | Optional seeded admin shop name | `StockSmart HQ` |
| `ADMIN_EMAIL` | Optional seeded admin login email | `admin@stocksmart.local` |
| `ADMIN_PASSWORD` | Optional seeded admin password (min 6 chars) | `replace_with_admin_password` |

When `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set in `server/.env`, the server automatically seeds the `admin` account on startup (or you can run `npm run seed:admin` in `server/`). Password inputs on Login and Register include an eye visibility toggle button.

### `client/.env` (see `client/.env.example`)
| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | Optional API base URL (defaults to `/api` Vite proxy) | `http://localhost:5000/api` |

## 9. MongoDB Setup

StockSmart uses MongoDB transactions for atomic multi-document updates (`Product` + `Movement` creation and cascade product deletion).

- **Option A — MongoDB Atlas:** Use your Atlas replica-set SRV URI in `server/.env`.
- **Option B — Built-in Local Replica Set Helper:** If you do not have MongoDB installed globally, run:
  ```bash
  cd server
  npm run db:local
  ```
  This starts a local single-node `rs0` replica set on `127.0.0.1:27017` using the cached `mongod` binary and stores data in `~/.stocksmart-mongodb`.
- **Standalone MongoDB Fallback:** If connected to a standalone `mongod` without a replica set, `server/config/db.js` automatically detects the topology and `movementController.js` falls back to an atomic conditional aggregation-pipeline `findOneAndUpdate`, while `productController.js` falls back to `findOneAndDelete` followed by `Movement.deleteMany`.

## 10. Backend Startup

```bash
cd server
npm run dev
# Server listens on http://localhost:5000
```

## 11. Frontend Startup

```bash
cd client
npm run dev
# Vite dev server runs on http://localhost:5173 (proxies /api -> http://localhost:5000)
```

## 12. API Documentation

All private routes require `Authorization: Bearer <token>`. Responses follow `{ success: boolean, message?: string, data?: ... }`.

### Auth
- `POST /api/auth/register` — Register `{ name, shopName, email, password }` → `201` `{ token, user }`
- `POST /api/auth/login` — Authenticate `{ email, password }` → `200` `{ token, user }`
- `GET /api/auth/me` — Get current authenticated owner → `200` `{ user }`

### Products
- `GET /api/products?category=&lowStock=true&search=` — List owner's products with combinable filters → `200`
- `POST /api/products` — Create product `{ name, sku, category, sellingPrice, lowStockThreshold }` (starts at `quantity: 0, stockValue: 0`) → `201`
- `GET /api/products/:id` — Get single owned product → `200`
- `PUT /api/products/:id` — Update editable fields (`name`, `sku`, `category`, `sellingPrice`, `lowStockThreshold`) → `200`
- `DELETE /api/products/:id` — Delete product and cascade-delete all its movements → `200`

### Movements
- `GET /api/products/:id/movements?type=` — List product movement history (newest first) → `200`
- `POST /api/products/:id/movements` — Record movement:
  - Stock In: `{ type: "in", quantity: >0, unitCost: >=0 (paise), note? }`
  - Sale: `{ type: "sale", quantity: >0, note? }`
  - Adjustment: `{ type: "adjustment", quantity: !=0 (signed integer), note? }`

### Sales & Dashboard
- `GET /api/sales?from=YYYY-MM-DD&to=YYYY-MM-DD` — Owner's sales report with IST dates and summary totals → `200`
- `GET /api/dashboard/stats` — Owner's 6 KPIs, low-stock products, category breakdown, and recent movements → `200`

## 13. Data Model Explanation

- **`User`**: `name`, `shopName`, `email` (unique, lowercase), `password` (bcrypt-hashed, `select: false`, stripped from JSON), `role` (`owner` | `admin`), timestamps.
- **`Product`**: `name`, `sku`, `category` (`Electronics` | `Stationery` | `Accessories` | `Other`), `sellingPrice` (integer paise), `quantity` (integer `>= 0`), `stockValue` (integer paise `>= 0`), `lowStockThreshold` (integer `>= 0`, default `5`), `owner` (`ObjectId` ref `User`). Unique compound index `{ owner: 1, sku: 1 }`.
- **`Movement`**: `product` (`ObjectId`), `type` (`in` | `sale` | `adjustment`), `quantity` (non-zero integer), optional integer paise fields (`unitCost`, `unitPrice`, `taxable`, `gst`, `costRemoved`, `profit`), `note`, `owner` (`ObjectId`). Indexed on `{ product: 1, createdAt: -1 }` and `{ owner: 1, type: 1, createdAt: -1 }`.

## 14. Inventory Costing Explanation

All monetary values are stored strictly as **integer paise** (`₹1 = 100 paise`).
- **Stock In:** `newQuantity = oldQuantity + incomingQty`, `newStockValue = oldStockValue + (incomingQty × unitCost)`.
- **Weighted Average Cost:** `stockValue / quantity`.
- **Sale COGS:** `costRemoved = roundHalfUp(stockValue × soldQuantity, quantity)`. Remaining `newStockValue = stockValue - costRemoved`. Rounding uses exact `BigInt` arithmetic (`(num * 2n + den) / (2n * den)`), eliminating floating-point inaccuracies.

## 15. GST Calculation Explanation

Product `sellingPrice` is **GST-inclusive**:

| Category | GST Rate |
| --- | --- |
| Electronics | 18% |
| Stationery | 12% |
| Accessories | 18% |
| Other | 5% |

For a sale of `soldQuantity` units:
- `lineTotal = soldQuantity × sellingPrice`
- `taxable = roundHalfUp(lineTotal × 100, 100 + gstRate)`
- `gst = lineTotal - taxable`
- `profit = taxable - costRemoved`

Example (Electronics ₹150 selling price, 6 units sold at avg cost ₹110):
- `lineTotal = ₹900.00` (`90000` paise)
- `taxable = roundHalfUp(9000000, 118) = 76271` paise (`₹762.71`)
- `gst = 90000 - 76271 = 13729` paise (`₹137.29`)
- `costRemoved = 66000` paise (`₹660.00`)
- `profit = 76271 - 66000 = 10271` paise (`₹102.71`)

## 16. SKU Validation Formula

Format: `CAT-NNNN-C` (strictly uppercase).
- `ELE` (`Electronics`): `k = 1`
- `STA` (`Stationery`): `k = 2`
- `ACC` (`Accessories`): `k = 3`
- `OTH` (`Other`): `k = 4`

Given 4 digits `d1 d2 d3 d4`:
$$S = (1 \times d_1) + (2 \times d_2) + (3 \times d_3) + (4 \times d_4) + (5 \times k)$$
$$C = S \bmod 11 \quad (\text{represented as } \texttt{X} \text{ when } C = 10)$$

- **Valid:** `ELE-0042-3`, `STA-1907-2`, `ACC-0008-3`, `ELE-0016-X`
- **Invalid:** `ELE-0042-4` (expected `3`), `STA-0042-3` (expected `8` and prefix mismatch if Electronics)

## 17. IST Timezone Handling

All display dates and date filters use `Asia/Kolkata` (`+05:30`):
- Date-only query params (`?from=YYYY-MM-DD&to=YYYY-MM-DD`) map to `YYYY-MM-DDT00:00:00.000+05:30` through `YYYY-MM-DDT23:59:59.999+05:30`.
- A sale recorded at `2026-12-08T19:00:00Z` corresponds to `2026-12-09 00:30:00 IST` and displays as `9 December 2026`.
- Dashboard "Units Sold (Last 7 Days)" computes today's IST calendar date (`en-CA` in `Asia/Kolkata`) and spans `[today_IST - 6 days 00:00:00+05:30, today_IST 23:59:59.999+05:30]`.

## 18. Concurrency Protection & Standalone Fallback

- **Replica Set Mode (Primary):** `movementController.js` runs a MongoDB ACID transaction (`session.withTransaction`) with a conditional atomic `Product.findOneAndUpdate` verifying `owner`, exact pre-update `quantity` & `stockValue` (Compare-And-Swap), and `quantity >= requestedQty`. Under simultaneous `Promise.all([saleOf5(), saleOf5()])`, WiredTiger detects the `WriteConflict` (`TransientTransactionError`), retries the losing transaction against the updated snapshot (`quantity: 0`), and rejects it with HTTP `400 Insufficient stock`.
- **Standalone Fallback & Limitations:** When connected to a standalone `mongod` without a replica set (`supportsTransactions() === false`), StockSmart uses a single atomic conditional aggregation-pipeline `Product.findOneAndUpdate({ _id, owner, quantity: { $gte: qty } }, pipeline, { new: false })` so concurrent sales cannot oversell. If `Movement.create` subsequently fails, a compensating `$inc` rollback reverts the `Product` delta. However, standalone MongoDB does **not** provide multi-document ACID snapshots, so a crash between `findOneAndUpdate` and `Movement.create` cannot be rolled back automatically. Production deployments must use a MongoDB replica set (e.g., MongoDB Atlas).

## 19. Adjustment Valuation Policy

- **Negative Adjustment (`quantity < 0`):** Rejected with HTTP `400` if `-quantity > currentQuantity`. Removes stock value at the current weighted-average cost: `costRemoved = roundHalfUp(stockValue × (-quantity), quantity)`.
- **Positive Adjustment (`quantity > 0`) with existing stock (`quantity > 0`):** Adds stock value at the current weighted-average cost: `addedValue = roundHalfUp(stockValue × quantity, oldQuantity)`.
- **Positive Adjustment on empty stock (`quantity === 0`):** Adds `quantity` units with `0` stock value (`stockValue` remains `0`).

## 20. Acceptance & Audit Test Results

Executed automated acceptance suites against `MongoMemoryReplSet` (`cd server && npm test`) and standalone `MongoMemoryServer` (`cd server && npm run test:standalone`):

| Test | Scenario | Status |
| --- | --- | --- |
| **Test A** | SKU validation (`ELE-0042-3`, `STA-1907-2`, `ACC-0008-3`, `ELE-0016-X` valid; `ELE-0042-4`, `STA-0042-3` rejected `400`) | **PASSED** |
| **Test B** | Costing, GST & mass-assignment protection (10@₹100, 5@₹130 → sell 6: taxable ₹762.71, GST ₹137.29, COGS ₹660, profit ₹102.71; 3@₹122 → ₹1,356; sell 13 rejected `400`; tampered `quantity`/`stockValue` ignored) | **PASSED** |
| **Test C** | Concurrent sales `Promise.all([saleOf5(), saleOf5()])` when stock is 5 (1 succeeds `201`, 1 fails `400`, final qty `0`, 1 movement) | **PASSED** |
| **Test D** | Timezone (`2026-12-08T19:00:00Z` displays as `9 December 2026` IST and matches `2026-12-09` IST filter) | **PASSED** |
| **Test E** | Low stock (`qty=5, threshold=5` not low; `qty=4` low; `qty=6` not low) | **PASSED** |
| **Test F** | Multi-owner isolation (Owner A cannot view, edit, delete, or move Owner B products) | **PASSED** |
| **Test G** | Cascade deletion (deleting product removes its movements; other owners unaffected) | **PASSED** |
| **Test H** | Auth (register, duplicate email `400`, bcrypt hash, login JWT, wrong password `401`, missing/invalid token `401`) | **PASSED** |
| **Adjustment & Stats** | Adjustment valuation policy + Dashboard stats + Indian INR formatting (`₹12,34,567.50`) | **PASSED** |
| **Admin Seeder** | Idempotent admin seeding + admin login (`role: "admin"`, no password hash returned) | **PASSED** |
| **Standalone Suite** | `npm run test:standalone`: costing/GST, compensating rollback on `Movement.create` error, concurrent sales, cascade delete (`4/4`) | **PASSED** |

- **Frontend Build Verification (`cd client && npm run build`):** **PASSED** (Vite production bundle built cleanly).
- **Automated Headless Chrome UI & Responsive Audit:** **PASSED** across `1366×900`, `768×1024`, and `375×812` with zero horizontal overflow and zero unexpected console errors (login, eye toggle, admin badge, logout, registration, SKU validation error, product edit, stock in/sale/adjustment, movement filters, sales report, dashboard, mobile drawer, mid-session `401` redirect, delete confirmation).

## 21. Vercel Deployment Notes

`vercel.json` and `api/index.js` configure Vercel to build `client/dist` and route `/api/*` to the Express serverless handler. Configure `MONGODB_URI` (a cloud MongoDB Atlas replica-set URI) and `JWT_SECRET` (plus optional `ADMIN_*` and `CLIENT_ORIGIN`) in Vercel Project Environment Variables before deploying.
