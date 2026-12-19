import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { cartAddSchema, cartUpdateSchema } from '../utils/validators.js';

/**
 * Formats a user's cart with live product details and server-calculated totals
 * so clients cannot manipulate pricing.
 */
async function buildCartResponse(userId) {
  const cart = await Cart.findOne({ userId })
    .populate({
      path: 'items.productId',
      select: 'name slug brand category price stock images isActive',
    })
    .lean();

  if (!cart) {
    return {
      items: [],
      itemCount: 0,
      subtotal: 0,
      shipping: 0,
      total: 0,
    };
  }

  const items = cart.items
    .filter((entry) => entry.productId && entry.productId.isActive !== false)
    .map((entry) => {
      const product = entry.productId;
      const unitPrice = product.price;
      const lineTotal = unitPrice * entry.quantity;
      return {
        productId: product._id,
        name: product.name,
        slug: product.slug,
        brand: product.brand,
        category: product.category,
        image: product.images?.[0] || '',
        price: unitPrice,
        stock: product.stock,
        quantity: entry.quantity,
        lineTotal,
      };
    });

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
  const shipping = subtotal === 0 || subtotal >= 999 ? 0 : 99;
  const total = Number((subtotal + shipping).toFixed(2));

  return { items, itemCount, subtotal, shipping, total };
}

export async function getCart(req, res) {
  const cart = await buildCartResponse(req.user._id);
  res.status(200).json({ success: true, cart });
}

export async function addToCart(req, res) {
  const parsed = cartAddSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, 'Validation failed', parsed.error.flatten().fieldErrors);
  }

  const { productId, quantity } = parsed.data;
  const product = await Product.findById(productId).select('price stock isActive');
  if (!product || !product.isActive) {
    throw new ApiError(404, 'Product not found.');
  }
  if (product.stock < 1) {
    throw new ApiError(400, 'This product is currently out of stock.');
  }

  let cart = await Cart.findOne({ userId: req.user._id });
  if (!cart) {
    cart = new Cart({ userId: req.user._id, items: [] });
  }

  const existing = cart.items.find((item) => item.productId.toString() === productId);
  const nextQty = existing ? existing.quantity + quantity : quantity;

  if (nextQty > product.stock) {
    throw new ApiError(400, `Only ${product.stock} item(s) available in stock.`);
  }

  if (existing) {
    existing.quantity = Math.min(99, nextQty);
    existing.priceSnapshot = product.price;
  } else {
    cart.items.push({
      productId: product._id,
      quantity: Math.min(99, nextQty),
      priceSnapshot: product.price,
    });
  }

  await cart.save();
  const formatted = await buildCartResponse(req.user._id);
  res.status(200).json({ success: true, cart: formatted });
}

export async function updateCartItem(req, res) {
  const { productId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new ApiError(400, 'Invalid product ID.');
  }

  const parsed = cartUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, 'Validation failed', parsed.error.flatten().fieldErrors);
  }

  const cart = await Cart.findOne({ userId: req.user._id });
  if (!cart) {
    throw new ApiError(404, 'Cart not found.');
  }

  const idx = cart.items.findIndex((item) => item.productId.toString() === productId);
  if (idx === -1) {
    throw new ApiError(404, 'Item not found in cart.');
  }

  const { quantity } = parsed.data;
  if (quantity === 0) {
    cart.items.splice(idx, 1);
  } else {
    const product = await Product.findById(productId).select('stock price isActive');
    if (!product || !product.isActive) {
      throw new ApiError(404, 'Product is no longer available.');
    }
    if (quantity > product.stock) {
      throw new ApiError(400, `Only ${product.stock} item(s) available in stock.`);
    }
    cart.items[idx].quantity = quantity;
    cart.items[idx].priceSnapshot = product.price;
  }

  await cart.save();
  const formatted = await buildCartResponse(req.user._id);
  res.status(200).json({ success: true, cart: formatted });
}

export async function removeCartItem(req, res) {
  const { productId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new ApiError(400, 'Invalid product ID.');
  }

  const cart = await Cart.findOne({ userId: req.user._id });
  if (!cart) {
    return res.status(200).json({
      success: true,
      cart: await buildCartResponse(req.user._id),
    });
  }

  cart.items = cart.items.filter((item) => item.productId.toString() !== productId);
  await cart.save();

  const formatted = await buildCartResponse(req.user._id);
  res.status(200).json({ success: true, cart: formatted });
}
