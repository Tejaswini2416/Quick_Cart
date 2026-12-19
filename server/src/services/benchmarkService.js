import { Product, PRODUCT_CARD_PROJECTION } from '../models/Product.js';
import { BenchmarkRun } from '../models/BenchmarkRun.js';
import { buildQuerySpec } from './searchService.js';
import { cacheService } from './cacheService.js';
import {
  hrNowNs,
  hrElapsedMs,
  summarizeLatencies,
  calcImprovementPct,
} from '../utils/stats.js';

/**
 * Recursively collects MongoDB winning plan stage labels (COLLSCAN, IXSCAN, TEXT, FETCH, SORT).
 */
function extractStages(planNode, acc = []) {
  if (!planNode) return acc;
  if (planNode.stage) acc.push(planNode.stage);
  if (planNode.inputStage) extractStages(planNode.inputStage, acc);
  if (Array.isArray(planNode.inputStages)) {
    for (const child of planNode.inputStages) {
      extractStages(child, acc);
    }
  }
  return acc;
}

/**
 * Runs MongoDB explain('executionStats') for a given query filter and returns
 * accurate scan/return metrics and plan stages.
 */
export async function explainQuery({
  filter,
  sortSpec,
  forceCollScan = false,
  limit = 12,
  useProjection = false,
  projectionExtras = {},
}) {
  let query = Product.find(filter);

  if (useProjection) {
    query = query.select({ ...PRODUCT_CARD_PROJECTION, ...projectionExtras });
  } else if (Object.keys(projectionExtras).length > 0) {
    // MongoDB requires $meta projection whenever sorting by $meta: 'textScore'
    query = query.select(projectionExtras);
  }
  if (forceCollScan) {
    query = query.hint({ $natural: 1 });
  }

  query = query.sort(sortSpec).limit(limit);
  const raw = await query.explain('executionStats');
  const stats = raw?.executionStats || {};
  const winningPlan = raw?.queryPlanner?.winningPlan || {};
  const stages = extractStages(winningPlan);

  let primaryScanStage = 'UNKNOWN';
  if (stages.includes('COLLSCAN')) primaryScanStage = 'COLLSCAN';
  else if (stages.includes('TEXT') || stages.includes('TEXT_MATCH')) primaryScanStage = 'TEXT';
  else if (stages.includes('IXSCAN')) primaryScanStage = 'IXSCAN';

  return {
    primaryScanStage,
    stages,
    executionTimeMillis: stats.executionTimeMillis ?? 0,
    docsExamined: stats.totalDocsExamined ?? 0,
    keysExamined: stats.totalKeysExamined ?? 0,
    nReturned: stats.nReturned ?? 0,
    usedIndex: primaryScanStage === 'IXSCAN' || primaryScanStage === 'TEXT',
  };
}

/**
 * Runs a single timed variant loop (after unmeasured warm-up iterations).
 */
async function measureVariant({ label, cacheEnabled, warmup, iterations, executor }) {
  for (let i = 0; i < warmup; i += 1) {
    await executor();
  }

  const samples = [];
  let lastCount = 0;

  for (let i = 0; i < iterations; i += 1) {
    const startNs = hrNowNs();
    const res = await executor();
    samples.push(hrElapsedMs(startNs));
    lastCount = res.total;
  }

  return {
    label,
    cacheMode: cacheEnabled ? 'app-cache-enabled' : 'cache-bypassed',
    totalMatches: lastCount,
    ...summarizeLatencies(samples),
    samplesMs: samples.map((s) => Number(s.toFixed(3))),
  };
}

/**
 * Runs four isolated, apples-to-apples comparisons on the exact same dataset,
 * filters, and equivalent result semantics:
 *   1. Indexing: baseline (COLLSCAN) vs indexed (IXSCAN/TEXT) [both full docs, non-lean, cache-bypassed]
 *   2. Projection + .lean(): indexed [full, non-lean] vs indexedLean [projected, .lean()] [both cache-bypassed]
 *   3. Application caching: indexedLean [cache-bypassed] vs optimizedCached [app cache enabled]
 *   4. Overall combined: baseline vs optimizedCached
 */
