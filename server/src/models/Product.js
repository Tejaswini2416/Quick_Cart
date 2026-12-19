import mongoose from 'mongoose';
import { buildSearchPrefixes, slugify } from '../utils/textUtils.js';

/**
 * Reusable field projections for listing and autocomplete queries.
 * Selecting only needed fields reduces network payload and WiredTiger/CPU work.
 */
export const PRODUCT_CARD_PROJECTION = {
  name: 1,
  slug: 1,
  sku: 1,
  category: 1,
  brand: 1,
  price: 1,
  rating: 1,
  reviewCount: 1,
  stock: 1,
  soldCount: 1,
  images: 1,
  isActive: 1,
  createdAt: 1,
};

export const PRODUCT_SUGGESTION_PROJECTION = {
  name: 1,
  slug: 1,
  brand: 1,
  category: 1,
  price: 1,
  rating: 1,
  stock: 1,
  images: 1,
};

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: 160,
    },
    nameLower: {
      type: String,
      trim: true,
      lowercase: true,
    },
    slug: {
      type: String,
      unique: true,
      trim: true,
      lowercase: true,
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true,
      maxlength: 2500,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    brand: {
      type: String,
      required: [true, 'Brand is required'],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    soldCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    tags: {
      type: [String],
      default: [],
    },
    // Precomputed edge prefixes for fast B-tree multikey prefix autocomplete (IXSCAN)
    searchPrefixes: {
      type: [String],
      default: [],
    },
    images: {
      type: [String],
      default: [],
    },
    specs: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Keep derived search fields synchronized for single-document create/update operations
productSchema.pre('save', async function syncSearchFields() {
  if (this.isModified('name') || !this.nameLower) {
    this.nameLower = this.name.toLowerCase();
  }
  if (!this.slug) {
    this.slug = `${slugify(this.name)}-${this.sku.toLowerCase()}`;
  }
  if (
    this.isModified('name') ||
    this.isModified('brand') ||
    this.isModified('category') ||
    this.isModified('tags') ||
    !this.searchPrefixes?.length
  ) {
    this.searchPrefixes = buildSearchPrefixes({
      name: this.name,
      brand: this.brand,
      category: this.category,
      tags: this.tags,
    });
  }
});

// 1. Weighted Text Index for token-based keyword search ($text)
productSchema.index(
  { name: 'text', brand: 'text', category: 'text', tags: 'text', description: 'text' },
  {
    name: 'product_text_idx',
    weights: { name: 10, brand: 5, category: 4, tags: 3, description: 1 },
  }
);

// 2. Multikey B-tree index for prefix autocomplete (word-start matching, NOT mid-word substring)
productSchema.index({ searchPrefixes: 1, soldCount: -1 }, { name: 'product_prefix_sold_idx' });

// 3. B-tree index for left-anchored product name prefix queries (^term)
productSchema.index({ nameLower: 1 }, { name: 'product_name_lower_idx' });

// 4. Compound ESR indexes (Equality -> Sort -> Range) for frequent filter & sort combinations
productSchema.index({ isActive: 1, category: 1, price: 1 }, { name: 'product_cat_price_idx' });
productSchema.index(
  { isActive: 1, category: 1, rating: -1, price: 1 },
  { name: 'product_cat_rating_price_idx' }
);
productSchema.index({ isActive: 1, brand: 1, price: 1 }, { name: 'product_brand_price_idx' });
productSchema.index({ isActive: 1, createdAt: -1 }, { name: 'product_newest_idx' });
productSchema.index({ isActive: 1, soldCount: -1 }, { name: 'product_bestseller_idx' });

export const Product = mongoose.models.Product || mongoose.model('Product', productSchema);
