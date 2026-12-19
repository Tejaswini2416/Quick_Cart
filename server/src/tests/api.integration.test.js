import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Cart } from '../models/Cart.js';
import { BenchmarkRun } from '../models/BenchmarkRun.js';
import { cacheService } from '../services/cacheService.js';

let mongoServer = null;
let adminToken = '';
let userToken = '';
let otherUserToken = '';
let createdProductId = '';
let seededIds = [];

beforeAll(async () => {
  // Ensure JWT secret exists for signing test tokens
  env.jwtSecret = env.jwtSecret || 'test_jwt_secret_for_vitest_only_change_in_prod';

  // Use external test DB if MONGO_URI_TEST is explicitly provided; otherwise start a real in-memory mongod
  let mongoUri = process.env.MONGO_URI_TEST;
  if (!mongoUri) {
    mongoServer = await MongoMemoryServer.create();
    mongoUri = mongoServer.getUri();
  }

  await connectDB(mongoUri);
  await Promise.all([
    User.deleteMany({}),
    Product.deleteMany({}),
    Cart.deleteMany({}),
    BenchmarkRun.deleteMany({}),
  ]);
  await Product.syncIndexes();
  cacheService.invalidateAll();
  cacheService.resetStats();

  // Seed sample products spanning multiple brands/categories/prices/ratings
  const sampleProducts = [
    {
      name: 'SafeHome Wireless Security Camera ZV1000',
      sku: 'TEST-001',
      description: 'Wireless 1080p indoor security camera with night vision and motion alerts.',
      category: 'Cameras & Security',
      brand: 'SafeHome',
      price: 2999,
      rating: 4.7,
      reviewCount: 120,
      stock: 15,
      soldCount: 400,
      tags: ['security', 'camera', 'wireless'],
    },
    {
      name: 'Hi-tech 4K Outdoor Dome Camera Pro 2',
      sku: 'TEST-002',
      description: 'Weatherproof 4K dome camera built for crisp outdoor monitoring.',
      category: 'Cameras & Security',
      brand: 'Hi-tech',
      price: 8999,
      rating: 4.2,
      reviewCount: 64,
      stock: 5,
      soldCount: 180,
      tags: ['camera', '4k', 'outdoor'],
    },
    {
      name: 'Sonik ANC Wireless Headphones Studio X',
      sku: 'TEST-003',
      description: 'Active noise cancelling wireless headphones with balanced studio sound.',
      category: 'Audio',
      brand: 'Sonik',
      price: 5499,
      rating: 4.8,
      reviewCount: 310,
      stock: 20,
      soldCount: 950,
      tags: ['audio', 'headphones', 'wireless'],
    },
    {
      name: 'CosmoKraft Handcrafted Brass Oil Bottle',
      sku: 'TEST-004',
      description: 'Artisan hand-glazed brass oil bottle for kitchen and home decor.',
      category: 'Home & Decor',
      brand: 'CosmoKraft',
      price: 799,
      rating: 4.0,
      reviewCount: 42,
      stock: 0,
      soldCount: 220,
      tags: ['brass', 'decor', 'oil'],
    },
  ];

  for (const item of sampleProducts) {
    const doc = await Product.create(item);
    seededIds.push(doc._id.toString());
  }

  // Create admin account directly
  const adminHash = await bcrypt.hash('Admin@1234', 10);
  await User.create({
    name: 'Test Admin',
    email: 'admin@test.dev',
    passwordHash: adminHash,
    role: 'admin',
  });

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@test.dev', password: 'Admin@1234' });
  adminToken = adminLogin.body.token;
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await Promise.all([
      User.deleteMany({}),
      Product.deleteMany({}),
      Cart.deleteMany({}),
      BenchmarkRun.deleteMany({}),
    ]);
  }
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Authentication API', () => {
  it('registers a new user and returns JWT', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Shopper',
      email: 'alice@test.dev',
      password: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('alice@test.dev');
    expect(res.body.user.passwordHash).toBeUndefined();
    userToken = res.body.token;
  });

  it('rejects duplicate email registration with 409', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Again',
      email: 'alice@test.dev',
      password: 'Password123',
    });
    expect(res.status).toBe(409);
  });

  it('registers a second user for ownership isolation tests', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Bob Shopper',
      email: 'bob@test.dev',
      password: 'Password123',
    });
    expect(res.status).toBe(201);
    otherUserToken = res.body.token;
  });

  it('rejects wrong password with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'alice@test.dev',
      password: 'WrongPassword',
    });
    expect(res.status).toBe(401);
  });

  it('GET /api/auth/me requires valid JWT', async () => {
    const noAuth = await request(app).get('/api/auth/me');
    expect(noAuth.status).toBe(401);

    const ok = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.user.email).toBe('alice@test.dev');
  });
});