export async function runIsolatedBenchmark(params) {
  const {
    q = 'camera',
    searchType = 'prefix',
    category = '',
    brand = '',
    minPrice,
    maxPrice,
    iterations = 15,
    warmup = 3,
    limit = 12,
  } = params;

  const { effectiveType, filter, sortSpec, usesTextSearch, projectionExtras } =
    buildQuerySpec({
      q,
      searchType,
      category,
      brand,
      minPrice,
      maxPrice,
      sort: searchType === 'token' ? 'relevance' : 'bestseller',
    });

  const catalogSize = await Product.countDocuments();
  const canForceCollScan = !usesTextSearch;

  // Explain plans directly from MongoDB
  const [baselineExplain, indexedExplain] = await Promise.all([
    explainQuery({
      filter,
      sortSpec,
      forceCollScan: canForceCollScan,
      limit,
      useProjection: false,
      projectionExtras,
    }),
    explainQuery({
      filter,
      sortSpec,
      forceCollScan: false,
      limit,
      useProjection: true,
      projectionExtras,
    }),
  ]);

  const benchCacheKey = `bench:${JSON.stringify({ q, effectiveType, category, brand, minPrice, maxPrice, limit })}`;

  // Variant 1: Baseline (COLLSCAN when supported, full docs, non-lean, cache-bypassed)
  const baseline = await measureVariant({
    label: 'Baseline (Unindexed · Full Docs · Non-Lean)',
    cacheEnabled: false,
    warmup,
    iterations,
    executor: async () => {
      let findQ = Product.find(filter);
      if (usesTextSearch) findQ = findQ.select(projectionExtras);
      if (canForceCollScan) findQ = findQ.hint({ $natural: 1 });
      findQ = findQ.sort(sortSpec).limit(limit);

      let countQ = Product.countDocuments(filter);
      if (canForceCollScan) countQ = countQ.hint({ $natural: 1 });

      const [docs, total] = await Promise.all([findQ.exec(), countQ.exec()]);
      docs.map((d) => d.toObject()); // Include full Mongoose hydration overhead
      return { docs, total };
    },
  });

  // Variant 2: Indexed only (IXSCAN/TEXT, full docs, non-lean, cache-bypassed)
  const indexed = await measureVariant({
    label: 'Indexed Only (Full Docs · Non-Lean)',
    cacheEnabled: false,
    warmup,
    iterations,
    executor: async () => {
      let findQ = Product.find(filter);
      if (usesTextSearch) findQ = findQ.select(projectionExtras);
      findQ = findQ.sort(sortSpec).limit(limit);

      const [docs, total] = await Promise.all([
        findQ.exec(),
        Product.countDocuments(filter).exec(),
      ]);
      docs.map((d) => d.toObject());
      return { docs, total };
    },
  });

  // Variant 3: Indexed + Projection + .lean() (cache-bypassed)
  const indexedLean = await measureVariant({
    label: 'Indexed + Projection + .lean()',
    cacheEnabled: false,
    warmup,
    iterations,
    executor: async () => {
      const findQ = Product.find(filter)
        .select({ ...PRODUCT_CARD_PROJECTION, ...projectionExtras })
        .sort(sortSpec)
        .limit(limit)
        .lean();

      const [docs, total] = await Promise.all([
        findQ.exec(),
        Product.countDocuments(filter).exec(),
      ]);
      return { docs, total };
    },
  });

  // Seed app cache entry once before measuring warm app-cache path
  const seedDocs = await Product.find(filter)
    .select({ ...PRODUCT_CARD_PROJECTION, ...projectionExtras })
    .sort(sortSpec)
    .limit(limit)
    .lean();
  const seedTotal = await Product.countDocuments(filter).exec();
  cacheService.set(benchCacheKey, { docs: seedDocs, total: seedTotal }, 60_000);

  // Variant 4: Indexed + Projection + .lean() + App Cache
  const optimizedCached = await measureVariant({
    label: 'Optimized + App Cache Enabled',
    cacheEnabled: true,
    warmup,
    iterations,
    executor: async () => {
      const hit = cacheService.get(benchCacheKey);
      if (hit) return hit;

      const [docs, total] = await Promise.all([
        Product.find(filter)
          .select({ ...PRODUCT_CARD_PROJECTION, ...projectionExtras })
          .sort(sortSpec)
          .limit(limit)
          .lean(),
        Product.countDocuments(filter).exec(),
      ]);
      const val = { docs, total };
      cacheService.set(benchCacheKey, val, 60_000);
      return val;
    },
  });

  const comparisons = {
    indexing: {
      title: 'Indexing Impact (cache-bypassed)',
      from: 'baseline',
      to: 'indexed',
      avgImprovementPct: calcImprovementPct(baseline.avgMs, indexed.avgMs),
      p50ImprovementPct: calcImprovementPct(baseline.p50Ms, indexed.p50Ms),
      p95ImprovementPct: calcImprovementPct(baseline.p95Ms, indexed.p95Ms),
      docsExaminedBefore: baselineExplain.docsExamined,
      docsExaminedAfter: indexedExplain.docsExamined,
      note: usesTextSearch
        ? 'MongoDB $text queries always require the text index, so both baseline and indexed use the text index plan.'
        : 'Baseline uses hint({ $natural: 1 }) to force COLLSCAN under identical filter semantics.',
    },
    projectionAndLean: {
      title: 'Projection + .lean() Impact (cache-bypassed)',
      from: 'indexed',
      to: 'indexedLean',
      avgImprovementPct: calcImprovementPct(indexed.avgMs, indexedLean.avgMs),
      p50ImprovementPct: calcImprovementPct(indexed.p50Ms, indexedLean.p50Ms),
      p95ImprovementPct: calcImprovementPct(indexed.p95Ms, indexedLean.p95Ms),
    },
    appCaching: {
      title: 'Application Caching Impact',
      from: 'indexedLean',
      to: 'optimizedCached',
      avgImprovementPct: calcImprovementPct(indexedLean.avgMs, optimizedCached.avgMs),
      p50ImprovementPct: calcImprovementPct(indexedLean.p50Ms, optimizedCached.p50Ms),
      p95ImprovementPct: calcImprovementPct(indexedLean.p95Ms, optimizedCached.p95Ms),
    },
    overallCombined: {
      title: 'Overall Combined Improvement',
      from: 'baseline',
      to: 'optimizedCached',
      avgImprovementPct: calcImprovementPct(baseline.avgMs, optimizedCached.avgMs),
      p50ImprovementPct: calcImprovementPct(baseline.p50Ms, optimizedCached.p50Ms),
      p95ImprovementPct: calcImprovementPct(baseline.p95Ms, optimizedCached.p95Ms),
    },
  };

  const parityOk =
    baseline.totalMatches === indexed.totalMatches &&
    indexed.totalMatches === indexedLean.totalMatches &&
    indexedLean.totalMatches === optimizedCached.totalMatches;

  const variants = { baseline, indexed, indexedLean, optimizedCached };

  // Persist real benchmark history
  const saved = await BenchmarkRun.create({
    query: q,
    searchType: effectiveType === 'substring' ? 'prefix' : effectiveType,
    filters: { category, brand, minPrice, maxPrice, limit },
    iterations,
    warmupRuns: warmup,
    catalogSize,
    variants,
    comparisons,
  });

  return {
    id: saved._id,
    createdAt: saved.createdAt,
    config: { q, searchType: effectiveType, category, brand, minPrice, maxPrice, iterations, warmup, limit },
    catalogSize,
    parityOk,
    explain: {
      baseline: baselineExplain,
      indexed: indexedExplain,
    },
    variants,
    comparisons,
    cacheStats: cacheService.getStats(),
  };
}
