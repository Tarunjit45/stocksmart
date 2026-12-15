# StockSmart — Independent Code Audit & Verification Report

**Audit Date:** 15 December 2026  
**Repository Path:** `repos/stocksmart`  
**Audited Branch:** `master`

---

## 1. Overall Verdict

**PASS WITH LIMITATIONS**

All core MERN functional, financial, concurrency, timezone, ownership, security, and responsive UI requirements have been independently inspected, fixed where bugs were discovered, and verified through automated tests (`10/10` replica-set acceptance tests, `4/4` standalone MongoDB fallback tests, Vite production build, and headless Chrome Playwright UI & responsive tests across `375px`, `768px`, and `1366px`).

**Why "WITH LIMITATIONS" instead of unconditional live-deployment PASS:**
1. **Live Vercel deployment** is configured (`vercel.json` and `api/index.js`), but cannot be executed from this environment because `vercel whoami` reports an invalid/unauthenticated Vercel CLI token (`Use vercel login to generate a new token`) and a cloud MongoDB Atlas `MONGODB_URI` is required for Vercel serverless functions.
2. **Standalone MongoDB (`supportsTransactions() === false`)** prevents overselling via atomic conditional pipeline `findOneAndUpdate` and performs a compensating `$inc` rollback if `Movement.create` fails, but cannot guarantee multi-document crash atomicity without a MongoDB replica set.

---

## 2. Requirement-by-Requirement Verification Table

| Requirement | Source Files Inspected | Test Performed | Actual Result | Status |
| --- | --- | --- | --- | --- |
| Auth & JWT | `server/controllers/authController.js`, `server/middleware/authMiddleware.js`, `server/models/User.js` | `npm test` (Test H + Admin test) + Playwright UI | `bcryptjs` hash (`$2...`), password stripped in JSON, duplicate email `400`, wrong password `401`, missing/invalid token `401`, admin seeding & login verified | **PASS** |
| Owner Authorization | `server/controllers/productController.js`, `movementController.js`, `salesController.js`, `dashboardController.js` | `npm test` (Test F) | Cross-owner product GET/PUT/DELETE and movement GET/POST rejected with `403`; sales & dashboard scoped to `req.userId` | **PASS** |
| Product CRUD | `server/controllers/productController.js`, `server/routes/productRoutes.js`, `server/models/Product.js` | `npm test` + Playwright UI | Starts at `qty=0, stockValue=0`; compound unique `{ owner, sku }`; filters (`category`, `lowStock`, `search`) combinable; mass-assignment ignored | **PASS** |
| SKU Validation | `server/utils/skuValidator.js`, `client/src/utils/validation.js` | `npm test` (Test A) + Playwright UI | `ELE-0042-3`, `STA-1907-2`, `ACC-0008-3`, `ELE-0016-X` accepted (`201`); `ELE-0042-4`, `STA-0042-3`, lowercase, wrong prefix rejected (`400` + UI field error) | **PASS** |
| Integer Paise & Costing | `server/utils/money.js`, `server/controllers/movementController.js`, `client/src/utils/currency.js` | `npm test` (Test B) + `test:standalone` | Exact `BigInt` half-up rounding (`roundHalfUp`); `10@₹100` → `5@₹130` → sell `6` → `3@₹122` yields `qty=12`, `stockValue=₹1,356.00`, `avg=₹113.00` | **PASS** |
| GST Calculations | `server/utils/gst.js` | `npm test` (Test B) + Playwright UI | `lineTotal=₹900.00`, `taxable=₹762.71`, `gst=₹137.29`, `costRemoved=₹660.00`, `profit=₹102.71` | **PASS** |
| Atomic Concurrent Sales | `server/controllers/movementController.js`, `server/config/db.js` | `npm test` (Test C) + `test:standalone` | `Promise.all([saleOf5(), saleOf5()])` at `qty=5` yields one `201`, one `400`, `qty=0`, `stockValue=0`, `1` Sale movement | **PASS** |
| Standalone Fallback | `server/controllers/movementController.js`, `server/controllers/productController.js` | `npm run test:standalone` | Costing/GST, simulated `Movement.create` failure rollback (`qty` & `stockValue` restored), concurrent sales, cascade deletion all passed (`4/4`) | **PASS** |
| Cascade Deletion | `server/controllers/productController.js` | `npm test` (Test G) + `test:standalone` + UI | `findOneAndDelete` + `Movement.deleteMany` removes product and all its movements; other owners unaffected | **PASS** |
| IST Timezone & Sales Report | `server/utils/dateUtils.js`, `server/controllers/salesController.js` | `npm test` (Test D) + Playwright UI | `2026-12-08T19:00:00Z` displays as `9 December 2026` IST, matches `from=2026-12-09&to=2026-12-09`, excluded from `2026-12-08` | **PASS** |
| Dashboard Statistics | `server/controllers/dashboardController.js`, `client/src/pages/Dashboard.jsx` | `npm test` + Playwright UI | All 6 KPIs, 7-day IST calendar window, low-stock list, category chart, recent movements verified | **PASS** |
| Password Visibility & Admin | `client/src/components/common/Input.jsx`, `client/src/components/layout/Header.jsx`, `server/utils/seedAdmin.js` | Playwright UI + `npm test` + `seed:admin` | Eye toggle flips `password` ↔ `text`; admin login shows `Admin` badge; `npm run seed:admin` idempotent | **PASS** |
| Responsive UI | `client/src/components/layout/*`, `client/src/pages/*` | Playwright headless Chrome | Zero horizontal overflow (`scrollWidth <= innerWidth`) across `/`, `/products`, `/sales` at `1366px`, `768px`, `375px`; mobile drawer verified | **PASS** |

