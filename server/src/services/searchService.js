import {
  Product,
  PRODUCT_CARD_PROJECTION,
  PRODUCT_SUGGESTION_PROJECTION,
} from '../models/Product.js';
import { escapeRegex, tokenize } from '../utils/textUtils.js';
import { hrNowNs, hrElapsedMs } from '../utils/stats.js';
import { cacheService } from './cacheService.js';

/**
 * Resolves the effective search semantics:
 * - 'filter': no search query; structured filters + ESR compound indexes
 * - 'prefix': word-start / autocomplete matching via B-tree multikey searchPrefixes
 * - 'token': whole-word / stemmed keyword search via MongoDB $text index
 * - 'substring': unanchored regex matching anywhere in text (always COLLSCAN without n-gram/Atlas)
 */
export function resolveSearchType(rawQuery, requestedType = 'auto') {
  const q = String(rawQuery || '').trim();
  if (!q) return 'filter';
  if (requestedType !== 'auto') return requestedType;

  // Single short term benefits from prefix matching; multi-word terms use weighted $text search
  const words = tokenize(q);
  if (words.length <= 1) return 'prefix';
  return 'token';
}

/**
 * Builds the MongoDB filter object and sort spec for a given search semantics type.
 * Both baseline (forced COLLSCAN) and indexed modes can share this EXACT filter
 * to ensure equivalent result semantics during fair benchmarking.
 */
export function buildQuerySpec(params) {
  const {
    q = '',
    searchType = 'auto',
    category = '',
    brand = '',
    minPrice,
    maxPrice,
    minRating,
    inStock,
    sort = 'relevance',
  } = params;

  const effectiveType = resolveSearchType(q, searchType);
  const filter = { isActive: true };
  let usesTextSearch = false;

  if (effectiveType === 'token' && q.trim()) {
    filter.$text = { $search: q.trim() };
    usesTextSearch = true;
  } else if (effectiveType === 'prefix' && q.trim()) {
    const tokens = tokenize(q);
    if (tokens.length === 1) {
      filter.searchPrefixes = tokens[0];
    } else if (tokens.length > 1) {
      filter.searchPrefixes = { $all: tokens };
    } else {
      // Single-char fallback: left-anchored nameLower regex (still B-tree friendly)
      filter.nameLower = { $regex: `^${escapeRegex(q.trim().toLowerCase())}` };
    }
  } else if (effectiveType === 'substring' && q.trim()) {
    const safeRegex = { $regex: escapeRegex(q.trim()), $options: 'i' };
    filter.$or = [
      { name: safeRegex },
      { brand: safeRegex },
      { category: safeRegex },
      { description: safeRegex },
    ];
  }

  if (category) filter.category = category;
  if (brand) filter.brand = brand;

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = Number(minPrice);
    if (maxPrice !== undefined) filter.price.$lte = Number(maxPrice);
  }

  if (minRating !== undefined) {
    filter.rating = { $gte: Number(minRating) };
  }

  if (inStock === 'true') {
    filter.stock = { $gt: 0 };
  } else if (inStock === 'false') {
    filter.stock = 0;
  }

  // Build sort specification aligned with ESR compound indexes where possible
  let sortSpec = { soldCount: -1 };
  let projectionExtras = {};

  if (sort === 'relevance' && usesTextSearch) {
    sortSpec = { score: { $meta: 'textScore' }, soldCount: -1 };
    projectionExtras = { score: { $meta: 'textScore' } };
  } else if (sort === 'price_asc') {
    sortSpec = { price: 1 };
  } else if (sort === 'price_desc') {
    sortSpec = { price: -1 };
  } else if (sort === 'rating_desc') {
    sortSpec = { rating: -1, reviewCount: -1 };
  } else if (sort === 'newest') {
    sortSpec = { createdAt: -1 };
  } else {
    sortSpec = { soldCount: -1 };
  }

  return {
    effectiveType,
    filter,
    sortSpec,
    usesTextSearch,
    projectionExtras,
  };
}

