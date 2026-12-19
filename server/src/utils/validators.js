import { z } from 'zod';
import mongoose from 'mongoose';

export const objectIdSchema = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid MongoDB ObjectId');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please provide a valid email'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password is too long'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email'),
  password: z.string().min(1, 'Password is required'),
});

export const productCreateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  sku: z.string().trim().min(2).max(40),
  description: z.string().trim().min(10).max(2500),
  category: z.string().trim().min(2).max(80),
  brand: z.string().trim().min(1).max(80),
  price: z.coerce.number().min(0).max(10_000_000),
  stock: z.coerce.number().int().min(0).max(1_000_000),
  rating: z.coerce.number().min(0).max(5).optional(),
  reviewCount: z.coerce.number().int().min(0).optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
  images: z.array(z.string().trim().url()).optional(),
  specs: z.record(z.any()).optional(),
  isActive: z.boolean().optional(),
});

export const productUpdateSchema = productCreateSchema.partial();

export const searchQuerySchema = z
  .object({
    q: z.string().trim().max(120).optional().default(''),
    searchType: z
      .enum(['auto', 'token', 'prefix', 'substring', 'filter'])
      .optional()
      .default('auto'),
    mode: z
      .enum(['baseline', 'indexed', 'indexedLean', 'optimized'])
      .optional()
      .default('optimized'),
    category: z.string().trim().max(80).optional().default(''),
    brand: z.string().trim().max(80).optional().default(''),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    inStock: z.enum(['true', 'false']).optional(),
    sort: z
      .enum(['relevance', 'price_asc', 'price_desc', 'rating_desc', 'newest', 'bestseller'])
      .optional()
      .default('relevance'),
    page: z.coerce.number().int().min(1).max(500).optional().default(1),
    limit: z.coerce.number().int().min(1).max(48).optional().default(12),
    facets: z.enum(['true', 'false']).optional().default('true'),
  })
  .refine(
    (data) => data.minPrice === undefined || data.maxPrice === undefined || data.minPrice <= data.maxPrice,
    { message: 'minPrice cannot be greater than maxPrice', path: ['minPrice'] }
  );

export const cartAddSchema = z.object({
  productId: objectIdSchema,
  quantity: z.coerce.number().int().min(1).max(99).optional().default(1),
});

export const cartUpdateSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(99),
});

export const benchmarkQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default('camera'),
  searchType: z.enum(['prefix', 'token', 'filter']).optional().default('prefix'),
  category: z.string().trim().max(80).optional().default(''),
  brand: z.string().trim().max(80).optional().default(''),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  iterations: z.coerce.number().int().min(5).max(50).optional().default(15),
  warmup: z.coerce.number().int().min(1).max(10).optional().default(3),
  limit: z.coerce.number().int().min(1).max(48).optional().default(12),
});