---

## 3. Acceptance Test Results

Executed `cd server && npm test` (against `MongoMemoryReplSet`, WiredTiger) and `cd server && npm run test:standalone` (against standalone `MongoMemoryServer`):

- **SKU Validation (Test A):** **PASS** (`ELE-0042-3`, `STA-1907-2`, `ACC-0008-3`, `ELE-0016-X` → `201`; `ELE-0042-4`, `STA-0042-3`, `ele-0042-3`, `STA-1907-2` under Electronics → `400`).
- **Costing & Mass Assignment (Test B):** **PASS** (`qty=12`, `stockValue=135600` paise / `₹1,356.00`, `avgCost=11300` paise / `₹113.00`, sell `13` rejected `400`; tampered `quantity`/`stockValue` on POST/PUT ignored).
- **GST (Test B):** **PASS** (`taxable=76271` / `₹762.71`, `gst=13729` / `₹137.29`, `costRemoved=66000` / `₹660.00`, `profit=10271` / `₹102.71`).
- **Concurrency (Test C):** **PASS** (`[201, 400]` on `Promise.all([saleOf5(), saleOf5()])`, final `quantity=0`, `stockValue=0`, `1` Sale movement; passed on both replica set and standalone).
- **IST Timezone (Test D):** **PASS** (`2026-12-08T19:00:00Z` → `9 December 2026`, inclusive IST calendar range filtering verified).
- **Low Stock (Test E):** **PASS** (`qty=5, threshold=5` not low; `qty=4` low; `qty=6` not low).
- **Ownership (Test F):** **PASS** (`403` on cross-owner read/update/delete/movement access).
- **Cascade Deletion (Test G):** **PASS** (product & movements deleted; other owners' movements unaffected; verified on both replica set and standalone).
- **Authentication (Test H):** **PASS** (bcrypt hash, duplicate email `400`, wrong password `401`, missing/invalid token `401`, `/auth/me` `200`).
- **Standalone Compensating Rollback:** **PASS** (simulated `Movement.create` error restored `quantity=9, stockValue=99000`).

---

## 4. Frontend Verification

Executed automated headless Chrome (`playwright-core` against installed Chrome binary) driving the live Vite (`:5173`) + Express (`:5000`) + local MongoDB `rs0` stack:

- **1366×900 (Desktop):** Verified Login + eye visibility toggle, Admin badge, Logout, Registration, Dashboard 6 KPI cards, invalid SKU inline field error (`ELE-0042-4`), valid product creation (`ELE-0042-3`), product edit, Stock In (`10@₹100`, `5@₹130`), Sale (`6` units showing `₹762.71` / `₹137.29` / `₹102.71` / `₹990.00`), Adjustment (`+1`), movement type filter (`Sales`), Sales report, mid-session invalid token redirect to `/login`, product delete confirmation dialog, and EmptyState. Zero horizontal overflow (`scrollWidth <= innerWidth`).
- **768×1024 (Tablet):** Verified `/`, `/products`, `/sales` with zero horizontal overflow.
- **375×812 (Mobile):** Verified `/`, `/products`, `/sales` with zero horizontal overflow and verified mobile navigation drawer open/close controls.
- **Console Errors:** Zero unexpected console errors after adding inline SVG favicon.
- **Production Bundle (`cd client && npm run build`):** Built cleanly in `10.69s` (`dist/`).

---

## 5. Security Findings

- **Fixed — Permissive CORS callback (`server/app.js`):** Previously returned `callback(null, true)` even for disallowed origins. Fixed to return `callback(null, false)` unless origin is empty or in `CLIENT_ORIGIN` / `VERCEL_URL`.
- **Fixed — Mid-session JWT Expiry State (`client/src/api/axios.js` & `client/src/context/AuthContext.jsx`):** Previously cleared `localStorage` on `401` without resetting React auth state. Fixed via `stocksmart:unauthorized` window event listener triggering `logout()` and immediate redirect to `/login`.
- **Verified Safe — Password & JWT Handling:** `User` password has `select: false` + `toJSON` deletion; `JWT_SECRET` required at startup (`server.js` exits if missing; `api/index.js` returns `500` if missing); `register` cannot escalate `role` (`admin` only seeded from server env vars); `owner` always derived from verified JWT `req.userId`.
- **Verified Safe — Mass Assignment & Price Tampering:** `createProduct` hardcodes `quantity: 0, stockValue: 0, owner: req.userId`; `updateProduct` whitelists editable fields only; `sale` movements always read `product.sellingPrice` from MongoDB.
- **Verified Safe — Secrets Hygiene:** `.env` files are gitignored; `git status` and tracked files contain zero secrets or MongoDB credentials.

---

## 6. Bugs Discovered & Fixes Applied

1. **`server/app.js` CORS Bypass:** Fixed disallowed-origin branch from `callback(null, true)` to `callback(null, false)` and added `VERCEL_URL` support.
2. **`client/src/api/axios.js` & `client/src/context/AuthContext.jsx` 401 Expiry Handling:** Added `stocksmart:unauthorized` event dispatch on `401` responses so React state clears immediately and redirects to `/login`.
3. **`server/controllers/movementController.js` Standalone Rollback:** Added compensating `$inc` rollback in `executeAtomicPipelineMovement` if `Movement.create` fails after `Product.findOneAndUpdate`.
4. **`server/scripts/local-mongo.js` Stdout Pipe Stall:** Changed `stdio: ['ignore', 'pipe', 'pipe']` (unconsumed pipe filled 64KB buffer and stalled `mongod`) to `stdio: 'ignore'`.
5. **`client/index.html` Favicon 404:** Added inline SVG favicon to eliminate browser `404` console error on `/favicon.ico`.
6. **`api/index.js` & `server/config/db.js` Serverless Resolution:** Fixed `api/index.js` module resolution by exporting `isDbConnected` from `server/config/db.js` instead of importing `mongoose` from root where no root `node_modules` exists.

---

## 7. Remaining Limitations

1. **Vercel Cloud Deployment Requires User Auth & Atlas DB:** `vercel login` is not authenticated in this environment (`Error: The specified token is not valid`) and live deployment requires a cloud `MONGODB_URI` (e.g., MongoDB Atlas) configured in Vercel Environment Variables.
2. **Standalone MongoDB Atomicity Ceiling:** Without a replica set, MongoDB cannot wrap `Product` and `Movement` writes in a single ACID transaction; an abrupt process crash between `Product.findOneAndUpdate` and `Movement.create` cannot be rolled back automatically. Production must use a replica set.
3. **Chunk Size Notice:** Vite production build notes `index-*.js` is `711.32 kB` (due to Recharts bundle) — functional, optional code-splitting not added to avoid unnecessary refactoring.

---

## 8. Exact Commands to Run the Project

```bash
# 1. Install dependencies
cd server && npm install
cd ../client && npm install

# 2. Configure environment variables
# Copy server/.env.example -> server/.env (set JWT_SECRET, MONGODB_URI, optional ADMIN_*)

# 3. Start local MongoDB replica set (or use MongoDB Atlas in server/.env)
cd ../server
npm run db:local

# 4. Start backend (new terminal)
cd server
npm start

# 5. Start frontend (new terminal)
cd client
npm run dev

# 6. Run automated tests
cd server
npm test                 # Replica set acceptance suite (10/10)
npm run test:standalone  # Standalone fallback suite (4/4)
```

---

## 9. Final Git Status & Commit History

Verified via `git status` and `git log --oneline` (no `.env`, no secrets, no `node_modules` tracked):

- `cc798db` `chore: add Vercel serverless config and update audit docs`
- `0fad6d3` `fix: harden CORS, 401 expiry redirect, standalone rollback, and favicon`
- `3992c0a` `feat: add seeded admin account and password visibility eye toggle`
- `ae85f1d` `test: verify acceptance scenarios and add README documentation`
- `55e7c81` `feat: build React inventory management interface`
- `6a49778` `feat: implement atomic inventory movements, GST, and reports`
- `0869f47` `feat: implement product management and SKU validation`
- `a17f2a9` `feat: implement authentication and authorization`
- `118d4c4` `feat: configure MongoDB and database models`
- `2bf3378` `chore: initialize MERN project structure`

---

## 10. Final Assessment Readiness

**Ready for code review, acceptance grading, and GitHub publication.**  
Live cloud deployment on Vercel is ready structurally (`vercel.json` + `api/index.js`) and awaits only your `vercel login` authentication and cloud `MONGODB_URI` (MongoDB Atlas) environment variable configuration.
