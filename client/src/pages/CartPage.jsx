import { Link } from 'react-router-dom';
import { Trash2, ShoppingBag, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { ProductImage } from '../components/product/ProductImage.jsx';
import { formatPrice } from '../utils/format.js';

export function CartPage() {
  const { isAuthenticated } = useAuth();
  const { cart, loading, updateQuantity, removeItem } = useCart();

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <ShoppingBag className="mx-auto h-10 w-10 text-zinc-400" />
        <h1 className="mt-4 text-2xl font-extrabold text-[#111111]">Sign in to view your cart</h1>
        <p className="mt-2 text-sm text-zinc-500">
          Your shopping cart is persisted securely in MongoDB for your account.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Sign in
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
        Shopping Cart ({cart.itemCount})
      </h1>

      {loading && !cart.items.length ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-zinc-100" />
          ))}
        </div>
      ) : cart.items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 py-16 text-center">
          <ShoppingBag className="mx-auto h-9 w-9 text-zinc-400" />
          <h2 className="mt-3 text-base font-bold text-[#111111]">Your cart is empty</h2>
          <p className="mt-1 text-sm text-zinc-500">Explore our catalog to add products.</p>
          <Link
            to="/products"
            className="mt-5 inline-flex rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Browse products
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            {cart.items.map((item) => (
              <div
                key={item.productId}
                className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center"
              >
                <Link
                  to={`/products/${item.productId}`}
                  className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-zinc-100"
                >
                  <ProductImage
                    src={item.image}
                    alt={item.name}
                    category={item.category}
                    className="h-full w-full"
                  />
                </Link>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-zinc-400 uppercase">{item.brand}</p>
                  <Link
                    to={`/products/${item.productId}`}
                    className="truncate text-sm font-bold text-[#111111] hover:text-indigo-600"
                  >
                    {item.name}
                  </Link>
                  <p className="mt-1 text-xs text-zinc-500">{formatPrice(item.price)} each</p>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center rounded-lg border border-zinc-200">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      className="cursor-pointer px-2.5 py-1 text-sm font-bold hover:bg-zinc-50"
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-xs font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, Math.min(item.stock, item.quantity + 1))}
                      className="cursor-pointer px-2.5 py-1 text-sm font-bold hover:bg-zinc-50"
                    >
                      +
                    </button>
                  </div>

                  <span className="w-24 text-right text-sm font-bold text-[#111111]">
                    {formatPrice(item.lineTotal)}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeItem(item.productId)}
                    aria-label="Remove item"
                    className="cursor-pointer rounded-lg p-2 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <aside className="h-fit rounded-2xl border border-zinc-200 bg-[#faf7f2] p-6 lg:col-span-4">
            <h2 className="text-base font-bold text-[#111111]">Order Summary</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-zinc-600">
                <dt>Subtotal</dt>
                <dd className="font-semibold text-[#111111]">{formatPrice(cart.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-zinc-600">
                <dt>Shipping</dt>
                <dd className="font-semibold text-[#111111]">
                  {cart.shipping === 0 ? 'Free' : formatPrice(cart.shipping)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-zinc-300 pt-3 text-base font-extrabold text-[#111111]">
                <dt>Total</dt>
                <dd>{formatPrice(cart.total)}</dd>
              </div>
            </dl>
            <p className="mt-4 rounded-xl bg-white p-3 text-xs text-zinc-500">
              Free shipping on orders above ₹999. Real payment processing is intentionally omitted
              for this technical assessment.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
