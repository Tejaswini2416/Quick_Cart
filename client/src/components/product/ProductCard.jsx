import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, Check, Loader2 } from 'lucide-react';
import { ProductImage } from './ProductImage.jsx';
import { RatingStars } from './RatingStars.jsx';
import { formatPrice } from '../../utils/format.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';

export function ProductCard({ product, layout = 'grid' }) {
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [status, setStatus] = useState('idle');

  const inStock = product.stock > 0;

  async function handleAdd(e) {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    setStatus('loading');
    try {
      await addToCart(product._id, 1);
      setStatus('added');
      setTimeout(() => setStatus('idle'), 1500);
    } catch {
      setStatus('error');
      setTimeout(() => setStatus('idle'), 1800);
    }
  }

  if (layout === 'list') {
    return (
      <div className="group flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300 hover:shadow-sm sm:flex-row sm:items-center">
        <Link
          to={`/products/${product._id}`}
          className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-zinc-100"
        >
          <ProductImage
            src={product.images?.[0]}
            alt={product.name}
            category={product.category}
            className="h-full w-full transition duration-300 group-hover:scale-105"
          />
        </Link>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
            {product.brand} · {product.category}
          </p>
          <Link
            to={`/products/${product._id}`}
            className="mt-1 block truncate text-base font-semibold text-[#111111] hover:text-indigo-600"
          >
            {product.name}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <RatingStars rating={product.rating} reviewCount={product.reviewCount} />
            <span
              className={`text-xs font-medium ${inStock ? 'text-emerald-600' : 'text-rose-600'}`}
            >
              {inStock ? `In stock (${product.stock})` : 'Out of stock'}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
          <span className="text-lg font-bold text-[#111111]">{formatPrice(product.price)}</span>
          <button
            type="button"
            disabled={!inStock || status === 'loading'}
            onClick={handleAdd}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
          >
            {status === 'loading' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : status === 'added' ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <ShoppingCart className="h-3.5 w-3.5" />
            )}
            {status === 'added' ? 'Added' : 'Add to Cart'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-white transition hover:border-zinc-300 hover:shadow-md">
      <Link to={`/products/${product._id}`} className="relative aspect-square overflow-hidden bg-[#f5f3ef]">
        <ProductImage
          src={product.images?.[0]}
          alt={product.name}
          category={product.category}
          className="h-full w-full transition duration-300 group-hover:scale-105"
        />
        {!inStock && (
          <span className="absolute top-3 left-3 rounded-full bg-zinc-900/85 px-2.5 py-0.5 text-[11px] font-medium text-white">
            Out of stock
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
          {product.category}
        </p>
        <Link
          to={`/products/${product._id}`}
          className="mt-1 line-clamp-2 text-sm font-medium text-[#111111] transition hover:text-indigo-600"
        >
          {product.name}
        </Link>
        <div className="mt-2">
          <RatingStars rating={product.rating} reviewCount={product.reviewCount} />
        </div>

        <div className="mt-auto flex items-center justify-between pt-4">
          <span className="text-base font-bold text-[#111111]">{formatPrice(product.price)}</span>
          <button
            type="button"
            disabled={!inStock || status === 'loading'}
            onClick={handleAdd}
            title={inStock ? 'Add to Cart' : 'Out of stock'}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
          >
            {status === 'loading' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : status === 'added' ? (
              <Check className="h-4 w-4" />
            ) : (
              <ShoppingCart className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
