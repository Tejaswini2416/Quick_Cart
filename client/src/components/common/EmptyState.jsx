import { SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';

export function EmptyState({
  title = 'No products found',
  description = 'Try clearing your filters or searching with a different keyword.',
  actionLabel = 'Browse all products',
  actionTo = '/products',
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-6 py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-xs">
        <SearchX className="h-6 w-6 text-zinc-400" />
      </div>
      <h3 className="text-base font-bold text-[#111111]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-zinc-500">{description}</p>
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
