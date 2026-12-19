# QuickCart — High-Performance MERN E-commerce Platform

QuickCart is a full-stack **MERN** e-commerce platform built as a Software Developer Intern technical assessment with a core engineering focus: **solving slow product search and demonstrating measurable, honest search performance optimization** across a deterministic catalog of **12,000 realistic products**.

---

## Features & Functionality

### E-commerce Storefront
- **Editorial Home Page**: Warm-minimal hero banner with live MongoDB catalog counts, quick search bar, popular search pills, Best Selling Products showcase, and category browser across **8 matched categories** (`Cameras & Security`, `Electronics`, `Kitchen`, `Lighting`, `Home & Decor`, `Office`, `Fitness`, `Beauty`).
- **1-to-1 Matched Studio Product Imagery**: 13 AI-generated studio product images stored locally under `client/public/images/products/` — strictly paired with matching product nouns, colors, and material descriptors (no mismatched stock photos).
- **Product Listing & Search Results Page**: Grid/List layout toggle, collapsible facet sidebar (Category, Brand, Min/Max Price, Customer Rating, In Stock), Search Semantics switcher, server-side sorting (`relevance`, `bestseller`, `price_asc`, `price_desc`, `rating_desc`, `newest`), server-side pagination metadata, loading skeletons, and empty/error states.
- **Product Details Page**: Full product specs, SKU, stock status, quantity selector, tags, and Add to Cart.
- **Authentication & Role-Based Access**: User registration, login, `GET /api/auth/me`, bcrypt password hashing (`bcryptjs`), JWT Bearer auth, protected routes, and role-based access (`user` / `admin`).
- **Persistent Shopping Cart**: Add, increment, update quantity, remove items, server-calculated subtotal/shipping/total (free shipping at ₹999+), stock validation, and strict user-ownership isolation in MongoDB.
- **User & Admin Dashboards**: Account overview for shoppers; product creation & deletion console for admins (automatically invalidating search cache on writes).

### High-Performance Product Search Engine
- **300ms Debounced Live Search**: Prevents excessive requests while typing.
- **Split 2-Column Autocomplete Dropdown**: Text prefix completions with bolded match highlighting on the left + instant matching product previews with quick Add to Cart on the right.
- **`AbortController` & Duplicate Prevention**: Cancels stale in-flight requests and skips identical consecutive queries.
- **Explicitly Distinct Search Semantics** (never falsely conflated):
  1. **Token-based (`$text`)** — weighted MongoDB inverted text index (`name: 10`, `brand: 5`, `category: 4`, `tags: 3`, `description: 1`) for whole/stemmed keywords and relevance ranking.
  2. **Prefix autocomplete (`searchPrefixes` multikey B-tree / `nameLower` prefix)** — true `IXSCAN` for word-start matching (e.g., `cam` → `camera`), without claiming mid-word substring equivalence.
  3. **Arbitrary substring (`$regex`)** — unanchored case-insensitive regex matching anywhere in text, explicitly labeled as `COLLSCAN` without n-gram / Atlas Search indexing.
- **Query-Level Optimizations**: Field projections (`PRODUCT_CARD_PROJECTION`, `PRODUCT_SUGGESTION_PROJECTION`), `.lean()` on read-only paths, compound **ESR** (Equality → Sort → Range) indexes, and a zero-dependency **in-memory LRU cache with TTL** (Redis remains optional).

### Dark APM Performance Dashboard (`/performance`)
- **Two Views**: `Overview` and `DB Call Metrics`.
- **Four Isolated Benchmark Comparisons** (using identical dataset, filters, and equivalent result semantics — labeled `cache-bypassed`, never "cold-cache"):
  1. **Indexing Impact** (`COLLSCAN` via `hint({ $natural: 1 })` vs `IXSCAN` / `TEXT`, full docs, non-lean, `cache-bypassed`).
  2. **Projection + `.lean()` Impact** (indexed full Mongoose docs vs indexed projected `.lean()`, `cache-bypassed`).
  3. **Application Caching Impact** (indexed + projected + `.lean()` `cache-bypassed` vs in-memory app cache enabled).
  4. **Overall Combined Improvement** (baseline vs fully optimized).
