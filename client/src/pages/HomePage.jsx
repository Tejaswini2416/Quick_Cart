import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Zap, Activity, ShieldCheck } from 'lucide-react';
import { productsApi } from '../api/endpoints.js';
import { SearchBar } from '../components/search/SearchBar.jsx';
import { ProductCard } from '../components/product/ProductCard.jsx';
import { ProductGridSkeleton } from '../components/common/LoadingSkeleton.jsx';

export function HomePage() {
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const data = await productsApi.meta(controller.signal);
        setMeta(data);
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        setError('Could not load catalog overview. Make sure the backend and MongoDB are running.');
      } finally {
        setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, []);

  const quickTerms = ['camera', 'mechanical keyboard', 'air fryer', 'table planter', 'desk lamp'];

  return (
    <div>
      {/* Editorial Warm Hero (inspired by Ref 1) */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="relative overflow-visible rounded-3xl bg-[#f5efe6] p-8 sm:p-12 lg:p-14">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-indigo-600 shadow-xs">
                <Zap className="h-3.5 w-3.5" />
                Index-Backed Search Engine
              </p>

              <h1 className="text-4xl font-extrabold tracking-tight text-[#111111] sm:text-5xl">
                Shop smarter, search faster.
              </h1>
              <p className="mt-3 max-w-xl text-base text-zinc-600">
                Discover products across a seeded MongoDB catalog with debounced prefix autocomplete,
                weighted text search, ESR compound filtering, and live query-plan benchmarking.
              </p>

              {/* Live DB Stats */}
              <div className="mt-7 flex flex-wrap items-center gap-8">
                <div>
                  <p className="text-2xl font-extrabold text-[#111111]">
                    {meta ? `${meta.totalProducts.toLocaleString()}+` : '—'}
                  </p>
                  <p className="text-xs font-medium text-zinc-500">Products</p>
                </div>
                <div className="h-9 w-px bg-zinc-300" />
                <div>
                  <p className="text-2xl font-extrabold text-[#111111]">
                    {meta ? meta.totalCategories : '—'}
                  </p>
                  <p className="text-xs font-medium text-zinc-500">Categories</p>
                </div>
                <div className="h-9 w-px bg-zinc-300" />
                <div>
                  <p className="text-2xl font-extrabold text-[#111111]">
                    {meta ? `${meta.totalBrands}+` : '—'}
                  </p>
                  <p className="text-xs font-medium text-zinc-500">Brands</p>
                </div>
              </div>

              {/* Hero Search Input */}
              <div className="mt-8 max-w-xl">
                <SearchBar
                  size="lg"
                  placeholder='Try "camera", "keyboard", "air fryer", or "planter"...'
                />
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-zinc-500">Popular:</span>
                  {quickTerms.map((term) => (
                    <Link
                      key={term}
                      to={`/search?q=${encodeURIComponent(term)}`}
                      className="rounded-full bg-white/80 px-3 py-1 font-medium text-zinc-700 transition hover:bg-white hover:text-indigo-600"
                    >
                      {term}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Right editorial card */}
            <div className="hidden lg:col-span-5 lg:flex lg:justify-end">
              <div className="relative w-full max-w-sm rounded-3xl bg-[#111111] p-7 text-white shadow-xl">
                <p className="text-xs font-semibold tracking-wider text-indigo-400 uppercase">
                  Search Architecture
                </p>
                <h2 className="mt-2 text-xl font-bold leading-snug">
                  Measure every optimization honestly.
                </h2>
                <ul className="mt-5 space-y-3 text-sm text-zinc-300">
                  <li className="flex items-start gap-2.5">
                    <Zap className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>300ms debounce &amp; AbortController cancellation</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Activity className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                    <span>Isolated benchmarks: Indexing, .lean() + Projection, App Cache</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>Real MongoDB explain(&ldquo;executionStats&rdquo;) inspection</span>
                  </li>
                </ul>
                <Link
                  to="/performance"
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
                >
                  Open Performance Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="mx-auto mt-6 max-w-7xl px-4 sm:px-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {error}
          </div>
        </div>
      )}

      {/* Best Selling Products (Ref 1 layout) */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-start lg:col-span-3">
            <h2 className="text-3xl font-extrabold tracking-tight text-[#111111]">
              Best Selling Products
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-500">
              Top-performing items ranked directly by our indexed <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs">soldCount</code> catalog query.
            </p>
            <Link
              to="/products?sort=bestseller"
              className="mt-5 inline-flex w-fit items-center gap-2 rounded-xl bg-[#f3ede4] px-5 py-2.5 text-sm font-semibold text-[#111111] transition hover:bg-[#e8dfd2]"
            >
              See more
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="lg:col-span-9">
            {loading ? (
              <ProductGridSkeleton count={3} />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {(meta?.bestSellers || []).slice(0, 6).map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Categories Strip */}
      {meta?.categories?.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#111111]">
                Browse by Category
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                Powered by compound ESR indexes for instant category filtering.
              </p>
            </div>
            <Link to="/products" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">
              View all →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {meta.categories.map((cat) => (
              <Link
                key={cat.name}
                to={`/products?category=${encodeURIComponent(cat.name)}`}
                className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-indigo-300 hover:shadow-sm"
              >
                <span className="text-sm font-bold text-[#111111]">{cat.name}</span>
                <span className="mt-1 text-xs text-zinc-400">
                  {cat.count.toLocaleString()} items
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
