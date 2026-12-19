import { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';

function FilterSection({ title, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-zinc-200 py-4 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full cursor-pointer items-center justify-between text-sm font-semibold text-[#111111]"
      >
        <span>{title}</span>
        {open ? <ChevronUp className="h-4 w-4 text-zinc-500" /> : <ChevronDown className="h-4 w-4 text-zinc-500" />}
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

export function FilterSidebar({ filters, facets, onChange, onReset, showSearchType = false }) {
  const categories = facets?.categories || [];
  const brands = facets?.brands || [];

  return (
    <aside className="rounded-2xl border border-zinc-200 bg-white p-4">
      <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
        <h2 className="text-sm font-bold text-[#111111]">Filters</h2>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {showSearchType && (
        <FilterSection title="Search Semantics">
          <div className="space-y-1.5 text-xs">
            {[
              { value: 'auto', label: 'Auto (Prefix / Token)' },
              { value: 'prefix', label: 'Prefix Index (IXSCAN)' },
              { value: 'token', label: 'Token ($text Index)' },
              { value: 'substring', label: 'Substring Regex (COLLSCAN)' },
            ].map((opt) => (
              <label key={opt.value} className="flex cursor-pointer items-center gap-2 text-zinc-700">
                <input
                  type="radio"
                  name="searchType"
                  checked={filters.searchType === opt.value}
                  onChange={() => onChange({ searchType: opt.value, page: 1 })}
                  className="accent-indigo-600"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </FilterSection>
      )}

      <FilterSection title="Price Range (₹)">
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min"
            value={filters.minPrice}
            onChange={(e) => onChange({ minPrice: e.target.value, page: 1 })}
            className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
          />
          <input
            type="number"
            min="0"
            placeholder="Max"
            value={filters.maxPrice}
            onChange={(e) => onChange({ maxPrice: e.target.value, page: 1 })}
            className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </FilterSection>

      <FilterSection title="Category">
        <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1 text-xs">
          <label className="flex cursor-pointer items-center gap-2 text-zinc-700">
            <input
              type="radio"
              name="category"
              checked={!filters.category}
              onChange={() => onChange({ category: '', page: 1 })}
              className="accent-indigo-600"
            />
            <span>All categories</span>
          </label>
          {categories.map((cat) => (
            <label key={cat.name} className="flex cursor-pointer items-center justify-between gap-2 text-zinc-700">
              <span className="flex items-center gap-2 truncate">
                <input
                  type="radio"
                  name="category"
                  checked={filters.category === cat.name}
                  onChange={() => onChange({ category: cat.name, page: 1 })}
                  className="accent-indigo-600"
                />
                <span className="truncate">{cat.name}</span>
              </span>
              <span className="shrink-0 text-zinc-400">({cat.count})</span>
            </label>
          ))}
        </div>
      </FilterSection>

      <FilterSection title="Brand" defaultOpen={false}>
        <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1 text-xs">
          <label className="flex cursor-pointer items-center gap-2 text-zinc-700">
            <input
              type="radio"
              name="brand"
              checked={!filters.brand}
              onChange={() => onChange({ brand: '', page: 1 })}
              className="accent-indigo-600"
            />
            <span>All brands</span>
          </label>
          {brands.map((brand) => (
            <label key={brand.name} className="flex cursor-pointer items-center justify-between gap-2 text-zinc-700">
              <span className="flex items-center gap-2 truncate">
                <input
                  type="radio"
                  name="brand"
                  checked={filters.brand === brand.name}
                  onChange={() => onChange({ brand: brand.name, page: 1 })}
                  className="accent-indigo-600"
                />
                <span className="truncate">{brand.name}</span>
              </span>
              <span className="shrink-0 text-zinc-400">({brand.count})</span>
            </label>
          ))}
        </div>
      </FilterSection>

      <FilterSection title="Customer Rating">
        <div className="space-y-1.5 text-xs">
          {[
            { value: '', label: 'Any rating' },
            { value: '4.5', label: '4.5★ & up' },
            { value: '4', label: '4.0★ & up' },
            { value: '3.5', label: '3.5★ & up' },
          ].map((opt) => (
            <label key={opt.label} className="flex cursor-pointer items-center gap-2 text-zinc-700">
              <input
                type="radio"
                name="minRating"
                checked={filters.minRating === opt.value}
                onChange={() => onChange({ minRating: opt.value, page: 1 })}
                className="accent-indigo-600"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      <FilterSection title="Availability">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700">
          <input
            type="checkbox"
            checked={filters.inStock === 'true'}
            onChange={(e) => onChange({ inStock: e.target.checked ? 'true' : '', page: 1 })}
            className="accent-indigo-600"
          />
          <span>In stock only</span>
        </label>
      </FilterSection>
    </aside>
  );
}