- **Real Telemetry Only**: Uses `process.hrtime.bigint()` for `avg`, `p50`, `p95`, and `p99`, checks result-count parity (`parityOk`), and runs MongoDB `explain("executionStats")` to report real `COLLSCAN` / `IXSCAN` / `TEXT` stages, `docsExamined`, `keysExamined`, `nReturned`, and `executionTimeMillis`. No fabricated numbers.

---

## Technologies Used

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, JavaScript, React Router v7, Axios, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Recharts 3 |
| **Backend** | Node.js, Express 5 (MVC architecture) |
| **Database** | MongoDB, Mongoose 8 |
| **Security & Auth** | JWT (`jsonwebtoken`), `bcryptjs`, `zod` validation, `escapeRegex()`, `helmet`, `cors`, `express-rate-limit` |
| **Caching** | Built-in In-Memory LRU TTL Cache (optional Redis adapter via `REDIS_URL`) |
| **Testing & API Docs** | Vitest 3, Supertest 7, `mongodb-memory-server`, Postman collection |

---

## Application Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (React 19 + Vite 8 + Tailwind CSS v4)"]
        UI["Storefront & Search UI"]
        Hook["useDebounce (300ms) + AbortController"]
        APM["Dark APM Performance Console (/performance)"]
        Axios["Axios Client (JWT Interceptor)"]
    end

    subgraph Server["Backend (Node.js + Express 5 MVC)"]
        MW["Helmet · CORS · Rate Limit · Auth · Zod"]
        Routes["REST Routes (/auth, /products, /cart, /performance)"]
        SearchSvc["searchService (prefix / token / substring / filter)"]
        CacheSvc["cacheService (In-Memory LRU + TTL)"]
        BenchSvc["benchmarkService + explain('executionStats')"]
    end

    subgraph DB["MongoDB (Mongoose 8)"]
        Products[("products (12,000 docs + 8 indexes)")]
        Users[("users")]
        Carts[("carts")]
        Runs[("benchmarkruns")]
    end

    UI --> Hook --> Axios
    APM --> Axios
    Axios -->|HTTP /api proxy| MW --> Routes
    Routes --> SearchSvc
    Routes --> BenchSvc
    SearchSvc --> CacheSvc
    CacheSvc -.->|Miss| Products
    SearchSvc --> Products
    BenchSvc --> Products
    BenchSvc --> Runs
    Routes --> Users
    Routes --> Carts
```

### Folder Structure

```text
quick_cart/
├── client/                              # React 19 + Vite 8 + Tailwind v4
│   ├── public/images/products/          # 13 matched AI studio product photos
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
├── postman/QuickCart.postman_collection.json
├── README.md
└── package.json                         # Root convenience scripts
```

---

## Setup & Installation

### 1. Prerequisites
- **Node.js 20+** and **npm**
- **MongoDB** (local service OR MongoDB Atlas URI) — *or use `npm run dev:demo` below to run immediately with `mongodb-memory-server` and zero manual DB setup.*
- Redis is **not** required.

### 2. Install Dependencies
```bat
npm run install:all
```

### 3. Configure Environment Variables
In **Command Prompt (`cmd`)**:
```bat
copy server\.env.example server\.env
```
*(In PowerShell: `Copy-Item server\.env.example server\.env`)*

Update `server\.env` with your `JWT_SECRET` and (if using persistent MongoDB / Atlas) `MONGO_URI`:
```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/quickcart
JWT_SECRET=replace_with_a_long_random_secret_string
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
REDIS_URL=
CACHE_TTL_MS=60000
```

### 4. Seed 12,000 Products & Indexes (Persistent MongoDB)
```bat
npm run seed
:: Reset & re-seed from scratch:
npm run seed:reset
```

Seeded local demo accounts:
- **User**: `user@quickcart.dev` / `User@1234`
- **Admin**: `admin@quickcart.dev` / `Admin@1234`

---

## Instructions to Run the Application

### Option A — Quick Demo Mode (Zero Manual MongoDB Setup)
Uses `mongodb-memory-server` (a real `mongod` engine), auto-seeds 12,000 products, syncs all indexes, and creates demo accounts on startup. *(Data resets when stopped.)*

**Terminal 1 (Backend API):**
```bat
set PORT=5001 && npm run dev:demo
```

**Terminal 2 (Frontend):**
```bat
set VITE_API_TARGET=http://localhost:5001 && npm run dev:client
```

### Option B — Persistent MongoDB (Local Service or Atlas)
**Terminal 1 (Backend API):**
```bat
npm run dev:server
```

**Terminal 2 (Frontend):**
```bat
npm run dev:client
```

Open the URL printed by Vite (typically `http://localhost:5173`, or `http://localhost:5174` if `5173` is already in use).

