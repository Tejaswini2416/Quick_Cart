import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-zinc-200 bg-[#faf7f2]">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="text-lg font-extrabold tracking-tight text-[#111111]">
            QUICK<span className="text-indigo-600">CART</span>
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            MERN E-commerce Platform focused on measurable MongoDB search optimization.
          </p>
        </div>

        <div className="flex flex-wrap gap-5 text-xs font-medium text-zinc-600">
          <Link to="/products" className="hover:text-[#111111]">Catalog</Link>
          <Link to="/search?q=camera" className="hover:text-[#111111]">Search Demo</Link>
          <Link to="/performance" className="hover:text-[#111111]">Performance Benchmarks</Link>
          <Link to="/cart" className="hover:text-[#111111]">Cart</Link>
        </div>
      </div>
    </footer>
  );
}
