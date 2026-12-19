import { useState } from 'react';
import { Package, Camera, Headphones, Home, Lamp, Laptop, Dumbbell, Shirt, Sparkles, Utensils } from 'lucide-react';

const CATEGORY_ICON_MAP = {
  'Cameras & Security': Camera,
  Electronics: Laptop,
  Audio: Headphones,
  'Home & Decor': Home,
  Kitchen: Utensils,
  Lighting: Lamp,
  Office: Laptop,
  Fitness: Dumbbell,
  Fashion: Shirt,
  Beauty: Sparkles,
};

const CATEGORY_BG_MAP = {
  'Cameras & Security': 'from-slate-100 to-zinc-200 text-slate-600',
  Electronics: 'from-indigo-50 to-slate-100 text-indigo-500',
  Audio: 'from-zinc-100 to-neutral-200 text-zinc-600',
  'Home & Decor': 'from-[#f5efe6] to-[#e7dccb] text-amber-800/70',
  Kitchen: 'from-stone-100 to-amber-50 text-stone-600',
  Lighting: 'from-amber-50 to-stone-100 text-amber-600',
  Office: 'from-slate-100 to-zinc-100 text-slate-600',
  Fitness: 'from-emerald-50 to-zinc-100 text-emerald-700/70',
  Fashion: 'from-neutral-100 to-stone-200 text-stone-600',
  Beauty: 'from-rose-50 to-stone-100 text-rose-500/70',
};

export function ProductImage({ src, alt, category, className = '' }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const Icon = CATEGORY_ICON_MAP[category] || Package;
    const style = CATEGORY_BG_MAP[category] || 'from-zinc-100 to-zinc-200 text-zinc-500';
    return (
      <div className={`flex flex-col items-center justify-center bg-gradient-to-br ${style} ${className}`}>
        <Icon className="h-10 w-10 opacity-75" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
