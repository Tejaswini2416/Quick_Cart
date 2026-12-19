import { Product } from '../models/Product.js';
import { BenchmarkRun } from '../models/BenchmarkRun.js';
import { ApiError } from '../utils/ApiError.js';
import { benchmarkQuerySchema } from '../utils/validators.js';
import { runIsolatedBenchmark, explainQuery } from '../services/benchmarkService.js';
import { buildQuerySpec } from '../services/searchService.js';
import { cacheService } from '../services/cacheService.js';

export async function runBenchmarkHandler(req, res) {
  const parsed = benchmarkQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new ApiError(400, 'Invalid benchmark parameters', parsed.error.flatten().fieldErrors);
  }

  const result = await runIsolatedBenchmark(parsed.data);
  res.status(200).json({
    success: true,
    benchmark: result,
  });
}

export async function getQueryStatsHandler(req, res) {
  const q = String(req.query.q || 'camera').trim().slice(0, 100);
  const searchType = ['prefix', 'token', 'filter'].includes(req.query.searchType)
    ? req.query.searchType
    : 'prefix';

  const { effectiveType, filter, sortSpec, usesTextSearch, projectionExtras } = buildQuerySpec({
    q,
    searchType,
    category: String(req.query.category || '').trim(),
    sort: searchType === 'token' ? 'relevance' : 'bestseller',
  });

  const [catalogSize, indexes, baselineExplain, indexedExplain, history] = await Promise.all([
    Product.countDocuments(),
    Product.collection.indexes(),
    explainQuery({
      filter,
      sortSpec,
      forceCollScan: !usesTextSearch,
      limit: 12,
      useProjection: false,
      projectionExtras,
    }),
    explainQuery({
      filter,
      sortSpec,
      forceCollScan: false,
      limit: 12,
      useProjection: true,
      projectionExtras,
    }),
    BenchmarkRun.find().sort({ createdAt: -1 }).limit(10).lean(),
  ]);

  res.status(200).json({
    success: true,
    catalogSize,
    inspectedQuery: { q, searchType: effectiveType },
    indexes: indexes.map((idx) => ({
      name: idx.name,
      key: idx.key,
      weights: idx.weights || null,
      unique: Boolean(idx.unique),
    })),
    explain: {
      baseline: baselineExplain,
      indexed: indexedExplain,
    },
    cacheStats: cacheService.getStats(),
    recentRuns: history,
  });
}
