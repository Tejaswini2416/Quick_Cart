# QuickCart

QuickCart is a full-stack **MERN** e-commerce platform I built for my Software Developer Intern technical assessment. The main goal wasn't just to build another store — it was to tackle **slow product search** and measure honestly what actually makes search faster on a **12,000-product** MongoDB catalog and used VS code as the IDE with the Code0 AI extension.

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

## Search Architecture: Prefix, Token and Substring Search

QuickCart separates **prefix**, **token**, and **substring** searches inside `server/src/services/searchService.js` (`resolveSearchType` and `buildQuerySpec`). Each mode uses a different MongoDB query mechanism and has different matching semantics, so they are intentionally not treated as interchangeable.

When `searchType` is `auto` (the default on `/api/products/search`):
- Empty query → **`filter`**
- 0 or 1 alphanumeric word (`tokenize(q).length <= 1`) → **`prefix`**
- 2 or more words (`tokenize(q).length > 1`) → **`token`**
- Users can also explicitly pick `prefix`, `token`, or `substring` in the search sidebar or query string.

### A. Prefix Search

- **Input normalization (`server/src/utils/textUtils.js`):** `tokenize()` lowercases the query, splits on `/[^a-z0-9]+/`, and keeps tokens with length `>= 2`.
- **Derived fields on `Product` (`server/src/models/Product.js`):**
  - `nameLower`: lowercased product name (indexed by `product_name_lower_idx`).
  - `searchPrefixes`: precomputed deduplicated word-start edge prefixes built by `buildSearchPrefixes()` from `name`, `brand`, `category`, and `tags` (lengths `2` through `Math.min(token.length, 15)`, capped at **`80` unique prefixes per product**). Derived fields stay in sync via a `productSchema.pre('save')` async hook for single-document writes and directly inside `generateProducts()` for bulk seeding.
- **How matching works:**
  - Single token (e.g. `"cam"` or `"camera"`): `{ isActive: true, searchPrefixes: "cam" }` — exact equality against the multikey B-tree array.
  - Multiple tokens (e.g. `"wire cam"`): `{ isActive: true, searchPrefixes: { $all: ["wire", "cam"] } }`.
  - Single-character fallback (when `tokenize()` returns `[]`, e.g. `"c"`): `{ isActive: true, nameLower: { $regex: "^c" } }`. Because the regex is **left-anchored (`^`)**, MongoDB can perform a bounded range scan on `product_name_lower_idx` instead of scanning every document.
- **Why B-tree indexes help:** Because every lookup checks an exact array element or a `^`-anchored prefix, MongoDB traverses the B-tree index (`product_prefix_sold_idx`: `{ searchPrefixes: 1, soldCount: -1 }`, or `product_name_lower_idx`) directly to matching keys.
- **Sorting, limiting & pagination:** `searchProducts()` chains `.sort(sortSpec).skip((page - 1) * limit).limit(limit)`. `searchQuerySchema` clamps `page` to `1..500` and `limit` to `1..48` (default `12`).
- **Partial product-name example:** Searching `"cam"` matches `"SafeHome Wireless Security Camera ZV1000"` because `"camera"` produces `"ca"`, `"cam"`, `"came"`, `"camer"`, `"camera"` in `searchPrefixes`. Searching `"era"` will **not** match `"camera"` because mid-word substrings are never indexed.

```js
// Simplified from buildQuerySpec() in server/src/services/searchService.js
const filter = { isActive: true, searchPrefixes: 'cam' };
const sortSpec = { soldCount: -1 };
const products = await Product.find(filter)
  .select(PRODUCT_CARD_PROJECTION)
  .sort(sortSpec)
  .skip(0)
  .limit(12)
  .lean();
```

### B. Token Search (`$text`)

- **How `$text` works:** MongoDB tokenizes and stems indexed fields into an inverted text index. Queries match whole stemmed words across the indexed fields regardless of word order.
- **Index definition (`server/src/models/Product.js`):**
  ```js
  productSchema.index(
    { name: 'text', brand: 'text', category: 'text', tags: 'text', description: 'text' },
    {
      name: 'product_text_idx',
      weights: { name: 10, brand: 5, category: 4, tags: 3, description: 1 },
    }
  );
  ```