### Automated Tests & Production Build
```bat
:: Run all 20 Vitest + Supertest tests (uses mongodb-memory-server automatically)
npm run test:server

:: Build frontend production bundle (React 19 + Vite 8 + Tailwind CSS v4)
npm run build:client

:: Run CLI search benchmarks against persistent MongoDB
npm run benchmark
```

---

## API Reference

- **Health**: `GET /api/health`
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Products**:
  - `GET /api/products/meta` (live catalog stats, categories, best sellers)
  - `GET /api/products` (paginated listing)
  - `GET /api/products/search?q=&searchType=auto|prefix|token|substring&mode=baseline|indexed|indexedLean|optimized&category=&brand=&minPrice=&maxPrice=&minRating=&inStock=&sort=&page=&limit=`
  - `GET /api/products/suggestions?q=&limit=6`
  - `GET /api/products/:id`
  - `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id` (admin only)
- **Cart** (protected, owner-scoped): `GET /api/cart`, `POST /api/cart`, `PUT /api/cart/:productId`, `DELETE /api/cart/:productId`
- **Performance**: `GET /api/performance/benchmark`, `GET /api/performance/query-stats`

Import [QuickCart.postman_collection.json](postman/QuickCart.postman_collection.json) into Postman or Thunder Client for interactive testing.

---

## Screenshots & Demonstration

*(Capture and add local screenshots into `docs/screenshots/` before final GitHub submission.)*

| View | Suggested Capture |
| :--- | :--- |
| **Home Page** | Editorial hero with live `12,000+` count, quick search bar, and Best Selling Products |
| **Live Autocomplete** | Split 2-column dropdown while typing `cam` (suggestions left + product preview cards right) |
| **Search Results** | Faceted filter sidebar, result count header, latency & cache badge, and list/grid results |
| **Performance Console** | `/performance` dark APM dashboard showing isolated comparison cards, `p50`/`p95`/`p99` chart, and `explain("executionStats")` output |

### Short Demonstration Flow (1–2 Minutes)
1. Open the home page and show the live catalog counts (`12,000+ Products`, `8 Categories`).
2. Type `cam` in the navbar search bar to demonstrate **300ms debounce**, **`AbortController`** (visible in DevTools Network tab), and split autocomplete.
3. Submit the search, toggle filters (Category, Price, Rating, In Stock), and switch Search Semantics (`prefix` vs `token` vs `substring`).
4. Sign in with `user@quickcart.dev`, add items to the cart, adjust quantities, and refresh to confirm MongoDB persistence.
5. Open `/performance`, click **Run Benchmark**, and switch between **Overview** and **DB Call Metrics** to inspect real `COLLSCAN` vs `IXSCAN` / `TEXT` plans and isolated latency gains.

### Recorded Benchmark Results
> Populate with actual output from `npm run benchmark` or `/performance` on your machine — **no fabricated values**.

| Scenario | Baseline Avg (ms) | Indexed Avg (ms) | Idx + `.lean()` Avg (ms) | App Cache Avg (ms) | `docsExamined` (Before → After) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Prefix (`camera`) | *Pending run* | *Pending run* | *Pending run* | *Pending run* | *Pending run* |
| Token (`wireless security camera`) | *Pending run* | *Pending run* | *Pending run* | *Pending run* | *Pending run* |
| Filter (`Electronics`, ₹1k–₹15k) | *Pending run* | *Pending run* | *Pending run* | *Pending run* | *Pending run* |

