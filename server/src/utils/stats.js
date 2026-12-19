/**
 * Computes percentile using nearest-rank interpolation on a sorted array.
 */
export function percentile(sortedValues, p) {
  if (!sortedValues.length) return 0;
  const idx = Math.ceil((p / 100) * sortedValues.length) - 1;
  const clamped = Math.max(0, Math.min(sortedValues.length - 1, idx));
  return Number(sortedValues[clamped].toFixed(3));
}

/**
 * Summarizes latency samples in milliseconds into avg, min, max, p50, p95, p99.
 */
export function summarizeLatencies(samplesMs) {
  if (!samplesMs.length) {
    return { count: 0, avgMs: 0, minMs: 0, maxMs: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0 };
  }

  const sorted = [...samplesMs].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, value) => acc + value, 0);

  return {
    count: sorted.length,
    avgMs: Number((sum / sorted.length).toFixed(3)),
    minMs: Number(sorted[0].toFixed(3)),
    maxMs: Number(sorted[sorted.length - 1].toFixed(3)),
    p50Ms: percentile(sorted, 50),
    p95Ms: percentile(sorted, 95),
    p99Ms: percentile(sorted, 99),
  };
}

/**
 * Calculates percentage reduction from baseline to optimized.
 * Returns negative values honestly if optimized is slower.
 */
export function calcImprovementPct(beforeMs, afterMs) {
  if (!beforeMs || beforeMs <= 0) return 0;
  return Number((((beforeMs - afterMs) / beforeMs) * 100).toFixed(2));
}

/**
 * High-resolution elapsed time helper in milliseconds.
 */
export function hrNowNs() {
  return process.hrtime.bigint();
}

export function hrElapsedMs(startNs) {
  return Number(process.hrtime.bigint() - startNs) / 1_000_000;
}