- **Weights & relevance scoring:** Higher weights make matches in `name` (`10`) contribute more to MongoDB's computed text score than matches only in `description` (`1`).
- **Using `$meta: "textScore"`:** When `sort === 'relevance'` and `usesTextSearch` is `true`, `buildQuerySpec()` sets:
  ```js
  sortSpec = { score: { $meta: 'textScore' }, soldCount: -1 };
  projectionExtras = { score: { $meta: 'textScore' } };
  ```
  MongoDB requires `$meta: 'textScore'` to be present in the projection whenever sorting by it — this applies to both live queries and `explain('executionStats')`.
- **Why multi-word queries match broadly:** In MongoDB `$text`, space-separated terms behave as a **logical OR** unless wrapped in quotes (e.g. `"wireless security camera"` matches any document containing `wireless`, `security`, **or** `camera`). That explains why the token query returned `1,748` matches and why MongoDB examined **`3,496` documents** and **`3,364` index keys** even while using a `TEXT` stage.
- **Difference from prefix matching:** Token search understands word stems and relevance weights across `description` too, but it cannot match incomplete word prefixes like `"cam"` or `"wirel"`.

```js
// Simplified from buildQuerySpec() in server/src/services/searchService.js
const filter = { isActive: true, $text: { $search: 'wireless security camera' } };
const products = await Product.find(filter)
  .select({ ...PRODUCT_CARD_PROJECTION, score: { $meta: 'textScore' } })
  .sort({ score: { $meta: 'textScore' }, soldCount: -1 })
  .limit(12)
  .lean();
```

### C. Substring Search (`$regex`)

- **Implementation:** Uses an unanchored, case-insensitive `$regex` across four fields with `$or`:
  ```js
  const safeRegex = { $regex: escapeRegex(q.trim()), $options: 'i' };
  filter.$or = [
    { name: safeRegex },
    { brand: safeRegex },
    { category: safeRegex },
    { description: safeRegex },
  ];
  ```
