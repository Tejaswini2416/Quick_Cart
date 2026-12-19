import { useEffect, useState, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGrid, List, SlidersHorizontal, Info } from 'lucide-react';
import { productsApi } from '../api/endpoints.js';
import { ProductCard } from '../components/product/ProductCard.jsx';
import { FilterSidebar } from '../components/search/FilterSidebar.jsx';
import { Pagination } from '../components/common/Pagination.jsx';
import { ProductGridSkeleton } from '../components/common/LoadingSkeleton.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { formatMs } from '../utils/format.js';

export function CatalogPage({ isSearchView = false }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [layout, setLayout] = useState(isSearchView ? 'list' : 'grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [state, setState] = useState({
    loading: true,
    error: '',
    products: [],
    pagination: null,
    facets: null,
    meta: null,
  });

  const abortRef = useRef(null);

  const filters = {
    q: searchParams.get('q') || '',
    searchType: searchParams.get('searchType') || 'auto',
    category: searchParams.get('category') || '',
    brand: searchParams.get('brand') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    minRating: searchParams.get('minRating') || '',
    inStock: searchParams.get('inStock') || '',
    sort: searchParams.get('sort') || (searchParams.get('q') ? 'relevance' : 'bestseller'),
    page: Number(searchParams.get('page')) || 1,
    limit: Number(searchParams.get('limit')) || 12,
  };

  const updateParams = useCallback(
    (updates) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(updates).forEach(([key, val]) => {
        if (val === '' || val === null || val === undefined) {
          next.delete(key);
        } else {
          next.set(key, String(val));
        }
      });
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  const resetFilters = () => {
    const next = new URLSearchParams();
    if (filters.q) next.set('q', filters.q);
    setSearchParams(next);
  };

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    async function fetchResults() {
      setState((prev) => ({ ...prev, loading: true, error: '' }));
      try {
        const params = {
          q: filters.q,
          searchType: filters.searchType,
          category: filters.category || undefined,
          brand: filters.brand || undefined,
          minPrice: filters.minPrice || undefined,
          maxPrice: filters.maxPrice || undefined,
          minRating: filters.minRating || undefined,
          inStock: filters.inStock || undefined,
          sort: filters.sort,
          page: filters.page,
          limit: filters.limit,
        };
        const data = await productsApi.search(params, controller.signal);
        setState({
          loading: false,
          error: '',
          products: data.products || [],
          pagination: data.pagination || null,
          facets: data.facets || null,
          meta: data.meta || null,
        });
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err.response?.data?.message || 'Failed to load products.',
        }));
      }
    }

    fetchResults();
    return () => controller.abort();
  }, [
    filters.q,
    filters.searchType,
    filters.category,
    filters.brand,
    filters.minPrice,
    filters.maxPrice,
    filters.minRating,
    filters.inStock,
    filters.sort,
    filters.page,
    filters.limit,
  ]);

  const totalCount = state.pagination?.total ?? 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Header (matching Ref 2 search results title) */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {filters.q ? (
              <>
                {filters.q} <span className="font-normal text-zinc-500">({totalCount.toLocaleString()})</span>{' '}
                — Search results
              </>
            ) : filters.category ? (
              <>
                {filters.category}{' '}
                <span className="font-normal text-zinc-500">({totalCount.toLocaleString()})</span>
              </>
            ) : (
              <>
                All Products{' '}
                <span className="font-normal text-zinc-500">({totalCount.toLocaleString()})</span>
              </>
            )}
          </h1>

          {state.meta && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-semibold text-zinc-700">
                {formatMs(state.meta.queryTimeMs)}
              </span>
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                {state.meta.searchType}
              </span>
              <span
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  state.meta.cacheHit
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-zinc-100 text-zinc-600'
                }`}
              >
                {state.meta.cacheHit ? 'Cache HIT' : 'Cache MISS (DB)'}
              </span>
              <span className="inline-flex items-center gap-1 text-zinc-500">
                <Info className="h-3.5 w-3.5" />
                {state.meta.semanticsNote}
              </span>
            </div>
          )}
        </div>

        {/* Mobile filter toggle */}
        <button
          type="button"
          onClick={() => setMobileFiltersOpen((v) => !v)}
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 lg:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filters
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Facet Sidebar */}
        <div className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:col-span-3 lg:block`}>
          <FilterSidebar
            filters={filters}
            facets={state.facets}
            onChange={updateParams}
            onReset={resetFilters}
            showSearchType={Boolean(filters.q) || isSearchView}
          />
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-9">
          {/* Controls Bar */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-zinc-600">
              <span>Results shown</span>
              <select
                value={filters.limit}
                onChange={(e) => updateParams({ limit: e.target.value, page: 1 })}
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 focus:border-indigo-500 focus:outline-none"
              >
                {[12, 24, 36, 48].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-zinc-600">
                <span>Sort by</span>
                <select
                  value={filters.sort}
                  onChange={(e) => updateParams({ sort: e.target.value, page: 1 })}
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="relevance">Relevance</option>
                  <option value="bestseller">Best selling</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="rating_desc">Highest rated</option>
                  <option value="newest">Newest</option>
                </select>
              </div>

              <div className="hidden items-center rounded-lg border border-zinc-200 p-0.5 sm:flex">
                <button
                  type="button"
                  onClick={() => setLayout('grid')}
                  className={`cursor-pointer rounded-md p-1.5 ${
                    layout === 'grid' ? 'bg-indigo-600 text-white' : 'text-zinc-500 hover:bg-zinc-100'
                  }`}
                  aria-label="Grid view"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayout('list')}
                  className={`cursor-pointer rounded-md p-1.5 ${
                    layout === 'list' ? 'bg-indigo-600 text-white' : 'text-zinc-500 hover:bg-zinc-100'
                  }`}
                  aria-label="List view"
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {state.error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {state.error}
            </div>
          )}

          {state.loading ? (
            <ProductGridSkeleton count={8} />
          ) : state.products.length === 0 ? (
            <EmptyState
              title="No matching products found"
              description={
                filters.q
                  ? `We couldn't find products matching "${filters.q}" under ${filters.searchType} search. Try switching to Substring mode or clearing filters.`
                  : 'Try relaxing your price, brand, or rating filters.'
              }
            />
          ) : layout === 'list' ? (
            <div className="space-y-3">
              {state.products.map((product) => (
                <ProductCard key={product._id} product={product} layout="list" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {state.products.map((product) => (
                <ProductCard key={product._id} product={product} layout="grid" />
              ))}
            </div>
          )}

          <Pagination
            pagination={state.pagination}
            onPageChange={(nextPage) => {
              updateParams({ page: nextPage });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      </div>
    </div>
  );
}
