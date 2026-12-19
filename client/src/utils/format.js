export function formatPrice(amount) {
  const value = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatMs(ms) {
  const value = Number(ms) || 0;
  return `${value.toFixed(value < 10 ? 2 : 1)} ms`;
}