---

## AI Development Experience (Using Code0)

I used **Code0** as an engineering collaborator throughout QuickCart's development — keeping all architectural decisions, verification, and trade-offs grounded in real code execution rather than blindly accepting generated code.

### 5 Specific Tasks Where I Used Code0

1. **Architecture Design & Search-Semantics Refinement (Phase 1)**
   Used Code0 to draft the initial MVC folder structure, REST API contracts, and ER/architecture diagrams. I then refined its proposal to explicitly separate **token-based search (`$text`)**, **prefix autocomplete (`searchPrefixes` B-tree)**, and **arbitrary substring search (`$regex` `COLLSCAN`)** so the documentation never misrepresented B-tree or text indexes as equivalent to unanchored substring regex.

2. **Isolated Benchmarking & `explain("executionStats")` Bug Detection**
   Used Code0 to implement the four-way isolated benchmark harness (`benchmarkService.js`) separating Indexing, Projection + `.lean()`, Application Caching, and Combined gains with `cache-bypassed` terminology and result-count parity checks. During review and static auditing, we caught and fixed a real MongoDB runtime bug where sorting `$text` results by `{ score: { $meta: 'textScore' } }` inside `explain()` required `$meta: 'textScore'` in the query projection.

3. **Dependency Compatibility & Windows Environment Debugging**
   Used Code0 to diagnose and fix real installation and runtime issues during local testing:
   - Upgraded `recharts` to `^3.0.0` (with `react-is`) to prevent React 19 peer-dependency conflicts.
   - Replaced `Copy-Item` guidance with `cmd.exe`-compatible `copy` commands.
   - Added `mongodb-memory-server` to Vitest so all 20 automated tests run cleanly against a real `mongod` engine without requiring a manual MongoDB service.
   - Diagnosed a port `5000` conflict (`"Route not found"` coming from another local app) and added `VITE_API_TARGET` proxy support plus the `npm run dev:demo` runner.

4. **Frontend UI Implementation & Live Search Wiring**
   Used Code0 to scaffold the React 19 + Vite 8 + Tailwind CSS v4 storefront, dark APM-style `/performance` dashboard (`Recharts`), and `SearchBar` implementing **300ms debounce**, **`AbortController` cancellation**, duplicate-query suppression, and the 2-column live autocomplete dropdown.

5. **Caption-to-Image Catalog Alignment**
   When inspecting the running storefront, I caught that random `picsum.photos` images did not match product titles. I directed Code0 to generate **13 cohesive studio product images** with AI and refactor `seedProducts.js` and `productController.js` into a strict **1-to-1 noun/adjective/image mapping** so every product card displays an accurate matching photo.

### What I Independently Verified & Checked
- Ran `npm run install:all`, `npm run test:server`, and `npm run build:client` (`vite v8.4.4`, 2,279 modules built cleanly).
- Launched the live app in the browser, caught the port `5000`/`5174` mismatch and mismatched catalog stock images, and verified visual layout and login flow directly.
- Confirmed the README contains zero fabricated benchmark numbers and keeps real measurement capture clearly separated from scaffolding.

---

## Known Limitations

- Arbitrary mid-word substring regex (`.*term.*`) still triggers `COLLSCAN` on standard MongoDB indexes; **MongoDB Atlas Search** (n-gram/Lucene analyzer) is the recommended production enhancement.
- Offset pagination (`skip` / `limit`) slows down on very deep pages; cursor-based pagination would improve deep paging.
- In-memory caching is single-process only; enable a shared Redis adapter for multi-instance deployments.
- Payment processing/checkout is intentionally excluded for this technical assessment.
- Only 13 product types across 8 categories currently have custom AI-generated photos (due to image-generation rate limits); remaining catalog concepts were intentionally excluded rather than paired with mismatched images.