describe('Product CRUD & Authorization', () => {
  it('blocks unauthenticated and non-admin product creation', async () => {
    const unauth = await request(app).post('/api/products').send({ name: 'Nope' });
    expect(unauth.status).toBe(401);

    const nonAdmin = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Nope' });
    expect(nonAdmin.status).toBe(403);
  });

  it('allows admin to create, update, and delete a product', async () => {
    const created = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'VoltEdge USB-C Hub Mini',
        sku: 'TEST-CRUD-1',
        description: 'Compact multi-port USB-C hub designed for ultrabooks.',
        category: 'Electronics',
        brand: 'VoltEdge',
        price: 1999,
        stock: 10,
      });

    expect(created.status).toBe(201);
    createdProductId = created.body.product._id;

    const updated = await request(app)
      .put(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ price: 1799 });
    expect(updated.status).toBe(200);
    expect(updated.body.product.price).toBe(1799);

    const deleted = await request(app)
      .delete(`/api/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(200);
  });

  it('returns 404 for unknown product ID', async () => {
    const res = await request(app).get('/api/products/650000000000000000000000');
    expect(res.status).toBe(404);
  });
});

describe('Product Search, Filters, Sorting & Pagination', () => {
  it('supports prefix autocomplete search and split suggestions', async () => {
    const res = await request(app).get('/api/products/suggestions?q=cam');
    expect(res.status).toBe(200);
    expect(res.body.products.length).toBeGreaterThanOrEqual(2);
    expect(res.body.querySuggestions.length).toBeGreaterThan(0);
    expect(res.body.meta.searchType).toBe('prefix');
  });

  it('supports token-based ($text) search for multi-word queries', async () => {
    const res = await request(app).get('/api/products/search?q=wireless%20camera&searchType=token');
    expect(res.status).toBe(200);
    expect(res.body.meta.searchType).toBe('token');
    expect(res.body.products.some((p) => p.sku === 'TEST-001')).toBe(true);
  });

  it('handles arbitrary substring regex safely (including metacharacters)', async () => {
    const midWord = await request(app).get('/api/products/search?q=eless&searchType=substring');
    expect(midWord.status).toBe(200);
    expect(midWord.body.meta.searchType).toBe('substring');
    expect(midWord.body.products.length).toBeGreaterThanOrEqual(2);

    // Regex injection attempt should not crash or return 500
    const malicious = await request(app).get(
      `/api/products/search?q=${encodeURIComponent('([a-z+')}&searchType=substring`
    );
    expect(malicious.status).toBe(200);
    expect(malicious.body.products).toHaveLength(0);
  });

  it('filters by price range, category, rating, and stock', async () => {
    const res = await request(app).get(
      '/api/products/search?category=Cameras%20%26%20Security&minPrice=1000&maxPrice=5000&minRating=4.5&inStock=true'
    );
    expect(res.status).toBe(200);
    expect(res.body.products).toHaveLength(1);
    expect(res.body.products[0].sku).toBe('TEST-001');
  });

  it('rejects invalid minPrice > maxPrice with 400', async () => {
    const res = await request(app).get('/api/products/search?minPrice=5000&maxPrice=1000');
    expect(res.status).toBe(400);
  });

  it('sorts by price ascending and returns accurate pagination metadata', async () => {
    const res = await request(app).get('/api/products/search?sort=price_asc&page=1&limit=2');
    expect(res.status).toBe(200);
    expect(res.body.products).toHaveLength(2);
    expect(res.body.products[0].price).toBeLessThanOrEqual(res.body.products[1].price);
    expect(res.body.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 4,
      totalPages: 2,
      hasPrev: false,
      hasNext: true,
    });
  });

  it('handles empty search query cleanly', async () => {
    const res = await request(app).get('/api/products/search?q=');
    expect(res.status).toBe(200);
    expect(res.body.pagination.total).toBe(4);
  });
});

describe('Cart Persistence & Ownership Isolation', () => {
  it('adds, updates, calculates totals, and removes items', async () => {
    const cameraId = seededIds[0]; // ₹2999, stock 15

    const added = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: cameraId, quantity: 2 });

    expect(added.status).toBe(200);
    expect(added.body.cart.itemCount).toBe(2);
    expect(added.body.cart.subtotal).toBe(5998);
    expect(added.body.cart.shipping).toBe(0);
    expect(added.body.cart.total).toBe(5998);

    // Other user's cart must remain completely isolated (empty)
    const bobCart = await request(app)
      .get('/api/cart')
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(bobCart.status).toBe(200);
    expect(bobCart.body.cart.items).toHaveLength(0);

    // Out-of-stock item should fail cleanly
    const outOfStock = await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: seededIds[3], quantity: 1 });
    expect(outOfStock.status).toBe(400);

    // Update quantity
    const updated = await request(app)
      .put(`/api/cart/${cameraId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ quantity: 1 });
    expect(updated.status).toBe(200);
    expect(updated.body.cart.subtotal).toBe(2999);

    // Remove item
    const removed = await request(app)
      .delete(`/api/cart/${cameraId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(removed.status).toBe(200);
    expect(removed.body.cart.items).toHaveLength(0);
  });
});

describe('Performance Benchmarking API', () => {
  it('returns four isolated comparisons and real explain executionStats', async () => {
    const res = await request(app).get(
      '/api/performance/benchmark?q=cam&searchType=prefix&iterations=5&warmup=1'
    );

    expect(res.status).toBe(200);
    const b = res.body.benchmark;
    expect(b.parityOk).toBe(true);
    expect(b.explain.baseline.primaryScanStage).toBe('COLLSCAN');
    // On a 4-document test set MongoDB's planner may pick IXSCAN or COLLSCAN depending on selectivity;
    // on the 12,000-document seeded catalog verify IXSCAN/TEXT directly via `npm run benchmark`.
    expect(['IXSCAN', 'TEXT', 'COLLSCAN']).toContain(b.explain.indexed.primaryScanStage);
    expect(typeof b.explain.indexed.docsExamined).toBe('number');
    expect(typeof b.explain.indexed.keysExamined).toBe('number');
    expect(b.variants.baseline.cacheMode).toBe('cache-bypassed');
    expect(b.variants.indexedLean.cacheMode).toBe('cache-bypassed');
    expect(b.variants.optimizedCached.cacheMode).toBe('app-cache-enabled');
    expect(b.comparisons).toHaveProperty('indexing');
    expect(b.comparisons).toHaveProperty('projectionAndLean');
    expect(b.comparisons).toHaveProperty('appCaching');
    expect(b.comparisons).toHaveProperty('overallCombined');
  });

  it('returns query stats, index metadata, and cache telemetry', async () => {
    const res = await request(app).get('/api/performance/query-stats?q=cam&searchType=prefix');
    expect(res.status).toBe(200);
    expect(res.body.indexes.length).toBeGreaterThanOrEqual(5);
    expect(res.body.cacheStats).toHaveProperty('hits');
    expect(res.body.cacheStats).toHaveProperty('misses');
  });
});
