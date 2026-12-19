import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Activity, Loader2 } from 'lucide-react';
import { productsApi } from '../api/endpoints.js';
import { formatPrice } from '../utils/format.js';
import { getApiErrorMessage } from '../api/client.js';

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: 'Electronics',
  brand: '',
  price: '',
  stock: '',
  description: '',
};

export function AdminDashboardPage() {
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  async function loadProducts() {
    setLoading(true);
    try {
      const data = await productsApi.search({ sort: 'newest', limit: 12, page: 1, facets: 'false' });
      setProducts(data.products || []);
      setTotal(data.pagination?.total || 0);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      await productsApi.create({
        ...form,
        price: Number(form.price),
        stock: Number(form.stock),
      });
      setForm(EMPTY_FORM);
      setFeedback({ type: 'ok', text: 'Product created and search cache invalidated.' });
      await loadProducts();
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to create product.') });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id) {
    setFeedback({ type: '', text: '' });
    try {
      await productsApi.remove(id);
      setFeedback({ type: 'ok', text: 'Product deleted and cache invalidated.' });
      await loadProducts();
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to delete product.') });
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#111111]">Admin Dashboard</h1>
          <p className="text-sm text-zinc-500">
            Manage catalog products ({total.toLocaleString()} total in MongoDB).
          </p>
        </div>
        <Link
          to="/performance"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0d1117] px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          <Activity className="h-4 w-4 text-emerald-400" />
          Open Performance APM
        </Link>
      </div>

      {feedback.text && (
        <div
          className={`mt-4 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Create Product Form */}
        <form
          onSubmit={handleCreate}
          className="h-fit space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 lg:col-span-4"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#111111]">
            <Plus className="h-4 w-4 text-indigo-600" />
            Add Product
          </h2>
          <input
            required
            placeholder="Product name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="SKU (e.g. QC-99901)"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            />
            <input
              required
              placeholder="Brand"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <input
            required
            placeholder="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="number"
              min="0"
              placeholder="Price (₹)"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            />
            <input
              required
              type="number"
              min="0"
              placeholder="Stock"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <textarea
            required
            minLength={10}
            rows={3}
            placeholder="Description (min 10 chars)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Create Product
          </button>
        </form>

        {/* Recent Products Table */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white lg:col-span-8">
          <div className="border-b border-zinc-200 px-5 py-3.5">
            <h2 className="text-sm font-bold text-[#111111]">Newest Products</h2>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-zinc-500">Loading…</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 text-zinc-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Product</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Price</th>
                    <th className="px-4 py-3 font-semibold">Stock</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {products.map((p) => (
                    <tr key={p._id} className="hover:bg-zinc-50">
                      <td className="px-4 py-3 font-medium text-[#111111]">
                        <Link to={`/products/${p._id}`} className="hover:text-indigo-600">
                          {p.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-zinc-500">{p.category}</td>
                      <td className="px-4 py-3 font-semibold">{formatPrice(p.price)}</td>
                      <td className="px-4 py-3 text-zinc-600">{p.stock}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(p._id)}
                          className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete product"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
