# QuickCart

QuickCart is a full-stack **MERN** e-commerce platform I built for my Software Developer Intern technical assessment. The main goal wasn't just to build another store — it was to tackle **slow product search** and measure honestly what actually makes search faster on a **12,000-product** MongoDB catalog.

- **GitHub:** [https://github.com/Tejaswini2416/Quick_Cart](https://github.com/Tejaswini2416/Quick_Cart)
---

## Features & Functionality

### Storefront & Shopping
- **Home Page**: Shows live counts pulled straight from MongoDB (`12,000+` products, `8` categories, `24+` brands), quick search pills, Best Selling Products, and category browsing.
- **Catalog & Search Results**: Grid/list toggle, collapsible filters (category, brand, min/max price, rating, in-stock), sorting (`relevance`, `bestseller`, `price_asc`, `price_desc`, `rating_desc`, `newest`), server-side pagination, loading skeletons, and empty/error states.
- **Product Details**: Specs, SKU, stock availability, quantity picker, clickable tags, and Add to Cart.
- **Auth & Roles**: Sign up, sign in, and `GET /api/auth/me` using JWT Bearer tokens and `bcryptjs` hashing, with separate `user` and `admin` permissions.
- **Persistent Cart**: Saved in MongoDB per user with quantity updates, removal, stock validation, and server-side totals (free shipping above ₹999).
- **User & Admin Dashboards**: Shoppers see their account and saved cart; admins can create and delete products (which automatically clears the search cache).

### Product Search Engine
- **300ms debounce** so typing doesn't spam the backend on every keystroke.
- **Split 2-column autocomplete** with bolded matching text suggestions on the left and quick product cards (with Add to Cart) on the right.
- **`AbortController`** cancels outdated requests, and identical consecutive queries are skipped.
- **Three clearly separated search modes** (so we never pretend different search methods behave identically):
  - **Prefix (`searchPrefixes` multikey B-tree / `nameLower`)**: Fast `IXSCAN` for word-start matching like `cam` → `camera`. Does not match mid-word substrings.
  - **Token (`$text`)**: Weighted MongoDB text index for whole/stemmed multi-word keywords with relevance ranking.
  - **Substring (`$regex`)**: Unanchored regex matching anywhere in text, explicitly kept as `COLLSCAN` since normal B-tree and text indexes don't accelerate it.
- **Query tuning**: Card/suggestion field projections, `.lean()` on read-only queries, compound **ESR** (Equality → Sort → Range) indexes, and a lightweight **in-memory LRU cache with TTL** (Redis stays optional).

### Performance Console (`/performance`)
A dark observability view with two tabs (**Overview** and **DB Call Metrics**) that lets you run four isolated benchmarks live against the database and inspect `p50`/`p95`/`p99` charts, per-iteration traces, cache hit/miss counters, active indexes, and real `explain("executionStats")` output.

---

## Technologies Used

- **Frontend:** React 19, Vite 8 (`v8.4.4`), JavaScript, React Router v7, Axios, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Recharts 3
- **Backend:** Node.js `v22.18.0`, Express 5 (MVC layout)
- **Database:** MongoDB `7.0.24`, Mongoose 8
- **Auth & Security:** `jsonwebtoken`, `bcryptjs`, `zod`, `helmet`, `cors`, `express-rate-limit`
- **Caching:** Built-in in-memory LRU TTL cache (optional Redis via `REDIS_URL`)
- **Testing & API Tooling:** Vitest 3 (`v3.2.7`), Supertest 7, `mongodb-memory-server`, Postman collection

---

## Application Architecture

Every search request checks the in-memory cache first. On a **cache hit**, the server returns immediately with `0` database queries; on a **cache miss**, it queries MongoDB using the right index plan, stores the response in cache for the TTL window, and returns it with `X-Query-Time-Ms` and `X-Cache` headers.

```mermaid
flowchart TD
    User["React 19 Frontend (Vite 8 + Tailwind CSS v4)"]
    Debounce["useDebounce (300ms) + AbortController"]
    API["Express 5 API (Helmet · CORS · Rate Limit · Auth · Zod)"]
    SearchSvc["searchService.js (Query Spec + Cache Key)"]
    CacheCheck{"In-Memory LRU Cache Lookup"}
    Hit["Cache HIT → Return Immediately (0 DB Queries)"]
    Miss["Cache MISS → Run Indexed MongoDB Query"]
    Mongo[("MongoDB (12,000 Products + 11 Indexes)")]
    CacheUpdate["Save Response to Cache (TTL = 60s)"]
    Resp["JSON Response + X-Query-Time-Ms + X-Cache"]

    User --> Debounce --> API --> SearchSvc --> CacheCheck
    CacheCheck -->|"HIT"| Hit --> Resp
    CacheCheck -->|"MISS"| Miss --> Mongo --> CacheUpdate --> Resp
    Resp --> User
```

### Folder Structure

```text
quick_cart/
├── client/                              # React 19 + Vite 8 + Tailwind v4
│   ├── public/images/products/          # Product image assets
│   └── src/
│       ├── api/                         # Axios instance + endpoint helpers
│       ├── components/                  # Navbar, Footer, SearchBar, FilterSidebar, ProductCard
│       ├── context/                     # AuthContext, CartContext
│       ├── hooks/                       # useDebounce
│       ├── pages/                       # Home, Catalog/Search, Details, Cart, Auth, Dashboards, Performance
│       ├── routes/                      # ProtectedRoute
│       └── utils/                       # Currency & latency formatters
├── server/                              # Express 5 + Mongoose 8 MVC
│   └── src/
│       ├── config/                      # env.js, db.js
│       ├── models/                      # User, Product, Cart, BenchmarkRun
│       ├── controllers/                 # auth, product, cart, performance
│       ├── routes/                      # auth, product, cart, performance
│       ├── middleware/                  # auth, rateLimiter, errorHandler
│       ├── services/                    # searchService, cacheService, benchmarkService
│       ├── utils/                       # ApiError, stats, textUtils, validators
│       ├── scripts/                     # seedProducts.js, devWithMemoryDb.js, runBenchmark.js
│       └── tests/                       # health.test.js, api.integration.test.js
├── docs/screenshots/                    # Application screenshots
├── postman/QuickCart.postman_collection.json
├── README.md
└── package.json                         # Root scripts
```

---

## Screenshots & Demonstration

### Home Page
![QuickCart Home Page](docs/screenshots/home-page.png)

### Catalog & Faceted Filters (`0.26 ms` Cache HIT on 12,000 Products)
![QuickCart Catalog and Filters](docs/screenshots/catalog-filters.jpg)

### Performance Console — Benchmark Running
![QuickCart Performance Console Running](docs/screenshots/performance-running.png)

### Performance Console — Isolated Comparison Cards
![QuickCart Performance Comparison Cards](docs/screenshots/performance-overview-cards.png)

### Performance Console — Latency Charts & Key Operations
![QuickCart Performance Charts](docs/screenshots/performance-charts.png)

### User Dashboard
![QuickCart User Dashboard](docs/screenshots/user-dashboard.png)

### Shopping Cart
![QuickCart Shopping Cart](docs/screenshots/shopping-cart.png)

### Quick 1–2 Minute Walkthrough
1. Open the home page to show live catalog totals (`12,000+` products, `8` categories, `24+` brands).
2. Type `cam` in the search bar to show the **300ms debounce**, **`AbortController`** cancellations (DevTools Network tab), and split autocomplete dropdown.
3. Submit the search, apply Category / Price / Rating / In-Stock filters, and switch between `prefix`, `token`, and `substring` search modes.
4. Sign in as `user@quickcart.dev`, add items to the cart, adjust quantities, and refresh to verify MongoDB persistence.
5. Open `/performance`, run a benchmark, and switch to **DB Call Metrics** to compare `COLLSCAN` vs `IXSCAN` / `TEXT`.

---

## Database Schema & Indexing

Collections: **`users`**, **`products`**, **`carts`**, and **`benchmarkruns`**.

The seeded `products` collection has **11 total indexes** (8 defined explicitly for search/filtering, 2 unique field indexes, and MongoDB's default `_id_` index):

| Index Name | Key Pattern | Type | What It Optimizes |
| :--- | :--- | :--- | :--- |
| `product_text_idx` | `{ name: "text", brand: "text", category: "text", tags: "text", description: "text" }` *(weights: `10, 5, 4, 3, 1`)* | **Text** | Multi-word keyword search (`$text`) with relevance scoring |
| `product_prefix_sold_idx` | `{ searchPrefixes: 1, soldCount: -1 }` | **Multikey + Compound B-tree** | Prefix autocomplete sorted by best sellers |
| `product_name_lower_idx` | `{ nameLower: 1 }` | **Single-field B-tree** | Left-anchored name prefix queries (`^term`) |
| `product_cat_price_idx` | `{ isActive: 1, category: 1, price: 1 }` | **Compound ESR** | Category filter + price range/sort |
| `product_cat_rating_price_idx` | `{ isActive: 1, category: 1, rating: -1, price: 1 }` | **Compound ESR** | Category filter + highest-rated & price sort |
| `product_brand_price_idx` | `{ isActive: 1, brand: 1, price: 1 }` | **Compound ESR** | Brand filter + price range/sort |
| `product_newest_idx` | `{ isActive: 1, createdAt: -1 }` | **Compound B-tree** | Newest products sort |
| `product_bestseller_idx` | `{ isActive: 1, soldCount: -1 }` | **Compound B-tree** | Best Sellers showcase & default sort |
| `sku_1` / `slug_1` | `{ sku: 1 }` / `{ slug: 1 }` | **Unique B-tree** | Unique SKU enforcement & slug lookups |
| `_id_` | `{ _id: 1 }` | **Default Primary** | Lookups by ObjectId |

---

## Actual Benchmark Results

All numbers below come directly from **`npm run benchmark:demo`** (zero fabricated values).

### Test Environment
- **OS:** Windows 10 (`Windows_NT 10.0.19045 x64`)
- **CPU:** Intel Core i7-6600U @ 2.60GHz (4 cores)
- **RAM:** 7.9 GB
- **Node.js:** `v22.18.0`
- **MongoDB:** `7.0.24` (`mongodb-memory-server`)
- **Catalog:** `12,000` seeded products (`11` indexes)
- **Iterations:** `15` measured runs + `3` unmeasured warm-up runs per variant

### 1. Prefix Search — `q="camera"` (`1,500` matches, parity OK: `true`)
- **Baseline `explain("executionStats")`:** `COLLSCAN` — `docsExamined=12000`, `keysExamined=0`, `nReturned=12`, `execMs=188`
- **Indexed `explain("executionStats")`:** `IXSCAN` — **`docsExamined=12`**, **`keysExamined=12`**, `nReturned=12`, **`execMs=9`** *(1,000× fewer docs examined)*

| Variant | Cache Mode | Avg (ms) | P50 (ms) | P95 (ms) | P99 (ms) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `baseline` | `cache-bypassed` | 248.062 | 225.850 | 378.926 | 378.926 |
| `indexed` | `cache-bypassed` | 73.701 | 74.775 | 139.504 | 139.504 |
| `indexedLean` | `cache-bypassed` | 75.972 | 64.223 | 180.054 | 180.054 |
| `optimizedCached` | `app-cache-enabled` | 0.007 | 0.004 | 0.032 | 0.032 |

**Isolated improvements (avg):** Indexing **`70.29%`** · Projection + `.lean()` **`-3.08%`** · App caching **`99.99%`** · Combined **`100%`**

### 2. Token Search (`$text`) — `q="wireless security camera"` (`1,748` matches, parity OK: `true`)
- **Baseline `explain("executionStats")`:** `TEXT` — `docsExamined=3496`, `keysExamined=3364`, `nReturned=12`, `execMs=108`
- **Indexed `explain("executionStats")`:** `TEXT` — `docsExamined=3496`, `keysExamined=3364`, `nReturned=12`, **`execMs=59`**

| Variant | Cache Mode | Avg (ms) | P50 (ms) | P95 (ms) | P99 (ms) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `baseline` | `cache-bypassed` | 159.870 | 174.047 | 230.568 | 230.568 |
| `indexed` | `cache-bypassed` | 87.981 | 86.452 | 147.520 | 147.520 |
| `indexedLean` | `cache-bypassed` | 97.246 | 93.341 | 150.148 | 150.148 |
| `optimizedCached` | `app-cache-enabled` | 0.003 | 0.003 | 0.004 | 0.004 |

**Isolated improvements (avg):** Indexing/query path **`44.97%`** · Projection + `.lean()` **`-10.53%`** · App caching **`100%`** · Combined **`100%`**

### 3. Structured Filter — `category="Electronics"`, `₹1,000–₹15,000` (`1,500` matches, parity OK: `true`)
- **Baseline `explain("executionStats")`:** `COLLSCAN` — `docsExamined=12000`, `keysExamined=0`, `nReturned=12`, `execMs=68`
- **Indexed `explain("executionStats")`:** `IXSCAN` — **`docsExamined=100`**, **`keysExamined=100`**, `nReturned=12`, **`execMs=7`** *(120× fewer docs examined)*

| Variant | Cache Mode | Avg (ms) | P50 (ms) | P95 (ms) | P99 (ms) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `baseline` | `cache-bypassed` | 154.790 | 149.288 | 234.357 | 234.357 |
| `indexed` | `cache-bypassed` | 58.841 | 53.406 | 99.699 | 99.699 |
| `indexedLean` | `cache-bypassed` | 34.720 | 35.177 | 59.816 | 59.816 |
| `optimizedCached` | `app-cache-enabled` | 0.003 | 0.003 | 0.004 | 0.004 |

**Isolated improvements (avg):** Indexing **`61.99%`** · Projection + `.lean()` **`40.99%`** · App caching **`99.99%`** · Combined **`100%`**

### Benchmark Methodology & What the Numbers Actually Show
- **Equivalent queries:** All four variants run the exact same MongoDB filter built by `buildQuerySpec()` with identical sort, limit, and dataset. For non-`$text` queries, the baseline forces a scan via `.hint({ $natural: 1 })` instead of changing what gets matched.
- **Result parity:** Every run checks that `totalMatches` is identical across all four variants (`parityOk: true` in every scenario above).
- **`cache-bypassed` vs `app-cache-enabled`:** I call the uncached runs **`cache-bypassed`** rather than "cold-cache" because OS and WiredTiger memory pages aren't purged between runs — only the Node.js application cache is bypassed vs enabled.
- **Why `.lean()` + projection helped in Filter (`+40.99%`) but fluctuated in Prefix/Token (`-3.08%` / `-10.53%`):** On a 12-document page, `countDocuments()` runs in parallel with `find()`, so for broad prefix/text queries (`1,500–1,748` matches) variance in the count step and occasional tail spikes (`p95: 180 ms`) can outweigh hydration savings on a 4-core laptop. On the faster `filter` query, the savings showed up clearly across avg, p50, and p95.
- **Why substring regex stays `COLLSCAN`:** Normal B-tree indexes only speed up exact values or left-anchored prefixes (`^term`), and `$text` only indexes whole tokenized words. Unanchored regex (`.*term.*`) requires scanning all documents unless you move to MongoDB Atlas Search or an n-gram index.
- *(Note: Running plain `npm run benchmark` against `mongodb://127.0.0.1:27017/quickcart` fails with `ECONNREFUSED` when local MongoDB isn't started; `npm run benchmark:demo` avoids that by spinning up `mongodb-memory-server` automatically.)*

---

## API Reference & Examples

Base URL: `http://localhost:5000/api` (or `http://localhost:5001/api` in `dev:demo` mode).
A ready-to-import collection lives at [QuickCart.postman_collection.json](postman/QuickCart.postman_collection.json).

### Register / Login
`POST /api/auth/register`
```json
{
  "name": "Asha Verma",
  "email": "asha@example.com",
  "password": "Password123"
}
```
`201 Created`:
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "_id": "6763f1a2c9e1234567890abc",
    "name": "Asha Verma",
    "email": "asha@example.com",
    "role": "user"
  }
}
```

### Search Products With Filters
`GET /api/products/search?q=cam&searchType=prefix&category=Cameras%20%26%20Security&minPrice=1000&maxPrice=10000&minRating=4&inStock=true&sort=price_asc&page=1&limit=12`

`200 OK`:
```json
{
  "success": true,
  "products": [
    {
      "_id": "6763f1b0c9e1234567890def",
      "name": "SafeHome Wireless Security Camera ZV1000",
      "category": "Cameras & Security",
      "brand": "SafeHome",
      "price": 2999,
      "rating": 4.7,
      "reviewCount": 120,
      "stock": 15
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 12,
    "total": 120,
    "totalPages": 10,
    "hasPrev": false,
    "hasNext": true
  },
  "meta": {
    "query": "cam",
    "searchType": "prefix",
    "mode": "optimized",
    "cacheHit": false,
    "queryTimeMs": 14.23,
    "dbQueries": 3
  }
}
```

### Add / Update Cart Item (Protected)
`POST /api/cart` with `Authorization: Bearer <token>`:
```json
{ "productId": "6763f1b0c9e1234567890def", "quantity": 2 }
```
`200 OK`:
```json
{
  "success": true,
  "cart": {
    "items": [
      {
        "productId": "6763f1b0c9e1234567890def",
        "name": "SafeHome Wireless Security Camera ZV1000",
        "price": 2999,
        "quantity": 2,
        "lineTotal": 5998
      }
    ],
    "itemCount": 2,
    "subtotal": 5998,
    "shipping": 0,
    "total": 5998
  }
}
```
Use `PUT /api/cart/:productId` with `{ "quantity": 1 }` (`0` removes the item).

### Admin Product Creation (Admin Only)
`POST /api/products` with `Authorization: Bearer <admin-token>`:
```json
{
  "name": "VoltEdge Mechanical Keyboard K65 Pro",
  "sku": "QC-99901",
  "description": "Compact 65% wireless mechanical keyboard with tactile switches.",
  "category": "Electronics",
  "brand": "VoltEdge",
  "price": 4999,
  "stock": 25
}
```
Returns `201 Created` and invalidates the search cache automatically.

### Auth & Validation Errors
- `401 Unauthorized` — `{ "success": false, "message": "Authentication required. Please log in." }`
- `403 Forbidden` — `{ "success": false, "message": "You do not have permission to perform this action." }`
- `400 Bad Request` — `{ "success": false, "message": "Invalid search parameters", "details": { "minPrice": ["minPrice cannot be greater than maxPrice"] } }`

---

## Testing Summary

Tests use **Vitest 3 (`v3.2.7`)**, **Supertest 7**, and **`mongodb-memory-server`** (no manual MongoDB service required):

| Category | File | Tests | Status | What's Covered |
| :--- | :--- | :---: | :---: | :--- |
| Health & 404 | `health.test.js` | 2 | **2 passed** (`193 ms`) | `GET /api/health`, unknown route JSON 404 |
| Authentication | `api.integration.test.js` | 5 | **5 passed** | Register, duplicate 409, second user, bad password 401, `/api/auth/me` |
| Product CRUD & RBAC | `api.integration.test.js` | 3 | **3 passed** | 401/403 guards, admin create/update/delete, unknown ID 404 |
| Search, Filters & Pagination | `api.integration.test.js` | 7 | **7 passed** | Suggestions, `$text`, substring + regex injection, filters, invalid range 400, sort + pagination, empty query |
| Cart & Ownership | `api.integration.test.js` | 1 | **1 passed** | Add/update/remove, server totals, out-of-stock 400, cross-user isolation |
| Performance & Stats | `api.integration.test.js` | 2 | **2 passed** | 4 isolated runs, `parityOk`, `explain("executionStats")`, index & cache stats |

Actual `npm run test:server` output:
```text
 ✓ src/tests/api.integration.test.js (18 tests) 9049ms
 ✓ src/tests/health.test.js (2 tests) 193ms

 Test Files  2 passed (2)
      Tests  20 passed (20)
   Duration  35.72s (transform 2.10s, setup 0ms, collect 17.73s, tests 9.24s, environment 2ms, prepare 3.44s)
```

---

## Security Implementation

- **JWT Auth:** Signed with `JWT_SECRET`, payload `{ sub, role }`, default expiry `7d`. Verified in `protect` middleware (`Authorization: Bearer <token>`), fetching the user without `passwordHash`.
- **Password Hashing:** `bcryptjs` with **10 salt rounds**; `passwordHash` uses `select: false` and is removed in `toJSON`.
- **Admin RBAC:** `authorize('admin')` protects `POST`, `PUT`, and `DELETE /api/products`.
- **Ownership Isolation:** All `/api/cart` endpoints require `protect` and filter strictly by `userId: req.user._id`.
- **Validation & Query Safety:** `zod` validates request bodies and query params (clamping pagination and rejecting `minPrice > maxPrice`), and `escapeRegex()` escapes user regex characters to block injection/ReDoS.
- **Hardening:** `express-rate-limit` limits auth (`30 / 15m`), search (`120 / min`), and benchmark (`12 / min`) routes; `helmet()` adds security headers; JSON body size is capped at `100kb`; stack traces stay hidden outside development; `.env` is gitignored.

---

## Setup & Installation

```bat
:: 1. Install backend and frontend dependencies
npm run install:all

:: 2. Create backend environment file (PowerShell: Copy-Item server\.env.example server\.env)
copy server\.env.example server\.env
```

Edit `server\.env` and set a strong `JWT_SECRET` (plus `MONGO_URI` if using MongoDB Atlas or local MongoDB).

---

## Instructions to Run the Application

### Option A — Quick Demo Mode (No Local MongoDB Needed)
Starts `mongodb-memory-server`, seeds `12,000` products + `11` indexes + demo accounts (`user@quickcart.dev` / `User@1234`, `admin@quickcart.dev` / `Admin@1234`).

**Terminal 1 (Backend on port `5001`):**
```bat
set PORT=5001 && npm run dev:demo
```

**Terminal 2 (Frontend proxied to `5001`):**
```bat
set VITE_API_TARGET=http://localhost:5001 && npm run dev:client
```

### Option B — Persistent MongoDB (Local or Atlas)
```bat
npm run seed          :: Seed 12,000 products + demo users + indexes
npm run dev:server    :: Backend on http://localhost:5000
npm run dev:client    :: Frontend on http://localhost:5173
```

### Tests, Build & Benchmarks
```bat
npm run test:server      :: Vitest + Supertest (uses mongodb-memory-server)
npm run build:client     :: Vite 8 production build
npm run benchmark:demo   :: Full CLI benchmarks with system info & explain() stats
npm run benchmark        :: Same benchmarks against configured MONGO_URI
```

---

## Deployment

- **Database (MongoDB Atlas):** Create a free M0 cluster, add a DB user, allowlist the backend host IP, and copy the `mongodb+srv://...` URI. Run `npm run seed` once against Atlas.
- **Backend (Render / Railway):** Root directory `server`, build `npm install`, start `npm start`. Set `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=7d`, and `CLIENT_URL=<frontend-origin>` (no trailing slash — required for production CORS).
- **Frontend (Vercel / Netlify):** Root directory `client`, build `npm run build`, output `dist`, env var `VITE_API_BASE_URL=https://<backend-domain>/api`.

---

## Troubleshooting

- **`ECONNREFUSED 127.0.0.1:27017`:** Local MongoDB isn't running. Start it (`C:\Windows\System32\net.exe start MongoDB` or `services.msc`), set an Atlas `MONGO_URI` in `server\.env`, or run `npm run dev:demo` / `npm run benchmark:demo`.
- **`Route not found` on Login / Vite picks port `5174`:** Another app is already using port `5000` or `5173`. Use `set PORT=5001 && npm run dev:demo` and `set VITE_API_TARGET=http://localhost:5001 && npm run dev:client`.
- **`net` / `powershell` / `Copy-Item` not recognized:** Either you're in `cmd.exe` (use `copy`) or `C:\Windows\System32` is missing from Windows `PATH`.
- **`mongodb-memory-server` download hangs:** Check internet/firewall or let Windows Defender trust `node_modules/.cache/mongodb-binaries`, or set `MONGO_URI_TEST` to a real MongoDB instance.
- **Missing `JWT_SECRET`:** Copy `server\.env.example` to `server\.env` and set a secret string.
- **Peer dependency conflicts on install:** Keep `recharts@^3.0.0` with `react-is@^19.1.0` for React 19 compatibility.
- **GitHub push auth error:** GitHub requires a Personal Access Token (PAT) instead of your account password — never commit or share tokens.

---

## Project Completion Checklist

**Implemented & Verified**
- [x] `server/` and `client/` install cleanly (`client/`: 0 vulnerabilities)
- [x] Frontend production build passes (`vite v8.4.4`, `2,279` modules, `5.49s`)
- [x] Automated backend test suite passes (**`Test Files: 2 passed (2)`**, **`Tests: 20 passed (20)`**)
- [x] Home, Catalog (`0.26 ms` cache hit), Performance Console, User Dashboard, and Shopping Cart verified live in browser with screenshots committed in `docs/screenshots/`
- [x] All 13 product images committed under `client/public/images/products/`
- [x] Full CLI benchmark completed on `12,000` products / `11` indexes with real `explain("executionStats")` and hardware details recorded above
- [x] Secrets protected via `.gitignore` and project pushed cleanly to GitHub (`main`)

**Pending Optional Polish**
- [ ] Live autocomplete, product details, and `DB Call Metrics` tab screenshots
- [ ] 1–2 minute demo video link

**Planned / Out of Scope**
- [ ] Cloud deployment (Vercel / Render / MongoDB Atlas)
- [ ] Real checkout / payment processing
- [ ] Shared Redis cache adapter for multi-instance deployments
- [ ] MongoDB Atlas Search n-gram analyzer for indexed mid-word substring search
- [ ] Cursor-based pagination for deep pages

---

## AI Development Experience (Using Code0)

I used **Code0** as a pair-programming tool throughout QuickCart — mostly to move faster on boilerplate and double-check edge cases, while testing and questioning the output against real MongoDB behavior.

### 5 Specific Tasks Where I Used Code0

1. **Architecture & Search Semantics:** Drafted the initial MVC structure, REST endpoints, and ER diagram with Code0, then tightened the design so token search (`$text`), prefix autocomplete (`searchPrefixes`), and unanchored substring regex (`COLLSCAN`) are clearly separated instead of lumped together as "indexed search".
2. **Benchmark Harness & `explain()` Bug Fix:** Built the four-way isolated benchmark runner (`benchmarkService.js`) with Code0 using `cache-bypassed` terminology and result parity checks. While auditing it, we caught and fixed a real MongoDB bug where sorting `$text` queries by `{ score: { $meta: 'textScore' } }` inside `explain()` required `$meta: 'textScore'` in the projection.
3. **Environment & Compatibility Fixes:** Used Code0 to debug real issues as they came up — bumping `recharts` to `^3.0.0` (+ `react-is`) for React 19 compatibility, switching to `cmd.exe` commands, adding `mongodb-memory-server` for zero-setup tests and `--demo` runs, and tracking down a port `5000` collision causing `"Route not found"` during login.
4. **Frontend UI & Live Search:** Scaffolded the React 19 + Tailwind CSS v4 storefront, dark APM `/performance` console, and `SearchBar` (300ms debounce, `AbortController`, duplicate query skipping, and 2-column autocomplete).
5. **Testing, API Collection & Documentation:** Put together the Supertest integration suite, Postman collection, and this README — making sure to report real numbers honestly (including the `-3.08%` / `-10.53%` `.lean()`+projection variance on prefix/token runs alongside the `+40.99%` gain on filter queries).

---

## Known Limitations

- Arbitrary mid-word substring regex (`.*term.*`) still causes `COLLSCAN` on standard MongoDB indexes; **MongoDB Atlas Search** is the right tool for that at scale.
- Offset pagination (`skip`/`limit`) slows down on very deep pages compared to cursor-based pagination.
- The in-memory cache lives inside a single Node.js process; a multi-server deployment would need Redis.
- Payment/checkout is intentionally left out for this assessment.
