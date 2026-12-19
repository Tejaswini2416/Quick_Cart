# QuickCart — High-Performance MERN E-commerce Platform

QuickCart is a full-stack **MERN** e-commerce platform built as a Software Developer Intern technical assessment with a core engineering focus: **solving slow product search and demonstrating measurable, honest search performance optimization** across a deterministic catalog of **12,000 products**.

- **GitHub Repository:** [https://github.com/Tejaswini2416/Quick_Cart](https://github.com/Tejaswini2416/Quick_Cart)
- **Live Deployment URL:** *Not deployed yet — see [Deployment](#deployment) section below.*
- **Demo Video (1–2 min):** *Pending upload — add YouTube / Loom link here covering search, filters, cart, authentication, and live performance benchmarking.*

---

## Table of Contents

1. [Features & Functionality](#features--functionality)
2. [Technologies Used](#technologies-used)
3. [Application Architecture](#application-architecture)
4. [Screenshots & Demonstration](#screenshots--demonstration)
5. [Database Schema & Indexing Strategy](#database-schema--indexing-strategy)
6. [Benchmark Results & Methodology](#benchmark-results--methodology)
7. [API Reference & JSON Examples](#api-reference--json-examples)
8. [Testing Summary](#testing-summary)
9. [Security Implementation](#security-implementation)
10. [Setup, Installation & Run Instructions](#setup-installation--run-instructions)
11. [Deployment](#deployment)
12. [Troubleshooting](#troubleshooting)
13. [Project Completion Checklist](#project-completion-checklist)
14. [AI Development Experience (Using Code0)](#ai-development-experience-using-code0)
15. [Known Limitations](#known-limitations)

---

## Features & Functionality

### E-commerce Storefront
- **Editorial Home Page**: Warm-minimal hero banner with live MongoDB catalog counts (`12,000+` products, `8` categories, `24+` brands), quick search bar, popular search pills, Best Selling Products showcase, and category browser.
- **Product Listing & Search Results Page**: Grid/List layout toggle, collapsible facet sidebar (Category, Brand, Min/Max Price, Customer Rating, Availability), Search Semantics switcher, server-side sorting (`relevance`, `bestseller`, `price_asc`, `price_desc`, `rating_desc`, `newest`), server-side pagination metadata, loading skeletons, and empty/error states.
- **Product Details Page**: Full product specs, SKU, stock status, quantity selector, tags, and Add to Cart.
- **Authentication & Role-Based Access**: User registration, login, `GET /api/auth/me`, bcrypt password hashing (`bcryptjs`), JWT Bearer auth, protected routes, and role-based access (`user` / `admin`).
- **Persistent Shopping Cart**: Add, increment, update quantity, remove items, server-calculated subtotal/shipping/total (free shipping at ₹999+), stock validation, and strict user-ownership isolation in MongoDB.
- **User & Admin Dashboards**: Account overview for shoppers; product creation & deletion console for admins (automatically invalidating search cache on writes).

### High-Performance Product Search Engine
- **300ms Debounced Live Search**: Prevents excessive API calls while typing.
- **Split 2-Column Autocomplete Dropdown**: Text prefix completions with bolded match highlighting on the left + instant matching product previews with quick Add to Cart on the right.
- **`AbortController` & Duplicate Prevention**: Cancels stale in-flight requests and skips identical consecutive queries.
- **Explicitly Distinct Search Semantics** (never falsely conflated):
  1. **Token-based (`$text`)** — weighted MongoDB inverted text index for whole/stemmed keywords and relevance ranking.
  2. **Prefix autocomplete (`searchPrefixes` multikey B-tree / `nameLower` prefix)** — `IXSCAN` for word-start matching (e.g., `cam` → `camera`), without claiming mid-word substring equivalence.
  3. **Arbitrary substring (`$regex`)** — unanchored case-insensitive regex matching anywhere in text, explicitly kept as `COLLSCAN` without n-gram / Atlas Search indexing.
- **Query-Level Optimizations**: Field projections (`PRODUCT_CARD_PROJECTION`, `PRODUCT_SUGGESTION_PROJECTION`), `.lean()` on read-only paths, compound **ESR** (Equality → Sort → Range) indexes, and a zero-dependency **in-memory LRU cache with TTL** (Redis remains optional).

### Dark APM Performance Console (`/performance`)
- Two dedicated views: **`Overview`** and **`DB Call Metrics`**.
- Runs **four isolated benchmark comparisons** (Indexing, Projection + `.lean()`, Application Caching, and Overall Combined) with `cache-bypassed` terminology, result-count parity verification, high-resolution `process.hrtime.bigint()` timing, Recharts `p50`/`p95`/`p99` percentile bar & trace charts, and live `explain("executionStats")` inspection.

---

## Technologies Used

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8 (`v8.4.4`), JavaScript, React Router v7, Axios, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Recharts 3 |
| **Backend** | Node.js, Express 5 (MVC architecture) |
| **Database** | MongoDB, Mongoose 8 |
| **Security & Auth** | JWT (`jsonwebtoken`), `bcryptjs`, `zod` validation, `escapeRegex()`, `helmet`, `cors`, `express-rate-limit` |
| **Caching** | Built-in In-Memory LRU TTL Cache (optional Redis via `REDIS_URL`) |
| **Testing & Tooling** | Vitest 3 (`v3.2.7`), Supertest 7, `mongodb-memory-server`, Postman collection |

---

## Application Architecture

The search request path checks the in-memory application cache before querying MongoDB, ensuring repeated identical queries return immediately while cache misses hit indexed MongoDB queries and populate the cache.

```mermaid
flowchart TD
    User["User Browser (React 19 + Vite 8 + Tailwind CSS v4)"]
    Debounce["useDebounce (300ms) + AbortController"]
    API["Express 5 API Layer (Helmet · CORS · Rate Limit · Auth · Zod)"]
    SearchSvc["searchService.js (Build Query Spec & Cache Key)"]
    CacheCheck{"In-Memory LRU Cache Lookup"}
    Hit["Cache HIT: Return Cached Payload (0 DB Queries)"]
    Miss["Cache MISS: Query MongoDB"]
    Mongo[("MongoDB (12,000 Products + Indexes)")]
    CacheUpdate["Store Payload in Cache (TTL = 60s)"]
    Resp["HTTP JSON Response + X-Query-Time-Ms + X-Cache"]

    User --> Debounce --> API --> SearchSvc --> CacheCheck
    CacheCheck -->|"HIT"| Hit --> Resp
    CacheCheck -->|"MISS"| Miss --> Mongo --> CacheUpdate --> Resp
    Resp --> User
```

### Folder Structure

```text
quick_cart/
├── client/                              # React 19 + Vite 8 + Tailwind v4
│   ├── public/images/products/          # Local product image assets
│   └── src/
│       ├── api/                         # Axios client + endpoint wrappers
│       ├── components/                  # Navbar, Footer, SearchBar, FilterSidebar, ProductCard
│       ├── context/                     # AuthContext, CartContext
│       ├── hooks/                       # useDebounce
│       ├── pages/                       # Home, Catalog/Search, Details, Cart, Auth, Dashboards, Performance
│       ├── routes/                      # ProtectedRoute
│       └── utils/                       # INR price & latency formatters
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
├── docs/screenshots/                    # Application screenshots embedded below
├── postman/QuickCart.postman_collection.json
├── README.md
└── package.json                         # Root convenience scripts
```

---

## Screenshots & Demonstration

### Home Page
Live catalog overview displaying `12,000+` seeded products, `8` categories, `24+` brands, hero search bar, popular search pills, and search architecture summary.

![QuickCart Home Page](docs/screenshots/home-page.png)

### Search Results & Faceted Filters
Catalog listing showing `All Products (12,000)` served in **`0.26 ms`** (`Cache HIT`) with collapsible price range and category facet filters (`1,500` items per category) and grid/list view toggle.

![QuickCart Catalog and Filters](docs/screenshots/catalog-filters.jpg)

### Performance Console — Live Benchmark Running
Dark APM-style `/performance` console configured for query `camera`, `Prefix (IXSCAN)` semantics, `15 runs (+3 warmup)`.

![QuickCart Performance Console Running](docs/screenshots/performance-running.png)

### Performance Console — Isolated Comparison Cards
Four isolated comparison cards directly from the live run on `12,000` documents with **Result parity check: `PASS (identical match count)`**.

![QuickCart Performance Comparison Cards](docs/screenshots/performance-overview-cards.png)

### Performance Console — Latency Charts & Key Operations Breakdown
`p50`/`p95`/`p99` percentile bar chart, per-iteration latency trace chart, and Key Operations breakdown table (`Baseline` row visible at `249.3 ms` avg).

![QuickCart Performance Charts](docs/screenshots/performance-charts.png)

### User Dashboard
Authenticated account dashboard for `Demo Shopper` (`user@quickcart.dev`, role: `USER`) showing live cart summary (`4 item(s) · ₹18,426`).

![QuickCart User Dashboard](docs/screenshots/user-dashboard.png)

### Shopping Cart
MongoDB-persisted cart with live quantity controls, free shipping calculation (`₹999+`), and order summary (`₹18,426`).

![QuickCart Shopping Cart](docs/screenshots/shopping-cart.png)

### Additional Views Still to Capture
- Live 2-column autocomplete dropdown (`docs/screenshots/live-autocomplete.png`)
- Product details page (`docs/screenshots/product-details.png`)
- `DB Call Metrics` tab showing `explain("executionStats")` cards and index table (`docs/screenshots/db-call-metrics.png`)

### Short Demonstration Flow (1–2 Minutes)
1. Open the home page and show the live catalog counts (`12,000+ Products`, `8 Categories`).
2. Type `cam` in the navbar search bar to demonstrate **300ms debounce**, **`AbortController`** (visible in DevTools Network tab), and split autocomplete.
3. Submit the search, toggle filters (Category, Price, Rating, In Stock), and switch Search Semantics (`prefix` vs `token` vs `substring`).
4. Sign in with `user@quickcart.dev`, add items to the cart, adjust quantities, and refresh to confirm MongoDB persistence.
5. Open `/performance`, click **Run Benchmark**, and inspect **Overview** and **DB Call Metrics** (`COLLSCAN` vs `IXSCAN` / `TEXT`).

---

## Database Schema & Indexing Strategy

Collections:
- **`users`**: `name`, `email` (unique, lowercase), `passwordHash` (`select: false`), `role` (`user` | `admin`), timestamps.
- **`products`**: `name`, `nameLower`, `slug` (unique), `sku` (unique), `description`, `category`, `brand`, `price`, `rating`, `reviewCount`, `stock`, `soldCount`, `tags[]`, `searchPrefixes[]`, `images[]`, `specs`, `isActive`, timestamps.
- **`carts`**: `userId` (unique ref `User`), `items[]` (`productId`, `quantity`, `priceSnapshot`), timestamps.
- **`benchmarkruns`**: persisted telemetry records (`query`, `searchType`, `filters`, `iterations`, `warmupRuns`, `catalogSize`, `variants`, `comparisons`).

### Actual Indexes Defined in `server/src/models/Product.js`

| Index Name | Exact Key Pattern | Type | Query Pattern Optimized |
| :--- | :--- | :--- | :--- |
| `product_text_idx` | `{ name: "text", brand: "text", category: "text", tags: "text", description: "text" }` *(weights: `name: 10`, `brand: 5`, `category: 4`, `tags: 3`, `description: 1`)* | **Text** (Inverted) | Multi-word keyword search (`$text`) with `$meta: "textScore"` relevance ranking |
| `product_prefix_sold_idx` | `{ searchPrefixes: 1, soldCount: -1 }` | **Multikey + Compound B-tree** | Prefix autocomplete (`cam` → `camera`) sorted by best sellers |
| `product_name_lower_idx` | `{ nameLower: 1 }` | **Single-field B-tree** | Left-anchored regex fallback (`^term`) |
| `product_cat_price_idx` | `{ isActive: 1, category: 1, price: 1 }` | **Compound ESR** | Active category filter + price range/sort |
| `product_cat_rating_price_idx` | `{ isActive: 1, category: 1, rating: -1, price: 1 }` | **Compound ESR** | Active category filter + highest-rated & price sort |
| `product_brand_price_idx` | `{ isActive: 1, brand: 1, price: 1 }` | **Compound ESR** | Active brand filter + price range/sort |
| `product_newest_idx` | `{ isActive: 1, createdAt: -1 }` | **Compound B-tree** | Newest products listing |
| `product_bestseller_idx` | `{ isActive: 1, soldCount: -1 }` | **Compound B-tree** | Home page Best Sellers & default catalog sort |
| `sku_1` / `slug_1` | `{ sku: 1 }` / `{ slug: 1 }` | **Unique B-tree** | SKU uniqueness & product detail lookup by slug |

> **Evidence from `explain("executionStats")`:** Exact `docsExamined`, `keysExamined`, `nReturned`, and `stages` values for the 12,000-document run are exposed in `/performance` → **DB Call Metrics** and in `npm run benchmark`. Capture that tab/CLI output below once local MongoDB or Atlas is connected (do not estimate or fabricate those counts).

---

## Benchmark Results & Methodology

### 1. Live UI Benchmark Measurement (`dev:demo` — 12,000 Documents)

Measured directly in the **Performance Console** (`localhost:5174/performance`) at `2:56:01 PM` with:
- **Query:** `camera`
- **Search Semantics:** `prefix`
- **Catalog Size:** `12,000` documents (`1,500` matching documents)
- **Iterations:** `15` measured runs (`+3` unmeasured warm-up runs)
- **Result Parity Check:** `PASS` (identical `1,500` matches across variants)
- **Test Environment:** Windows 10 (`10.0.19045.6466`), `mongodb-memory-server` (`dev:demo`). *Exact CPU, RAM, Node.js, and `mongod` versions pending capture via `node -v` / System Info.*

#### Isolated Comparisons (Directly Visible in Screenshots)

| Isolated Comparison | Avg Improvement | p50 Improvement | p95 Improvement | Notes |
| :--- | :---: | :---: | :---: | :--- |
| **1. Indexing Impact (`cache-bypassed`)** | **↓ 77.61% faster** | **80.6%** | **65.68%** | Baseline uses `hint({ $natural: 1 })` to force `COLLSCAN` under identical filter semantics |
| **2. Projection + `.lean()` (`cache-bypassed`)** | **↑ 10.72% slower** | **-6.63%** | **10.85%** | Real measured regression in this single run (tiny 12-doc page payload + high DB noise variance) |
| **3. Application Caching** | **↓ 99.99% faster** | **99.99%** | **99.99%** | In-memory LRU TTL cache hit vs `cache-bypassed` DB query |
| **4. Overall Combined Improvement** | **↓ 100% faster** | **100%** | **100%** | Rounded to 2 decimal places (`calcImprovementPct`); sub-millisecond cache hit vs `249.3 ms` baseline |

#### Key Operations Breakdown (Only Exact Visible Values Recorded)

| Strategy Variant | Cache Mode | Avg (ms) | P50 (ms) | P95 (ms) | P99 (ms) | Matches |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Baseline (Unindexed · Full Docs · Non-Lean)** | `cache-bypassed` | **249.3 ms** | **252.7 ms** | **349.6 ms** | **349.6 ms** | **1,500** |
| **Indexed Only (Full Docs · Non-Lean)** | `cache-bypassed` | *Below fold* | *Below fold (~50–55 ms on chart)* | *Below fold* | *Below fold* | 1,500 |
| **Indexed + Projection + `.lean()`** | `cache-bypassed` | *Below fold* | *Below fold* | *Below fold* | *Below fold* | 1,500 |
| **Optimized + App Cache Enabled** | `app-cache-enabled` | *Below fold* | *Below fold (<1 ms on chart)* | *Below fold* | *Below fold* | 1,500 |

*(Note: Storefront catalog filter check at `localhost:5174/products` displayed **`0.26 ms`** with **`Cache HIT`** for `All Products (12,000)`.)*

**`docsExamined`, `keysExamined`, `nReturned`:** *Pending screenshot/CLI capture from the **DB Call Metrics** tab or `npm run benchmark` against persistent MongoDB.*

### 2. CLI Benchmark Attempt (`npm run benchmark`)

Exact output captured when running `npm run benchmark` without local MongoDB started yet:

```text
C:\Users\Tejaswini\OneDrive\Desktop\quick_cart>npm run benchmark

> quickcart@0.1.0 benchmark
> npm --prefix server run benchmark


> quickcart-server@0.1.0 benchmark
> node src/scripts/runBenchmark.js

Benchmark failed: MongooseServerSelectionError: Could not connect to MongoDB at mongodb://127.0.0.1:27017/quickcart. Start local MongoDB (e.g. C:\Windows\System32\net.exe start MongoDB or services.msc) or set a MongoDB Atlas MONGO_URI in server/.env.
    at _handleConnectionErrors (C:\Users\Tejaswini\OneDrive\Desktop\quick_cart\server\node_modules\mongoose\lib\connection.js:1169:11)
    at NativeConnection.openUri (C:\Users\Tejaswini\OneDrive\Desktop\quick_cart\server\node_modules\mongoose\lib\connection.js:1100:11)
    at async connectDB (file:///C:/Users/Tejaswini/OneDrive/Desktop/quick_cart/server/src/config/db.js:11:5)
    at async main (file:///C:/Users/Tejaswini/OneDrive/Desktop/quick_cart/server/src/scripts/runBenchmark.js:5:3) {
  errorLabelSet: Set(0) {},
  reason: TopologyDescription {
    type: 'Unknown',
    servers: Map(1) { '127.0.0.1:27017' => [ServerDescription] },
    stale: false,
    compatible: true,
    heartbeatFrequencyMS: 10000,
    localThresholdMS: 15,
    setName: null,
    maxElectionId: null,
    maxSetVersion: null,
    commonWireVersion: 0,
    logicalSessionTimeoutMinutes: null
  },
  code: undefined,
  cause: TopologyDescription {
    type: 'Unknown',
    servers: Map(1) { '127.0.0.1:27017' => [ServerDescription] },
    stale: false,
    compatible: true,
    heartbeatFrequencyMS: 10000,
    localThresholdMS: 15,
    setName: null,
    maxElectionId: null,
    maxSetVersion: null,
    commonWireVersion: 0,
    logicalSessionTimeoutMinutes: null
  }
}
```

### 3. Benchmark Methodology

- **Equivalent Queries & Filters**: All four variants execute the exact same MongoDB filter built by `buildQuerySpec()` in `server/src/services/searchService.js`, with identical sort order, pagination limit, and catalog snapshot. For non-`$text` queries, the baseline forces a full collection scan using `.hint({ $natural: 1 })` rather than altering query semantics.
- **Result-Count Parity Check**: Every run compares `totalMatches` across `baseline`, `indexed`, `indexedLean`, and `optimizedCached` and surfaces `parityOk` (`true`/`false`) directly in the API response and UI.
- **`cache-bypassed` vs `app-cache-enabled`**: We intentionally use the term **`cache-bypassed`** (not "cold-cache") because OS filesystem and WiredTiger buffer pool pages are not purged between runs. Only the **application-layer** in-memory cache is bypassed vs enabled (seeded once before the measured cache-enabled loop).
- **Repeated Measurements & Outliers**: Each variant executes `warmup` unmeasured iterations (default `3`) before recording `iterations` samples (default `15`) using `process.hrtime.bigint()`. We report **mean**, **p50 (median)**, **p95**, and **p99** (nearest-rank percentile) plus the full per-iteration trace so spikes and variance remain transparent (as seen in the `↑ 10.72% slower` `.lean()`+projection measurement on a small 12-document page).
- **Why Substring Search Remains `COLLSCAN`**: Standard B-tree indexes only accelerate left-anchored prefix lookups (`^term`) or exact values, and `$text` indexes operate on tokenized whole words. Arbitrary mid-word regex (`.*term.*`) forces MongoDB to inspect every document unless backed by a dedicated n-gram / full-text engine such as MongoDB Atlas Search.

---

## API Reference & JSON Examples

Base URL: `http://localhost:5000/api` (or `http://localhost:5001/api` in `dev:demo` mode).
Import [QuickCart.postman_collection.json](postman/QuickCart.postman_collection.json) into Postman or Thunder Client for interactive testing.

### 1. User Registration & Login
**`POST /api/auth/register`**
```json
{
  "name": "Asha Verma",
  "email": "asha@example.com",
  "password": "Password123"
}
```
Response (`201 Created`):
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

### 2. Product Search With Filters
**`GET /api/products/search?q=cam&searchType=prefix&category=Cameras%20%26%20Security&minPrice=1000&maxPrice=10000&minRating=4&inStock=true&sort=price_asc&page=1&limit=12`**

Response (`200 OK`, headers include `X-Query-Time-Ms` and `X-Cache: HIT|MISS`):
```json
{
  "success": true,
  "products": [
    {
      "_id": "6763f1b0c9e1234567890def",
      "name": "SafeHome Wireless Security Camera ZV1000",
      "slug": "safehome-wireless-security-camera-zv1000-qc-00001",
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

### 3. Add / Update Cart Item (Protected)
**`POST /api/cart`** *(Header: `Authorization: Bearer <token>`)*
```json
{
  "productId": "6763f1b0c9e1234567890def",
  "quantity": 2
}
```
Response (`200 OK`):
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
**`PUT /api/cart/:productId`** — `{ "quantity": 1 }` (setting `0` removes the item).

### 4. Admin Product Creation (Admin Role Only)
**`POST /api/products`** *(Header: `Authorization: Bearer <admin-token>`)*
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
Response (`201 Created`): returns `{ "success": true, "product": { ... } }` and automatically invalidates the search cache.

### 5. Authentication & Validation Errors
Missing/invalid JWT (`401 Unauthorized`):
```json
{
  "success": false,
  "message": "Authentication required. Please log in."
}
```
Non-admin attempting admin route (`403 Forbidden`):
```json
{
  "success": false,
  "message": "You do not have permission to perform this action."
}
```
Validation error (`400 Bad Request`, e.g., `minPrice > maxPrice`):
```json
{
  "success": false,
  "message": "Invalid search parameters",
  "details": {
    "minPrice": ["minPrice cannot be greater than maxPrice"]
  }
}
```

---

## Testing Summary

Automated tests are implemented in `server/src/tests/health.test.js` and `server/src/tests/api.integration.test.js` using **Vitest 3**, **Supertest 7**, and **`mongodb-memory-server`**.

| Test Category | File / Suite | Total Tests | Verified Status | What Is Covered |
| :--- | :--- | :---: | :---: | :--- |
| Health & 404 | `health.test.js` | 2 | **2 Passed** (`100–117 ms`) | `GET /api/health`, unknown route JSON 404 |
| Authentication | `api.integration.test.js` | 5 | *Pending full summary capture* | Register, duplicate 409, second user setup, wrong password 401, `/api/auth/me` |
| Product CRUD & RBAC | `api.integration.test.js` | 3 | *Pending full summary capture* | 401/403 guards, admin create/update/delete, unknown ID 404 |
| Search, Filters & Pagination | `api.integration.test.js` | 7 | *Pending full summary capture* | Prefix suggestions, `$text` token, substring + regex injection, filters, invalid range 400, sorting + pagination, empty query |
| Cart & Ownership | `api.integration.test.js` | 1 | *Pending full summary capture* | Add/update/remove, server totals, out-of-stock 400, cross-user isolation |
| Performance & Stats | `api.integration.test.js` | 2 | *Pending full summary capture* | 4 isolated comparisons, `parityOk`, `explain("executionStats")`, index & cache stats |

> **Honesty Note:** Before adding `mongodb-memory-server`, `health.test.js` verified **`2 passed`** and `api.integration.test.js` showed `18 skipped` (`ECONNREFUSED`). After adding `mongodb-memory-server`, `npm run test:server` completed in **`12.65s`**, but the top summary lines showing exact passed/failed counts were not pasted into this repo yet. Run `npm run test:server` and paste/screenshot the summary line before finalizing submission.

---

## Security Implementation

- **JWT Creation, Verification & Expiry**: Signed in `authController.js` with `env.jwtSecret` and `expiresIn: env.jwtExpiresIn` (default `7d`, payload `{ sub, role }`). Verified in `protect` middleware (`server/src/middleware/auth.js`) via `Authorization: Bearer <token>`, loading the user without `passwordHash`.
- **Password Hashing**: `bcryptjs` with **10 salt rounds** on registration and seeding; `passwordHash` has `select: false` in the Mongoose schema and is stripped in `toJSON`.
- **Admin-Only Authorization**: `authorize('admin')` middleware guards `POST`, `PUT`, and `DELETE /api/products`.
- **Cart Ownership Validation**: All `/api/cart` routes sit behind `protect` and strictly query by `userId: req.user._id` — users can never view or modify another user's cart.
- **Input & Query Validation**: `zod` schemas validate request bodies and query parameters (`server/src/utils/validators.js`), clamp pagination bounds, and reject invalid ranges (`minPrice > maxPrice`). All regex input passes through `escapeRegex()` to prevent regex injection and ReDoS.
- **Rate Limiting & HTTP Hardening**: `express-rate-limit` caps auth (`30 / 15m`), search (`120 / min`), and benchmark (`12 / min`) endpoints outside test mode. `helmet()` sets security headers, `express.json({ limit: '100kb' })` caps payload size, CORS restricts origins in production, and centralized error handling hides stack traces outside development.
- **Secrets Hygiene**: `.env` is excluded via `.gitignore`; only `.env.example` placeholders are committed.

---

## Setup, Installation & Run Instructions

### 1. Install Dependencies
```bat
npm run install:all
```

### 2. Configure Environment Variables
```bat
copy server\.env.example server\.env
```
*(PowerShell: `Copy-Item server\.env.example server\.env`)*

Update `JWT_SECRET` (and `MONGO_URI` if using MongoDB Atlas) in `server\.env`.

### 3. Copy Local Product Images (If Needed)
Ensure product images exist under `client\public\images\products\`. (If missing, the frontend gracefully falls back to clean category icon cards.)

### 4. Option A — Quick Demo Mode (Zero Manual MongoDB Setup)
Uses `mongodb-memory-server` (real `mongod` binary), auto-seeds `12,000` products, syncs indexes, and creates demo accounts (`user@quickcart.dev` / `User@1234`, `admin@quickcart.dev` / `Admin@1234`).

**Terminal 1 (Backend on port `5001`):**
```bat
set PORT=5001 && npm run dev:demo
```

**Terminal 2 (Frontend proxied to `5001`):**
```bat
set VITE_API_TARGET=http://localhost:5001 && npm run dev:client
```

### 5. Option B — Persistent MongoDB (Local or Atlas)
```bat
npm run seed          :: Seed 12,000 products + demo users + indexes
npm run dev:server    :: Start backend on http://localhost:5000
npm run dev:client    :: Start frontend on http://localhost:5173
```

### 6. Tests, Build & CLI Benchmark
```bat
npm run test:server   :: Vitest + Supertest (uses mongodb-memory-server automatically)
npm run build:client  :: Production bundle (Vite 8 + Tailwind CSS v4)
npm run benchmark     :: CLI isolated benchmark against persistent MongoDB
```

---

## Deployment

### 1. Database — MongoDB Atlas
1. Create a free M0 cluster on MongoDB Atlas.
2. Create a database user and allowlist your backend host IP (or `0.0.0.0/0` during assessment testing).
3. Copy the `mongodb+srv://...` connection string.

### 2. Backend — Render / Railway
- Root directory: `server`
- Build command: `npm install`
- Start command: `npm start`
- Environment variables:
  - `NODE_ENV=production`
  - `PORT=5000` *(or platform-assigned port)*
  - `MONGO_URI=<your-atlas-uri>`
  - `JWT_SECRET=<strong-random-secret>`
  - `JWT_EXPIRES_IN=7d`
  - `CLIENT_URL=<your-deployed-frontend-url>` *(required for CORS in production)*
- Run `npm run seed` once against the Atlas database to populate the 12,000 products and indexes.

### 3. Frontend — Vercel / Netlify
- Root directory: `client`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL=https://<your-backend-domain>/api`

**CORS Note:** In production (`NODE_ENV=production`), `server/src/app.js` only allows `CLIENT_URL` (plus localhost dev origins explicitly listed). Ensure `CLIENT_URL` matches the exact frontend origin with no trailing slash.

---

## Troubleshooting

| Issue | Likely Cause | Fix |
| :--- | :--- | :--- |
| `ECONNREFUSED 127.0.0.1:27017` | Local MongoDB service isn't running or installed | Run `C:\Windows\System32\net.exe start MongoDB`, start via `services.msc`, set Atlas `MONGO_URI`, or use `npm run dev:demo` |
| `Route not found` on Login / Vite opens `5174` | Another local app is already using port `5000` or `5173` | Run backend with `set PORT=5001 && npm run dev:demo` and frontend with `set VITE_API_TARGET=http://localhost:5001 && npm run dev:client` |
| `net` / `powershell` / `Copy-Item` not recognized | `C:\Windows\System32` or PowerShell missing from Windows `PATH`, or running inside `cmd.exe` | Use `copy` in `cmd.exe`, call `C:\Windows\System32\net.exe`, or add System32/PowerShell folders to Windows `PATH` |
| `mongodb-memory-server` download hangs or fails | Slow connection, firewall, or antivirus locking binary | Retry on a stable network, trust `node_modules/.cache/mongodb-binaries`, or set `MONGO_URI_TEST` to a real MongoDB instance |
| Missing `JWT_SECRET` / 500 on login | `server/.env` not created or `JWT_SECRET` left empty | Copy `server/.env.example` to `server/.env` and set a strong `JWT_SECRET` |
| `npm install` peer dependency errors | Older React/Recharts versions | Keep `recharts@^3.0.0` with `react-is@^19.1.0` as configured in `client/package.json` |
| Git push authentication failed | GitHub rejects regular account passwords | Create a Personal Access Token (PAT) and paste it once when prompted (never commit or share tokens) |

---

## Project Completion Checklist

### Implemented & Verified
- [x] React 19 + Vite 8 + Tailwind CSS v4 frontend builds cleanly (`vite v8.4.4`, `2,279` modules, `5.49s`).
- [x] Both `server/` and `client/` dependencies install cleanly (`client/`: 0 vulnerabilities).
- [x] `GET /api/health` and 404 tests passing (`health.test.js`: 2/2).
- [x] Home page, Catalog/Search listing with filters, User Dashboard, Shopping Cart, and Dark APM Performance Console verified running in browser (`localhost:5174`).
- [x] Live benchmark executed on `12,000` documents with parity check `PASS` (`1,500` matches) and isolated comparisons displayed.
- [x] `server/.env` and `node_modules/` excluded via `.gitignore`.

### Implemented, Pending Final Independent Capture
- [ ] Full 20-test summary line/screenshot from `npm run test:server` (run completed in `12.65s`; exact summary header not yet pasted).
- [ ] Exact numeric rows for `Indexed`, `Indexed + .lean()`, `App Cache`, and `DB Call Metrics` (`docsExamined`, `keysExamined`, `nReturned`, stage pipeline) via `npm run benchmark` or scrolling `/performance`.
- [ ] System spec line (CPU, RAM, Node.js, MongoDB version) alongside benchmark run.
- [ ] Local `.jpg` product images copied into `client/public/images/products/` (currently showing graceful category icon fallback in screenshots).
- [ ] Remaining screenshots (`live-autocomplete`, `product-details`, `db-call-metrics`) and 1–2 minute demo video link.
- [ ] GitHub push completed cleanly after rotating any exposed token.

### Planned / Intentionally Not Implemented
- [ ] Live cloud deployment (Vercel/Render/MongoDB Atlas).
- [ ] Checkout / payment gateway integration (excluded by assessment scope).
- [ ] Shared Redis cache adapter (optional enhancement when scaling beyond one Node process).
- [ ] MongoDB Atlas Search n-gram analyzer for indexed mid-word substring search.
- [ ] Cursor-based pagination for very deep result pages.

---

## AI Development Experience (Using Code0)

I used **Code0** as an engineering collaborator throughout QuickCart's development — keeping all architectural decisions, verification, and trade-offs grounded in real code execution rather than blindly accepting generated code.

### 5 Specific Tasks Where I Used Code0

1. **Architecture Design & Search-Semantics Refinement (Phase 1)**
   Used Code0 to draft the initial MVC folder structure, REST API contracts, and architecture/ER diagrams. I then refined its proposal to explicitly separate **token-based search (`$text`)**, **prefix autocomplete (`searchPrefixes` B-tree)**, and **arbitrary substring search (`$regex` `COLLSCAN`)** so the documentation never misrepresented B-tree or text indexes as equivalent to unanchored substring regex.

2. **Isolated Benchmarking & `explain("executionStats")` Bug Detection**
   Used Code0 to implement the four-way isolated benchmark harness (`benchmarkService.js`) separating Indexing, Projection + `.lean()`, Application Caching, and Combined gains with `cache-bypassed` terminology and result-count parity checks. During review and static auditing, we caught and fixed a real MongoDB bug where sorting `$text` results by `{ score: { $meta: 'textScore' } }` inside `explain()` required `$meta: 'textScore'` in the query projection.

3. **Dependency Compatibility & Windows Environment Debugging**
   Used Code0 to diagnose and fix real installation and runtime issues during local testing:
   - Upgraded `recharts` to `^3.0.0` (with `react-is`) to prevent React 19 peer-dependency conflicts.
   - Replaced `Copy-Item` guidance with `cmd.exe`-compatible `copy` commands.
   - Added `mongodb-memory-server` to Vitest so automated tests run against a real `mongod` engine without requiring a manual MongoDB service.
   - Diagnosed a port `5000` conflict (`"Route not found"` from another local app) and added `VITE_API_TARGET` proxy support plus the `npm run dev:demo` runner.

4. **Frontend UI Implementation & Live Search Wiring**
   Used Code0 to scaffold the React 19 + Vite 8 + Tailwind CSS v4 storefront, dark APM-style `/performance` dashboard (`Recharts`), and `SearchBar` implementing **300ms debounce**, **`AbortController` cancellation**, duplicate-query suppression, and the 2-column live autocomplete dropdown.

5. **Documentation, Testing & Debugging Support**
   Used Code0 to build the Supertest integration test suite, Postman collection, and structured README documenting real measurements (including honestly reporting the `↑ 10.72% slower` `.lean()`+projection variance observed in one run).

---

## Known Limitations

- Arbitrary mid-word substring regex (`.*term.*`) still triggers `COLLSCAN` on standard MongoDB indexes; **MongoDB Atlas Search** (n-gram/Lucene analyzer) is recommended for production mid-word search.
- Offset pagination (`skip` / `limit`) slows down on very deep pages; cursor-based pagination would improve deep paging.
- In-memory caching is single-process only; enable a shared Redis adapter for multi-instance deployments.
- Checkout/payment processing is intentionally excluded for this technical assessment.