- **Input escaping & validation:** `escapeRegex()` (`server/src/utils/textUtils.js`) escapes regex metacharacters (`.*+?^${}()|[]\`) so input like `([a-z+` is treated as literal text rather than crashing or causing catastrophic backtracking (ReDoS). `searchQuerySchema` (`server/src/utils/validators.js`) also trims `q` and caps it at `120` characters.
- **Why B-tree indexes can't accelerate it:** An unanchored, case-insensitive regex can match anywhere inside a string, so MongoDB cannot jump to a range in a B-tree index and typically falls back to a **`COLLSCAN`**.
- **Remaining limitations:** High CPU and scan cost as catalog size grows; no relevance ranking. Note that `substring` mode is **not** included in `benchmarkQuerySchema` (`enum: ['prefix', 'token', 'filter']`), though it is available on `/api/products/search` and in the UI.

### Search Strategy Comparison

| Dimension | Prefix Search | Token Search (`$text`) | Substring Search (`$regex`) |
| :--- | :--- | :--- | :--- |
| **Matching behavior** | Word-start prefixes (`cam` → `camera`) | Whole / stemmed words (OR by default) | Arbitrary sequence anywhere (`eless` → `Wireless`) |
| **MongoDB query** | `searchPrefixes: token` (or `^term` on `nameLower`) | `$text: { $search: q }` | `$or` with unanchored `{ $regex, $options: 'i' }` |
| **Expected plan** | `IXSCAN` | `TEXT` | `COLLSCAN` |
| **Strengths** | Fast autocomplete, low `docsExamined`, respects `soldCount` | Relevance scoring via weights & `textScore`, searches `description` | Finds true mid-word substrings |
| **Limitations** | No mid-word matches; extra array/index storage (`<= 80` prefixes/doc) | No partial-word prefix matching; OR semantics examine many docs | Full scan cost; no relevance score; slow at scale |
| **Best use case** | Live autocomplete & short single-word queries | Multi-word descriptive keyword searches | Explicit mid-word search fallback |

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

## Understanding MongoDB Query Execution: IXSCAN, TEXT and COLLSCAN

`explainQuery()` in `server/src/services/benchmarkService.js` runs `.explain('executionStats')` on the exact query built by `buildQuerySpec()`, recursively walks `queryPlanner.winningPlan` (`extractStages()`), and maps stages to `COLLSCAN`, `TEXT`, or `IXSCAN` while recording `totalDocsExamined`, `totalKeysExamined`, `nReturned`, and `executionTimeMillis`.

- **`IXSCAN` (Index Scan):** MongoDB walks a B-tree index to locate matching keys and fetches only those documents. In the prefix benchmark (`q="camera"`), `IXSCAN` examined **`12` keys and `12` documents** to return **`12` results** (`execMs=9`), compared with **`12,000` documents** under `COLLSCAN`. In the Electronics price-filter benchmark, `IXSCAN` examined **`100` keys and `100` documents** (`execMs=7`) to return `12` results.
- **`TEXT` (Text Index Scan):** Represents lookup through `product_text_idx`. A `TEXT` stage does **not** guarantee small scan counts: because MongoDB `$text` evaluates matching terms across multiple words and scores candidates before returning the top 12, the benchmark for `"wireless security camera"` examined **`3,496` documents and `3,364` index keys** (`nReturned=12`).
- **`COLLSCAN` (Collection Scan):** MongoDB reads every document in the collection in storage order because no usable index applies — or because the benchmark explicitly passes `.hint({ $natural: 1 })` to simulate an unindexed baseline on `prefix` and `filter` queries. `COLLSCAN` is harmless on tiny collections, but cost grows linearly with collection size (`12,000` docs scanned here to return `12`).

| Stage | Meaning | Index Used? | Where It Appears in QuickCart | Measured Example (12,000 docs, `nReturned=12`) |
| :--- | :--- | :--- | :--- | :--- |
| **`IXSCAN`** | B-tree index key traversal | Yes | `prefix` search & `filter` queries | Prefix: `docsExamined=12`, `keysExamined=12`, `execMs=9`<br>Filter: `docsExamined=100`, `keysExamined=100`, `execMs=7` |
| **`TEXT`** | Inverted text-index scan + score | Yes (text index) | Multi-word `token` (`$text`) queries | Token: `docsExamined=3496`, `keysExamined=3364`, `execMs=59` *(indexed run)* / `108` *(baseline run)* |
| **`COLLSCAN`** | Full collection scan | No | Unanchored `substring` regex, or forced baseline (`hint({ $natural: 1 })`) | Prefix baseline: `docsExamined=12000`, `keysExamined=0`, `execMs=188`<br>Filter baseline: `docsExamined=12000`, `keysExamined=0`, `execMs=68` |

> **Important:** MongoDB's query planner chooses execution plans dynamically based on **query shape, available indexes, selectivity, sorting requirements, and collection size**. On very small collections (such as the 4-document Vitest suite), the planner can legitimately choose `COLLSCAN` even when an index exists.

---

## Caching Strategy: LRU, TTL and Cache Invalidation

QuickCart uses a zero-dependency in-memory cache (`InMemoryCache` in `server/src/services/cacheService.js`). Although `env.redisUrl` is read from `server/src/config/env.js`, **no Redis client is wired up** — `getStats()` reports `'memory (redis configured separately)'` if `REDIS_URL` is set, and `'in-memory-lru'` otherwise.

### 1. Cache Keys
- **Product search (`makeSearchCacheKey()` in `searchService.js`):** Serializes a JSON object containing `v: 1`, lowercased `q`, resolved search type (`t`), `category` (`c`), `brand` (`b`), `minPrice` (`minP`), `maxPrice` (`maxP`), `minRating` (`minR`), `inStock` (`s`), `sort`, `page` (`p`), `limit` (`l`), and `facets` (`f`).
  - *Normalization note:* `q` is lowercased (and trimmed earlier by Zod on the HTTP route). `category`, `brand`, and `inStock` keep their exact string casing.
  - Because `mode` is not in the key, only `mode === 'optimized'` reads from or writes to the cache so baseline/bypassed modes never collide with cached results.
- **Autocomplete (`getSearchSuggestions()`):** `` `suggest:${q.toLowerCase()}:${safeLimit}` ``.
- **Catalog overview (`getCatalogMeta()`):** fixed key `'catalog:meta'`.

### 2. LRU Behavior & Capacity
- Implemented with JavaScript's `Map`, which preserves insertion order, with `maxEntries = 500`.
- On **`get(key)`**, a valid hit runs `this.store.delete(key)` followed by `this.store.set(key, entry)`, moving that entry to the end (most recently used).
- On **`set(key, value, ttlMs)`**, if the cache is already at `maxEntries`, it evicts `this.store.keys().next().value` (the oldest / least recently used entry) and increments `stats.evictions`.

### 3. TTL Expiration
- Default TTL comes from `env.cacheTtlMs` (`CACHE_TTL_MS`, defaulting to **`60,000` ms / 60s**).
  - `searchProducts()` uses the default **60s**.
  - `getSearchSuggestions()` passes **`30,000` ms (30s)**.
  - `getCatalogMeta()` passes **`120,000` ms (120s)**.
- Expiration is checked **lazily on read** (`if (Date.now() > entry.expiresAt)` deletes the entry and counts a miss). There is **no** background cleanup interval/timer.

### 4. Cache Invalidation
- `createProduct`, `updateProduct`, and `deleteProduct` in `server/src/controllers/productController.js` all call `cacheService.invalidateAll()`, clearing the entire `Map` and incrementing `stats.invalidations`.
- Clearing the whole cache is simple and guarantees no stale product listings, suggestions, facet counts, or catalog metadata remain after writes — at the trade-off of dropping unrelated cached searches on every admin mutation.

### 5. Cache Hit / Miss Flow & Response Headers

```mermaid
flowchart TD
    Req["Incoming Request (/api/products/search or /suggestions)"]
    Key["Build Deterministic Cache Key"]
    Lookup{"cacheService.get(key)"}
    Hit["Cache HIT: Update LRU Order, dbQueries = 0"]
    Miss["Cache MISS or TTL Expired"]
    Query["Run MongoDB Query (find + countDocuments + optional fetchFacets)"]
    Store["cacheService.set(key, payload, ttlMs)"]
    Resp["Return JSON + X-Cache + X-Query-Time-Ms"]

    Req --> Key --> Lookup
    Lookup -->|"Valid Entry"| Hit --> Resp
    Lookup -->|"Missing / Expired"| Miss --> Query --> Store --> Resp
```

- **`X-Cache` (`HIT` / `MISS`)** and **`X-Query-Time-Ms`** are set by `searchProductsHandler` and `suggestionsHandler` in `server/src/controllers/productController.js` (and exposed via CORS `exposedHeaders` in `server/src/app.js`). Note that `listProducts` (`GET /api/products`) currently does **not** set these headers.
- **Timing distinction:** `X-Query-Time-Ms` measures **server-side service execution time** using `process.hrtime.bigint()`. On a cache hit, that reflects an in-process `Map` lookup (not a MongoDB query); on a cache miss, it covers MongoDB `find` + `countDocuments` (+ `fetchFacets` when enabled) plus JS shaping — **still excluding** Express routing, TLS/TCP latency, and browser rendering.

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

## Performance Benchmarking: Methodology and Interpretation

### How the Four Variants Work (`server/src/services/benchmarkService.js`)

Each run executes against the same `12,000`-document catalog using the exact same `filter`, `sortSpec`, and `limit=12` (page 1, no `skip`, and **without** `fetchFacets()` — unlike live `/api/products/search` which also runs the facet aggregation when `facets !== 'false'`):

1. **`baseline` (`cache-bypassed`):** For non-`$text` queries, forces `COLLSCAN` via `.hint({ $natural: 1 })` on both `find()` and `countDocuments()`. Fetches full documents (no card projection) and converts Mongoose docs via `.toObject()` to include hydration overhead.
2. **`indexed` (`cache-bypassed`):** Removes the `$natural` hint so MongoDB uses its chosen index plan (`IXSCAN` or `TEXT`), while keeping full documents and non-lean hydration — isolating **index selection** from projection/hydration.
3. **`indexedLean` (`cache-bypassed`):** Keeps the index plan and adds `.select(PRODUCT_CARD_PROJECTION)` + `.lean()` — isolating **projection + skipping Mongoose document hydration**.
4. **`optimizedCached` (`app-cache-enabled`):** Seeds the in-memory `cacheService` entry once, then measures repeated lookups via `cacheService.get(benchCacheKey)` — isolating **application-level caching** from database queries.

### Timing, Percentiles & Execution Stats
- Each variant runs **`warmup = 3`** unmeasured iterations before **`iterations = 15`** timed iterations.
- Elapsed time is captured around each executor call using `process.hrtime.bigint()` (`hrNowNs()` / `hrElapsedMs()` in `server/src/utils/stats.js`).
- `summarizeLatencies()` computes mean (`avgMs`), `minMs`, `maxMs`, and nearest-rank percentiles (`p50Ms`, `p95Ms`, `p99Ms`).
- `calcImprovementPct(beforeMs, afterMs)` computes `((beforeMs - afterMs) / beforeMs) * 100` rounded to 2 decimal places (producing negative percentages honestly when a variant is slower).
- `explainQuery()` captures `docsExamined`, `keysExamined`, `nReturned`, `executionTimeMillis`, and stage names from MongoDB `.explain('executionStats')`.

### Benchmark Honesty & Important Caveats
- **In-process cache time ≠ HTTP latency:** `optimizedCached` (`0.003–0.007 ms`) measures a Node.js `Map.get()` lookup in memory — **not** a MongoDB query and **not** a full HTTP request (routing, middleware, JSON serialization, and network are excluded).
- **Why `"100%"` appears in summary output:** `calcImprovementPct()` rounds `99.997%–99.998%` to 2 decimals (`(248.062 - 0.007) / 248.062 = 99.9972%` → **`100%`**). Cache hits are **not** literally zero-latency; they take ~`0.003–0.007 ms` in-process.
- **Small sample size (`15` runs):** With only 15 measured iterations, `p95` and `p99` both land on the single slowest sample (`idx = Math.ceil(0.95 * 15) - 1 = 14`, same as `p99`!), making tail percentiles sensitive to single spikes.
- **Token-search `baseline` vs `indexed`:** MongoDB forbids `.hint({ $natural: 1 })` on `$text` queries, so **`canForceCollScan` is `false` for `token`**. Both `baseline` and `indexed` used the **exact same `TEXT` plan** (`docsExamined=3496`, `keysExamined=3364`). The `44.97%` drop (`159.870 → 87.981 ms`) therefore reflects runtime/buffer/CPU variance between loops rather than switching from `COLLSCAN` to an index.
- **Negative `.lean()` / projection deltas:** In `prefix` (`-3.08%`) and `token` (`-10.53%`), `countDocuments()` running alongside a 12-document `find()` dominated total time and laptop CPU noise hid hydration savings. In `filter`, where the query itself was lighter, `indexedLean` cut avg latency by `40.99%` (`58.841 → 34.720 ms`).
- **Count parity ≠ full result parity:** `parityOk` in `benchmarkService.js` only checks that `totalMatches` is equal across the four variants. It does **not** currently verify identical product IDs or identical sort ordering (a worthwhile enhancement would compare ordered `_id` arrays).
- **Environment note:** Plain `npm run benchmark` against `127.0.0.1:27017` fails with `ECONNREFUSED` when local MongoDB isn't started; `npm run benchmark:demo` runs on `mongodb-memory-server` instead.

### Benchmark Interpretation Summary

| Benchmark | What Was Measured | Plan Shown (`explain`) | Latency Result (avg) | Reasonable Conclusion | Limitations |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Prefix (`"camera"`)** | Forced `COLLSCAN` vs `product_prefix_sold_idx`, then `.lean()`+projection, then app cache (`1,500` matches) | `COLLSCAN` (`12,000` docs) → `IXSCAN` (`12` docs, `12` keys) | `248.062` → `73.701` (`70.29%`) → `75.972` (`-3.08%`) → `0.007 ms` (`99.997%`) | Multikey prefix index dramatically reduced scanned documents (`1,000×` fewer) and latency; cache eliminates repeated DB calls | `15` runs → unstable `p95`/`p99`; count parity only; cache time excludes HTTP |
| **Token (`"wireless security camera"`)** | Two `$text` loops (non-lean vs non-lean), then `.lean()`+projection, then app cache (`1,748` matches) | Both `TEXT` (`3,496` docs, `3,364` keys; `execMs` `108` vs `59`) | `159.870` → `87.981` (`44.97%`) → `97.246` (`-10.53%`) → `0.003 ms` (`99.998%`) | Cannot isolate index vs no-index because MongoDB requires `$text` index; OR terms scan many docs even with `TEXT` | Identical scan counts between baseline & indexed; hydration delta lost in variance |
| **Filter (`Electronics`, ₹1k–₹15k)** | Forced `COLLSCAN` vs ESR compound index, then `.lean()`+projection, then app cache (`1,500` matches) | `COLLSCAN` (`12,000` docs) → `IXSCAN` (`100` docs, `100` keys) | `154.790` → `58.841` (`61.99%`) → `34.720` (`40.99%`) → `0.003 ms` (`99.998%`) | Compound ESR index cut scanned docs `120×`; `.lean()` + projection showed clear savings here across avg, p50, and p95 | `15` runs; page 1 without facets; single-machine in-memory `mongod` |

---

## API Reference & Examples

Base URL: `http://localhost:5000/api` (or `http://localhost:5001/api` in `dev:demo` mode).
A ready-to-import collection lives at [QuickCart.postman_collection.json](postman/QuickCart.postman_collection.json). *(Sample JSON values below are illustrative examples matching the controller response schemas.)*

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

## Security Architecture: JWT Authentication, RBAC and Cart Ownership

### 1. JWT Authentication
- **Registration (`POST /api/auth/register` in `server/src/controllers/authController.js`):** Validates `{ name, email, password }` with `registerSchema` (`password` min `8`, max `72`). Normalizes `email` to lowercase, returns `409 Conflict` if it already exists, hashes the password using `bcryptjs` with **10 salt rounds**, always assigns `role: 'user'` (clients cannot self-assign `admin`), signs a JWT, and returns `user.toJSON()` (which strips `passwordHash` and `__v`).
- **Login (`POST /api/auth/login`):** Explicitly opts in to `.select('+passwordHash')` (because `passwordHash` has `select: false` in `server/src/models/User.js`), verifies with `user.comparePassword()`, and returns `401` with a generic `'Invalid email or password.'` message on failure.
- **Token payload & expiry (`signToken()`):** Signs `{ sub: user._id.toString(), role: user.role }` using `env.jwtSecret` and `expiresIn: env.jwtExpiresIn` (default `'7d'`).
- **Client transport (`client/src/api/client.js`):** Stores the token in `localStorage` under `quickcart_token` and attaches `Authorization: Bearer <token>` on every request via an Axios interceptor. *(Trade-off: `localStorage` is simpler for a SPA + Postman assessment than `httpOnly` cookies, but is accessible to JavaScript if an XSS vulnerability occurred.)*
- **Backend verification (`protect` in `server/src/middleware/auth.js`):** Checks for the `Bearer ` prefix, calls `jwt.verify(token, env.jwtSecret)`, and loads the user from MongoDB with `User.findById(decoded.sub).select('-passwordHash')`. Re-querying the DB ensures deleted users are rejected immediately and role changes take effect without waiting for token expiry.
  - Missing header / token → `401` (`Authentication required. Please log in.` / `Authentication token missing.`)
  - Invalid or expired JWT → `401` (`Invalid or expired authentication token.`)
  - Deleted user → `401` (`User account no longer exists.`)
  - Missing server `JWT_SECRET` → `500`

### 2. Admin Authorization / RBAC
- User roles are constrained to `'user' | 'admin'` in `server/src/models/User.js`.
- Authentication (`protect`) and authorization (`authorize(...allowedRoles)`) are separate middleware functions in `server/src/middleware/auth.js`.
- In `server/src/routes/productRoutes.js`, catalog mutations chain both middlewares:
  - `POST /api/products` → `protect, authorize('admin'), createProduct`
  - `PUT /api/products/:id` → `protect, authorize('admin'), updateProduct`
  - `DELETE /api/products/:id` → `protect, authorize('admin'), deleteProduct`
- Hiding admin UI elements (`ProtectedRoute` with `adminOnly` in `client/src/routes/ProtectedRoute.jsx`) is strictly a UX convenience — a non-admin calling those APIs directly still receives `403 Forbidden` from the backend.

### 3. Cart Ownership
- In `server/src/routes/cartRoutes.js`, `router.use(protect)` protects every cart endpoint (`GET /api/cart`, `POST /api/cart`, `PUT /api/cart/:productId`, `DELETE /api/cart/:productId`).
- `cartController.js` never accepts a `userId` from the request body or URL params — every query scopes strictly to **`req.user._id`** derived from the verified JWT.
- `cartAddSchema` and `cartUpdateSchema` (`server/src/utils/validators.js`) validate `productId` as a valid MongoDB ObjectId (`mongoose.Types.ObjectId.isValid`), clamp `quantity` to integers (`1..99` on add, `0..99` on update where `0` removes the item), and enforce live `product.stock` checks.
- Even though `priceSnapshot` is stored on cart items, `buildCartResponse()` populates live `Product` records and recomputes `unitPrice`, `subtotal`, `shipping` (`0` when empty or `>= 999`, else `99`), and `total` server-side so clients cannot tamper with prices.

### 4. Additional Hardening
- **Rate limiting (`server/src/middleware/rateLimiter.js`):** Outside `NODE_ENV === 'test'`: auth `30` req / 15 min, search/suggestions `120` req / min, benchmark `12` req / min.
- **HTTP security (`server/src/app.js`):** `helmet()`, `express.json({ limit: '100kb' })`, CORS with `credentials: true` and `exposedHeaders: ['X-Query-Time-Ms', 'X-Cache']`, and centralized error handling hiding stack traces in production.
  - *Discrepancy to note:* `allowedOrigins` in `app.js` always includes `http://localhost:5173` and `http://localhost:5174` alongside `env.clientUrl` even in production (though regex `^http://localhost:\d+$` is restricted to non-production). Also, `/api/performance/*` routes are rate-limited (`benchmarkLimiter`) but **not** behind `protect`/`authorize('admin')` so evaluators can explore benchmarks easily.

### Security Request Flow

```mermaid
flowchart TD
    Req["Client Request (Authorization: Bearer JWT)"]
    Protect["protect Middleware (Check Header & Bearer Prefix)"]
    Verify["jwt.verify(token, JWT_SECRET)"]
    LoadUser["Load User from MongoDB (User.findById, omit passwordHash)"]
    Authz{"Role / Ownership Check"}
    Admin["authorize('admin') for Product Writes"]
    CartScope["Scope Query to req.user._id for Cart"]
    Ctrl["Controller (Zod Validation + DB Action)"]
    Reject401["401 Unauthorized"]
    Reject403["403 Forbidden"]
    Resp["JSON Response"]

    Req --> Protect
    Protect -->|"Missing"| Reject401
    Protect --> Verify
    Verify -->|"Invalid / Expired"| Reject401
    Verify --> LoadUser
    LoadUser -->|"Not Found"| Reject401
    LoadUser --> Authz
    Authz -->|"Non-Admin on Admin Route"| Reject403
    Authz -->|"Admin Route OK"| Admin --> Ctrl --> Resp
    Authz -->|"Cart Route"| CartScope --> Ctrl --> Resp
```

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

**Out of Scope**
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

## Technical Understanding: Key Engineering Decisions

Concise explanations of how QuickCart actually works under the hood (interview-ready):

1. **How do prefix, token, and substring searches work differently?**
   In `searchService.js`, `prefix` matches word starts against a precomputed `searchPrefixes` array (`IXSCAN` on `product_prefix_sold_idx`, falling back to `^term` on `nameLower` for 1-char queries). `token` uses MongoDB `$text` against `product_text_idx` for weighted whole/stemmed multi-word matching (`name: 10` down to `description: 1`). `substring` uses an escaped, unanchored `$regex` across four fields (`$or`), which finds mid-word matches like `"eless"` but cannot use a normal B-tree index.

2. **Why does MongoDB select `IXSCAN`, `TEXT`, or `COLLSCAN`?**
   The planner matches query shape, indexes, selectivity, and sort order. Anchored prefix checks and equality/range filters let MongoDB walk a B-tree (`IXSCAN` — e.g. `12` docs examined instead of `12,000` for `"camera"`). `$text` queries require the inverted text index (`TEXT` — still examining `3,496` docs here because OR-ed multi-word terms match broadly). Unanchored regex or a forced `.hint({ $natural: 1 })` baseline leaves no usable index path, causing `COLLSCAN`.

3. **How does the LRU cache manage keys, expiration, and invalidation?**
   `cacheService.js` wraps a JS `Map` capped at `500` entries. Keys serialize normalized search params (`makeSearchCacheKey`), suggestion term + limit, or `'catalog:meta'`. On a hit, deleting and re-inserting moves the key to the most-recently-used end; when full, the first key in `Map` iteration order is evicted. TTL is checked lazily on read (`60s` search default, `30s` suggestions, `120s` catalog meta). Any admin product create/update/delete calls `invalidateAll()` so stale catalog entries aren't served.

4. **How does the benchmark separate indexing, hydration/projection, and caching?**
   `benchmarkService.js` executes four loops over the exact same query/filter/limit with `3` warm-up and `15` measured runs using `process.hrtime.bigint()`: `baseline` (forced `COLLSCAN` when non-`$text`, full docs, non-lean, cache bypassed), `indexed` (index plan, still full docs & non-lean), `indexedLean` (adds `PRODUCT_CARD_PROJECTION` + `.lean()`), and `optimizedCached` (reads pre-seeded in-memory cache). It compares adjacent pairs so each optimization layer's delta is isolated — including honestly surfacing noise/regressions and noting that `token` cannot bypass `$text`.

5. **How are JWT authentication, admin authorization, and cart ownership enforced?**
   Passwords are hashed with `bcryptjs` (10 salt rounds) and excluded via `select: false` / `toJSON`. Login/register sign `{ sub, role }` with `JWT_SECRET` (`7d` default expiry). `protect` verifies the Bearer token and re-fetches the user from MongoDB; `authorize('admin')` independently guards product CRUD routes on the server (`403` for regular users); and every `/api/cart` handler scopes queries strictly to `req.user._id` while recomputing totals from live `Product` prices.

### Known Limitations and Trade-offs

- **Unanchored substring performance:** `substring` mode runs an unanchored `$regex` (`COLLSCAN`) with no relevance ranking; MongoDB Atlas Search or an n-gram engine would be needed at production scale.
- **In-memory cache scope:** `cacheService` stores entries inside a single Node.js process (`maxEntries: 500`, lazy TTL expiration with no background sweeper). Despite `env.redisUrl` existing in `config/env.js`, no Redis client is implemented, so multiple server instances would not share cache state.
- **Coarse cache invalidation:** Every product create/update/delete calls `invalidateAll()`, flushing unrelated search/suggestion entries to keep invalidation simple and bug-free.
- **Benchmark sample size & scope:** `15` iterations make `p95` and `p99` identical/noisy on a 4-core laptop; benchmarks skip `fetchFacets()` and `skip` offsets, run against `mongodb-memory-server` rather than a production replica set, check only `totalMatches` count parity (not ordered `_id` parity), and cannot disable the text index for `$text` baseline comparisons.
- **Text-search execution cost:** OR-style multi-word `$text` queries still inspect thousands of documents (`3,496` docs / `3,364` keys for `"wireless security camera"`).
- **Auth & route trade-offs:** JWTs live in `localStorage` (simpler than `httpOnly` cookies, higher XSS exposure), `/api/performance/*` endpoints are unauthenticated for easy evaluator access (rate-limited only), and `allowedOrigins` in `app.js` keeps `localhost:5173`/`5174` even in production.
- **Offset pagination & scope:** Deep `skip`/`limit` pagination scales poorly compared to cursor pagination; checkout/payment processing is intentionally excluded.