/**
 * Generates a deterministic cache key for identical search requests.
 */
function makeSearchCacheKey(params, effectiveType) {
  return JSON.stringify({
    v: 1,
    q: (params.q || '').toLowerCase(),
    t: effectiveType,
    c: params.category || '',
    b: params.brand || '',
    minP: params.minPrice ?? null,
    maxP: params.maxPrice ?? null,
    minR: params.minRating ?? null,
    s: params.inStock || '',
    sort: params.sort || 'relevance',
    p: params.page || 1,
    l: params.limit || 12,
    f: params.facets || 'true',
  });
}

/**
 * Fetches faceted counts (categories & brands) for the current filter without
 * loading entire product documents into Node.js.
 */
async function fetchFacets(baseFilter) {
  // Remove category/brand constraints slightly? Keep scoped to current search text
  const facetBase = { isActive: true };
  if (baseFilter.$text) facetBase.$text = baseFilter.$text;
  if (baseFilter.searchPrefixes) facetBase.searchPrefixes = baseFilter.searchPrefixes;
  if (baseFilter.nameLower) facetBase.nameLower = baseFilter.nameLower;
  if (baseFilter.$or) facetBase.$or = baseFilter.$or;

  const [facetResult] = await Product.aggregate([
    { $match: facetBase },
    {
      $facet: {
        categories: [
          { $group: { _id: '$category', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 12 },
        ],
        brands: [
          { $group: { _id: '$brand', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 12 },
        ],
        priceRange: [
          {
            $group: {
              _id: null,
              min: { $min: '$price' },
              max: { $max: '$price' },
            },
          },
        ],
      },
    },
  ]);

  return {
    categories: (facetResult?.categories || []).map((c) => ({ name: c._id, count: c.count })),
    brands: (facetResult?.brands || []).map((b) => ({ name: b._id, count: b.count })),
    priceRange: facetResult?.priceRange?.[0]
      ? { min: facetResult.priceRange[0].min, max: facetResult.priceRange[0].max }
      : { min: 0, max: 0 },
  };
}

/**
 * Executes a product search using the requested optimization mode:
 * - baseline: forced COLLSCAN (when non-$text), full docs, non-lean, cache-bypassed
 * - indexed: index-backed plan, full docs, non-lean, cache-bypassed
 * - indexedLean: index-backed plan, card projection + .lean(), cache-bypassed
 * - optimized: index-backed plan, card projection + .lean(), in-memory app cache
 */
export async function searchProducts(params) {
  const startNs = hrNowNs();
  const mode = params.mode || 'optimized';
  const page = Number(params.page) || 1;
  const limit = Number(params.limit) || 12;
  const skip = (page - 1) * limit;
  const includeFacets = params.facets !== 'false';

  const { effectiveType, filter, sortSpec, usesTextSearch, projectionExtras } =
    buildQuerySpec(params);

  const useCache = mode === 'optimized';
  const useProjectionAndLean = mode === 'indexedLean' || mode === 'optimized';
  const forceCollScan = mode === 'baseline' && !usesTextSearch;

  const cacheKey = makeSearchCacheKey(params, effectiveType);
  if (useCache) {
    const cached = cacheService.get(cacheKey);
    if (cached) {
      return {
        ...cached,
        meta: {
          ...cached.meta,
          mode,
          cacheHit: true,
          queryTimeMs: Number(hrElapsedMs(startNs).toFixed(3)),
          dbQueries: 0,
        },
      };
    }
  }

  let findQuery = Product.find(filter);

  if (useProjectionAndLean) {
    findQuery = findQuery.select({ ...PRODUCT_CARD_PROJECTION, ...projectionExtras });
  } else if (usesTextSearch) {
    findQuery = findQuery.select(projectionExtras);
  }

  if (forceCollScan) {
    // Force full collection scan to isolate indexing impact under equivalent semantics
    findQuery = findQuery.hint({ $natural: 1 });
  }

  findQuery = findQuery.sort(sortSpec).skip(skip).limit(limit);

  if (useProjectionAndLean) {
    findQuery = findQuery.lean();
  }

  let countQuery = Product.countDocuments(filter);
  if (forceCollScan) {
    countQuery = countQuery.hint({ $natural: 1 });
  }

  const promises = [findQuery.exec(), countQuery.exec()];
  if (includeFacets) {
    promises.push(fetchFacets(filter));
  }

  const [rawProducts, total, facets] = await Promise.all(promises);
  const products = useProjectionAndLean ? rawProducts : rawProducts.map((doc) => doc.toObject());
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const payload = {
    products,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasPrev: page > 1,
      hasNext: page < totalPages,
    },
    ...(includeFacets ? { facets } : {}),
    meta: {
      query: params.q || '',
      searchType: effectiveType,
      mode,
      cacheHit: false,
      queryTimeMs: Number(hrElapsedMs(startNs).toFixed(3)),
      dbQueries: includeFacets ? 3 : 2,
      semanticsNote:
        effectiveType === 'token'
          ? 'Token-based ($text) matches whole/stemmed words, not partial substrings.'
          : effectiveType === 'prefix'
            ? 'Prefix index matches word starts (e.g., "cam" → "camera"), not mid-word substrings.'
            : effectiveType === 'substring'
              ? 'Unanchored substring regex scans all documents (COLLSCAN).'
              : 'Structured filter query using compound ESR indexes.',
    },
  };

  if (useCache) {
    cacheService.set(cacheKey, payload);
  }

  return payload;
}

/**
 * Fast prefix autocomplete endpoint returning:
 * - querySuggestions: concise text completion terms
 * - products: compact product preview cards
 */
export async function getSearchSuggestions(rawQuery, limit = 6) {
  const startNs = hrNowNs();
  const q = String(rawQuery || '').trim();
  if (!q) {
    return {
      querySuggestions: [],
      products: [],
      meta: { queryTimeMs: 0, cacheHit: false, searchType: 'prefix' },
    };
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 6, 1), 10);
  const cacheKey = `suggest:${q.toLowerCase()}:${safeLimit}`;
  const cached = cacheService.get(cacheKey);
  if (cached) {
    return {
      ...cached,
      meta: {
        ...cached.meta,
        cacheHit: true,
        queryTimeMs: Number(hrElapsedMs(startNs).toFixed(3)),
      },
    };
  }

  const tokens = tokenize(q);
  let filter = { isActive: true };
  if (tokens.length === 1) {
    filter.searchPrefixes = tokens[0];
  } else if (tokens.length > 1) {
    filter.searchPrefixes = { $all: tokens };
  } else {
    filter.nameLower = { $regex: `^${escapeRegex(q.toLowerCase())}` };
  }

  const products = await Product.find(filter)
    .select(PRODUCT_SUGGESTION_PROJECTION)
    .sort({ soldCount: -1 })
    .limit(safeLimit)
    .lean();

  // Derive distinct autocomplete phrase suggestions from top matching items
  const suggestionSet = new Set();
  for (const product of products) {
    const cleanName = product.name.toLowerCase();
    suggestionSet.add(`${product.category.toLowerCase()}`);
    if (product.brand) {
      suggestionSet.add(`${product.brand.toLowerCase()} ${q.toLowerCase()}`.trim());
    }
    const words = cleanName.split(/\s+/).slice(0, 3).join(' ');
    suggestionSet.add(words);
    if (suggestionSet.size >= 5) break;
  }

  const result = {
    querySuggestions: Array.from(suggestionSet).slice(0, 5),
    products,
    meta: {
      query: q,
      searchType: 'prefix',
      cacheHit: false,
      queryTimeMs: Number(hrElapsedMs(startNs).toFixed(3)),
    },
  };

  cacheService.set(cacheKey, result, 30_000);
  return result;
}
