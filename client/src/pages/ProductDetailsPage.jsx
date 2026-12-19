import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShoppingCart, Check, Loader2, PackageCheck, AlertCircle } from 'lucide-react';
import { productsApi } from '../api/endpoints.js';
import { ProductImage } from '../components/product/ProductImage.jsx';
import { RatingStars } from '../components/product/RatingStars.jsx';
import { formatPrice } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

export function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [addState, setAddState] = useState('idle');

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await productsApi.getById(id, controller.signal);
        setProduct(data.product);
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        setError(err.response?.data?.message || 'Product not found.');
      } finally {
        setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [id]);

  async function handleAddToCart() {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setAddState('loading');
    try {
      await addToCart(product._id, quantity);
      setAddState('added');
      setTimeout(() => setAddState('idle'), 1800);
    } catch {
      setAddState('error');
      setTimeout(() => setAddState('idle'), 2000);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
          <div className="aspect-square animate-pulse rounded-3xl bg-zinc-100" />
          <div className="space-y-4">
            <div className="h-4 w-1/3 animate-pulse rounded bg-zinc-100" />
            <div className="h-8 w-4/5 animate-pulse rounded bg-zinc-100" />
            <div className="h-6 w-1/4 animate-pulse rounded bg-zinc-100" />
            <div className="h-24 w-full animate-pulse rounded bg-zinc-100" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
        <h1 className="mt-3 text-xl font-bold text-[#111111]">{error || 'Product not found'}</h1>
        <Link
          to="/products"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Catalog
        </Link>
      </div>
    );
  }

  const inStock = product.stock > 0;
  const specEntries = Object.entries(product.specs || {});

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link
        to="/products"
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-[#111111]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Catalog
      </Link>

      <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
        <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-[#f5f3ef]">
          <ProductImage
            src={product.images?.[0]}
            alt={product.name}
            category={product.category}
            className="aspect-square w-full"
          />
        </div>

        <div className="flex flex-col">
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            {product.brand} · {product.category}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#111111]">
            {product.name}
          </h1>

          <div className="mt-3 flex items-center gap-4">
            <RatingStars rating={product.rating} reviewCount={product.reviewCount} size="md" />
            <span className="text-xs text-zinc-400">SKU: {product.sku}</span>
          </div>

          <p className="mt-5 text-3xl font-extrabold text-[#111111]">
            {formatPrice(product.price)}
          </p>

          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium">
            <PackageCheck className={`h-4 w-4 ${inStock ? 'text-emerald-600' : 'text-rose-500'}`} />
            <span className={inStock ? 'text-emerald-700' : 'text-rose-600'}>
              {inStock ? `In stock (${product.stock} available)` : 'Currently out of stock'}
            </span>
          </p>

          <p className="mt-5 text-sm leading-relaxed text-zinc-600">{product.description}</p>

          {/* Add to Cart Controls */}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-xl border border-zinc-200 bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="cursor-pointer px-3.5 py-2.5 text-sm font-bold text-zinc-700 hover:bg-zinc-50"
              >
                −
              </button>
              <span className="w-10 text-center text-sm font-semibold">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(product.stock || 1, q + 1))}
                className="cursor-pointer px-3.5 py-2.5 text-sm font-bold text-zinc-700 hover:bg-zinc-50"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!inStock || addState === 'loading'}
              onClick={handleAddToCart}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
            >
              {addState === 'loading' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : addState === 'added' ? (
                <Check className="h-4 w-4" />
              ) : (
                <ShoppingCart className="h-4 w-4" />
              )}
              {addState === 'added' ? 'Added to Cart' : 'Add to Cart'}
            </button>
          </div>

          {product.tags?.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {product.tags.map((tag) => (
                <Link
                  key={tag}
                  to={`/search?q=${encodeURIComponent(tag)}`}
                  className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-200"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}

          {specEntries.length > 0 && (
            <div className="mt-8 rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
              <h2 className="text-xs font-bold tracking-wider text-zinc-500 uppercase">
                Specifications
              </h2>
              <dl className="mt-3 divide-y divide-zinc-200 text-sm">
                {specEntries.map(([key, value]) => (
                  <div key={key} className="flex justify-between gap-4 py-2">
                    <dt className="capitalize text-zinc-500">{key}</dt>
                    <dd className="text-right font-medium text-[#111111]">{String(value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
