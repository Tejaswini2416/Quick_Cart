import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Loader2, ShoppingCart, X, ArrowUpRight } from 'lucide-react';
import { productsApi } from '../../api/endpoints.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { ProductImage } from '../product/ProductImage.jsx';
import { formatPrice, formatMs } from '../../utils/format.js';

/**
 * Highlights matching prefix characters in bold (matching Ref 2 autocomplete UX).
 */
function HighlightMatch({ text, query }) {
  const q = query.trim().toLowerCase();
  if (!q) return <span>{text}</span>;

  const idx = text.toLowerCase().indexOf(q);
  if (idx === -1) return <span>{text}</span>;

  return (
    <span>
      {text.slice(0, idx)}
      <strong className="font-bold text-[#111111]">{text.slice(idx, idx + q.length)}</strong>
      {text.slice(idx + q.length)}
    </span>
  );
}

/**
 * Global search bar featuring:
 * - 300ms debounce
 * - AbortController cancellation of stale requests
 * - Duplicate request prevention
 * - Split 2-column live autocomplete dropdown (Ref 2 design)
 */
export function SearchBar({ initialQuery = '', size = 'md', placeholder = 'Search products, brands, or categories…' }) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();

  const [value, setValue] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState({ querySuggestions: [], products: [], meta: null });
  const [addingId, setAddingId] = useState(null);

  const debouncedValue = useDebounce(value, 300);
  const containerRef = useRef(null);
  const abortRef = useRef(null);
  const lastFetchedRef = useRef('');

  useEffect(() => {
    setValue(initialQuery);
  }, [initialQuery]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Fetch debounced autocomplete suggestions with AbortController
  useEffect(() => {
    const trimmed = debouncedValue.trim();

    if (trimmed.length < 2) {
      if (abortRef.current) abortRef.current.abort();
      setSuggestions({ querySuggestions: [], products: [], meta: null });
      setLoading(false);
      lastFetchedRef.current = '';
      return;
    }

    if (lastFetchedRef.current === trimmed.toLowerCase()) {
      return;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    async function fetchSuggestions() {
      setLoading(true);
      try {
        const data = await productsApi.suggestions(trimmed, 5, controller.signal);
        lastFetchedRef.current = trimmed.toLowerCase();
        setSuggestions({
          querySuggestions: data.querySuggestions || [],
          products: data.products || [],
          meta: data.meta || null,
        });
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        setSuggestions({ querySuggestions: [], products: [], meta: null });
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchSuggestions();
    return () => controller.abort();
  }, [debouncedValue]);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = value.trim();
    setOpen(false);
    if (trimmed) {
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/products');
    }
  }

  function handleSuggestionClick(term) {
    setValue(term);
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(term)}`);
  }

  async function handleQuickAdd(e, productId) {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      setOpen(false);
      navigate('/login');
      return;
    }
    setAddingId(productId);
    try {
      await addToCart(productId, 1);
    } finally {
      setTimeout(() => setAddingId(null), 500);
    }
  }

  const inputPad = size === 'lg' ? 'py-3.5 pl-5 pr-20 text-base' : 'py-2.5 pl-4 pr-16 text-sm';
  const showDropdown =
    open &&
    value.trim().length >= 2 &&
    (loading || suggestions.querySuggestions.length > 0 || suggestions.products.length > 0);

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} className="relative">
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setValue(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder={placeholder}
          aria-label="Search products"
          className={`w-full rounded-xl border border-zinc-200 bg-zinc-50 text-[#111111] placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:outline-none ${inputPad}`}
        />

        <div className="absolute inset-y-0 right-2 flex items-center gap-1">
          {value && (
            <button
              type="button"
              onClick={() => {
                setValue('');
                lastFetchedRef.current = '';
                setSuggestions({ querySuggestions: [], products: [], meta: null });
              }}
              aria-label="Clear search"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="submit"
            aria-label="Submit search"
            className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-indigo-600 p-2 text-white transition hover:bg-indigo-700"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          </button>
        </div>
      </form>

      {/* Split 2-column live autocomplete dropdown (Ref 2) */}
      {showDropdown && (
        <div className="absolute right-0 left-0 z-50 mt-2 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left column: text query completions */}
            <div className="border-b border-zinc-100 p-3 md:col-span-5 md:border-r md:border-b-0">
              <div className="mb-2 flex items-center justify-between px-2">
                <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                  Suggestions
                </span>
                {suggestions.meta && (
                  <span className="text-[11px] text-zinc-400">
                    {formatMs(suggestions.meta.queryTimeMs)}
                    {suggestions.meta.cacheHit ? ' · cache' : ''}
                  </span>
                )}
              </div>

              {loading && !suggestions.querySuggestions.length ? (
                <div className="space-y-2 p-2">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-5 animate-pulse rounded bg-zinc-100" />
                  ))}
                </div>
              ) : (
                <ul className="space-y-0.5">
                  {suggestions.querySuggestions.map((term) => (
                    <li key={term}>
                      <button
                        type="button"
                        onClick={() => handleSuggestionClick(term)}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm text-zinc-600 transition hover:bg-zinc-100 hover:text-[#111111]"
                      >
                        <HighlightMatch text={term} query={value} />
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-300" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Right column: instant product preview cards */}
            <div className="p-3 md:col-span-7">
              <p className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                Top Matches
              </p>

              {loading && !suggestions.products.length ? (
                <div className="space-y-2 p-2">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="flex items-center gap-3">
                      <div className="h-12 w-12 animate-pulse rounded-lg bg-zinc-100" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3.5 w-3/4 animate-pulse rounded bg-zinc-100" />
                        <div className="h-3 w-1/3 animate-pulse rounded bg-zinc-100" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : suggestions.products.length === 0 ? (
                <p className="px-2 py-6 text-center text-sm text-zinc-500">
                  No prefix matches found. Press Enter to try full search.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {suggestions.products.map((product) => (
                    <div
                      key={product._id}
                      className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-zinc-50"
                    >
                      <Link
                        to={`/products/${product._id}`}
                        onClick={() => setOpen(false)}
                        className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-100"
                      >
                        <ProductImage
                          src={product.images?.[0]}
                          alt={product.name}
                          category={product.category}
                          className="h-full w-full"
                        />
                      </Link>
                      <Link
                        to={`/products/${product._id}`}
                        onClick={() => setOpen(false)}
                        className="min-w-0 flex-1"
                      >
                        <p className="truncate text-xs font-semibold text-[#111111]">
                          {product.brand}
                        </p>
                        <p className="truncate text-xs text-zinc-600">{product.name}</p>
                        <p className="mt-0.5 text-xs font-bold text-[#111111]">
                          {formatPrice(product.price)}
                        </p>
                      </Link>
                      <button
                        type="button"
                        disabled={product.stock < 1 || addingId === product._id}
                        onClick={(e) => handleQuickAdd(e, product._id)}
                        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:bg-zinc-200 disabled:text-zinc-500"
                        title="Add to cart"
                      >
                        {addingId === product._id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ShoppingCart className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handleSubmit}
                className="mt-2 w-full cursor-pointer rounded-lg border border-zinc-200 py-2 text-center text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
              >
                View all results for &ldquo;{value.trim()}&rdquo;
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
