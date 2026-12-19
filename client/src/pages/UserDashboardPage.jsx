import { Link, useNavigate } from 'react-router-dom';
import { LogOut, ShoppingCart, ShieldCheck, Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { formatPrice } from '../utils/format.js';

export function UserDashboardPage() {
  const { user, isAdmin, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#faf7f2] p-8">
        <div>
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            Account Dashboard
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-[#111111]">
            Hello, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            {user?.email} · Role: <span className="font-semibold uppercase">{user?.role}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <Link
          to="/cart"
          className="rounded-2xl border border-zinc-200 bg-white p-6 transition hover:border-indigo-300"
        >
          <ShoppingCart className="h-5 w-5 text-indigo-600" />
          <p className="mt-3 text-sm font-bold text-[#111111]">Saved Cart</p>
          <p className="mt-1 text-xs text-zinc-500">
            {cart.itemCount} item(s) · {formatPrice(cart.total)}
          </p>
        </Link>

        <Link
          to="/performance"
          className="rounded-2xl border border-zinc-200 bg-white p-6 transition hover:border-indigo-300"
        >
          <Activity className="h-5 w-5 text-emerald-600" />
          <p className="mt-3 text-sm font-bold text-[#111111]">Search Benchmarks</p>
          <p className="mt-1 text-xs text-zinc-500">
            Inspect latency charts and execution plans
          </p>
        </Link>

        {isAdmin && (
          <Link
            to="/admin"
            className="rounded-2xl border border-zinc-200 bg-white p-6 transition hover:border-indigo-300"
          >
            <ShieldCheck className="h-5 w-5 text-amber-600" />
            <p className="mt-3 text-sm font-bold text-[#111111]">Admin Console</p>
            <p className="mt-1 text-xs text-zinc-500">Manage catalog products (CRUD)</p>
          </Link>
        )}
      </div>
    </div>
  );
}
