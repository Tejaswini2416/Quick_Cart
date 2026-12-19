import { env } from '../config/env.js';

/**
 * Simple, zero-dependency in-memory LRU cache with TTL.
 * Redis remains completely optional: the platform works out of the box
 * using this cache. If REDIS_URL is configured in the future, a Redis
 * adapter can implement the same get/set/invalidate/getStats interface.
 */
class InMemoryCache {
  constructor(maxEntries = 500, defaultTtlMs = env.cacheTtlMs) {
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
    this.store = new Map();
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      evictions: 0,
      invalidations: 0,
    };
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      this.stats.misses += 1;
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.stats.misses += 1;
      return null;
    }

    // Refresh insertion order to maintain basic LRU behavior
    this.store.delete(key);
    this.store.set(key, entry);
    this.stats.hits += 1;
    return entry.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      this.store.delete(oldestKey);
      this.stats.evictions += 1;
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
    this.stats.sets += 1;
  }

  invalidateAll() {
    const cleared = this.store.size;
    this.store.clear();
    this.stats.invalidations += 1;
    return cleared;
  }

  resetStats() {
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      evictions: 0,
      invalidations: 0,
    };
  }

  getStats() {
    const total = this.stats.hits + this.stats.misses;
    return {
      backend: env.redisUrl ? 'memory (redis configured separately)' : 'in-memory-lru',
      entries: this.store.size,
      maxEntries: this.maxEntries,
      defaultTtlMs: this.defaultTtlMs,
      ...this.stats,
      hitRatePct: total > 0 ? Number(((this.stats.hits / total) * 100).toFixed(2)) : 0,
    };
  }
}

export const cacheService = new InMemoryCache();
