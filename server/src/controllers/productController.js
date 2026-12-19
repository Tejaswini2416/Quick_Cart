import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import {
  searchQuerySchema,
  productCreateSchema,
  productUpdateSchema,
} from '../utils/validators.js';
import { searchProducts, getSearchSuggestions } from '../services/searchService.js';
import { cacheService } from '../services/cacheService.js';
import { buildSearchPrefixes, slugify } from '../utils/textUtils.js';

export async function listProducts(req, res) {
  const parsed = searchQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new ApiError(400, 'Invalid query parameters', parsed.error.flatten().fieldErrors);
  }

  const result = await searchProducts({ ...parsed.data, mode: 'optimized' });
  res.status(200).json({
    success: true,
    ...result,
  });
}

export async function searchProductsHandler(req, res) {
  const parsed = searchQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new ApiError(400, 'Invalid search parameters', parsed.error.flatten().fieldErrors);
  }

  const result = await searchProducts(parsed.data);
  res.set('X-Query-Time-Ms', String(result.meta.queryTimeMs));
  res.set('X-Cache', result.meta.cacheHit ? 'HIT' : 'MISS');

  res.status(200).json({
    success: true,
    ...result,
  });
}

export async function suggestionsHandler(req, res) {
  const q = String(req.query.q || '').trim().slice(0, 100);
  const limit = Number(req.query.limit) || 6;

  const result = await getSearchSuggestions(q, limit);
  res.set('X-Query-Time-Ms', String(result.meta.queryTimeMs));
  res.set('X-Cache', result.meta.cacheHit ? 'HIT' : 'MISS');

  res.status(200).json({
    success: true,
    ...result,
  });
}

export async function getCatalogMeta(_req, res) {
  const cacheKey = 'catalog:meta';
  const cached = cacheService.get(cacheKey);
  if (cached) {
    return res.status(200).json({ success: true, ...cached, cacheHit: true });
  }

  const [totalProducts, categories, brands, bestSellers] = await Promise.all([
    Product.countDocuments({ isActive: true }),
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$brand', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 24 },
    ]),
    Product.find({ isActive: true })
      .select('name slug category brand price rating reviewCount stock soldCount images')
      .sort({ soldCount: -1 })
      .limit(8)
      .lean(),
  ]);

  const data = {
    totalProducts,
    totalCategories: categories.length,
    totalBrands: brands.length,
    categories: categories.map((c) => ({ name: c._id, count: c.count })),
    brands: brands.map((b) => ({ name: b._id, count: b.count })),
    bestSellers,
  };

  cacheService.set(cacheKey, data, 120_000);
  res.status(200).json({ success: true, ...data, cacheHit: false });
}

export async function getProductById(req, res) {
  const { id } = req.params;
  let product = null;

  if (mongoose.Types.ObjectId.isValid(id)) {
    product = await Product.findById(id).lean();
  }
  if (!product) {
    product = await Product.findOne({ slug: id.toLowerCase() }).lean();
  }

  if (!product) {
    throw new ApiError(404, 'Product not found.');
  }

  res.status(200).json({
    success: true,
    product,
  });
}

const DEFAULT_CATEGORY_IMAGES = {
  'Cameras & Security': '/images/products/security-camera.jpg',
  Electronics: '/images/products/mechanical-keyboard.jpg',
  Kitchen: '/images/products/air-fryer.jpg',
  Lighting: '/images/products/desk-lamp.jpg',
  'Home & Decor': '/images/products/table-planter.jpg',
  Office: '/images/products/mesh-chair.jpg',
  Fitness: '/images/products/dumbbell-set.jpg',
  Beauty: '/images/products/serum.jpg',
};

export async function createProduct(req, res) {
  const parsed = productCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, 'Validation failed', parsed.error.flatten().fieldErrors);
  }

  const data = parsed.data;
  const skuUpper = data.sku.toUpperCase();

  const existingSku = await Product.findOne({ sku: skuUpper });
  if (existingSku) {
    throw new ApiError(409, `A product with SKU "${skuUpper}" already exists.`);
  }

  const defaultImage = DEFAULT_CATEGORY_IMAGES[data.category] || '';
  const product = await Product.create({
    ...data,
    sku: skuUpper,
    nameLower: data.name.toLowerCase(),
    slug: `${slugify(data.name)}-${skuUpper.toLowerCase()}`,
    searchPrefixes: buildSearchPrefixes(data),
    images: data.images?.length ? data.images : defaultImage ? [defaultImage] : [],
  });

  cacheService.invalidateAll();

  res.status(201).json({
    success: true,
    product,
  });
}

export async function updateProduct(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid product ID.');
  }

  const parsed = productUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, 'Validation failed', parsed.error.flatten().fieldErrors);
  }

  const product = await Product.findById(id);
  if (!product) {
    throw new ApiError(404, 'Product not found.');
  }

  Object.assign(product, parsed.data);
  if (parsed.data.sku) product.sku = parsed.data.sku.toUpperCase();
  await product.save();

  cacheService.invalidateAll();

  res.status(200).json({
    success: true,
    product,
  });
}

export async function deleteProduct(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid product ID.');
  }

  const deleted = await Product.findByIdAndDelete(id);
  if (!deleted) {
    throw new ApiError(404, 'Product not found.');
  }

  cacheService.invalidateAll();

  res.status(200).json({
    success: true,
    message: 'Product deleted successfully.',
  });
}
