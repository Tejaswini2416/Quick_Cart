import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ShoppingCart, User, Activity, Menu, X, ShieldCheck } from 'lucide-react';
import { SearchBar } from '../search/SearchBar.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';

export function Navbar() {
  const { isAuthenticated, isAdmin, user } = useAuth();
  const { cart } = useCart();
  const [searchParams] = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentQuery = searchParams.get('q') || '';

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur">
      {/* Top announcement bar (Ref 1 aesthetic) */}
      <div className="bg-[#111111] px-4 py-1.5 text-center text-[11px] font-medium tracking-wide text-zinc-200">
        Fast index-backed search across 10,000+ products · Compare Baseline vs Optimized live in Performance
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Brand */}
          <Link to="/" className="shrink-0 text-xl font-extrabold tracking-tight text-[#111111]">
            QUICK<span className="text-indigo-600">CART</span>
          </Link>

          {/* Desktop Global Search Bar */}
          <div className="hidden max-w-xl flex-1 md:block">
            <SearchBar initialQuery={currentQuery} />
          </div>

          {/* Right actions */}
          <nav className="hidden items-center gap-1 lg:flex">
            <Link
              to="/products"
              className="rounded-lg px-3 py-2 text-xs font-semibold tracking-wide text-zinc-700 uppercase hover:bg-zinc-100 hover:text-[#111111]"
            >
              Catalog
            </Link>
            <Link
              to="/performance"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold tracking-wide text-indigo-600 uppercase hover:bg-indigo-50"
            >
              <Activity className="h-3.5 w-3.5" />
              Performance
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold tracking-wide text-zinc-700 uppercase hover:bg-zinc-100"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to={isAuthenticated ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50"
            >
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">
                {isAuthenticated ? user?.name?.split(' ')[0] : 'Sign in'}
              </span>
            </Link>

            <Link
              to="/cart"
              className="relative inline-flex items-center justify-center rounded-xl border border-zinc-200 p-2 text-zinc-700 transition hover:bg-zinc-50"
              aria-label="Shopping cart"
            >
              <ShoppingCart className="h-4 w-4" />
              {cart.itemCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                  {cart.itemCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="inline-flex rounded-xl border border-zinc-200 p-2 text-zinc-700 md:hidden"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile search */}
        <div className="pb-3 md:hidden">
          <SearchBar initialQuery={currentQuery} />
        </div>

        {mobileOpen && (
          <div className="space-y-1 border-t border-zinc-100 py-3 md:hidden">
            <Link
              to="/products"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Catalog
            </Link>
            <Link
              to="/performance"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50"
            >
              Performance Dashboard
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
              >
                Admin Dashboard
              </Link>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
