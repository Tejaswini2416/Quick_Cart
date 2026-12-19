import { Star } from 'lucide-react';

export function RatingStars({ rating = 0, reviewCount, size = 'sm' }) {
  const rounded = Math.round(Number(rating) * 2) / 2;
  const iconClass = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <div className="inline-flex items-center gap-1">
      <div className="flex items-center text-amber-500" aria-label={`Rated ${rating} out of 5`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${iconClass} ${star <= Math.round(rounded) ? 'fill-amber-400 text-amber-400' : 'text-zinc-300'}`}
          />
        ))}
      </div>
      <span className="text-xs font-medium text-zinc-700">{Number(rating).toFixed(1)}</span>
      {reviewCount !== undefined && (
        <span className="text-xs text-zinc-400">({reviewCount})</span>
      )}
    </div>
  );
}
