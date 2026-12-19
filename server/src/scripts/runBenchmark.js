import { connectDB, disconnectDB } from '../config/db.js';
import { runIsolatedBenchmark } from '../services/benchmarkService.js';

async function main() {
  await connectDB();
  console.log('Running isolated QuickCart benchmarks...\n');

  const scenarios = [
    { q: 'camera', searchType: 'prefix', category: '' },
    { q: 'wireless security camera', searchType: 'token', category: '' },
    { q: '', searchType: 'filter', category: 'Electronics', minPrice: 1000, maxPrice: 15000 },
  ];

  for (const scenario of scenarios) {
    const res = await runIsolatedBenchmark({ ...scenario, iterations: 15, warmup: 3 });
    console.log(`=== ${scenario.searchType.toUpperCase()} | q="${scenario.q}" | category="${scenario.category}" ===`);
    console.log(`Catalog size: ${res.catalogSize} | Result parity OK: ${res.parityOk}`);
    console.log(
      `Explain baseline: ${res.explain.baseline.primaryScanStage} (docsExamined=${res.explain.baseline.docsExamined}, keysExamined=${res.explain.baseline.keysExamined}, nReturned=${res.explain.baseline.nReturned})`
    );
    console.log(
      `Explain indexed:  ${res.explain.indexed.primaryScanStage} (docsExamined=${res.explain.indexed.docsExamined}, keysExamined=${res.explain.indexed.keysExamined}, nReturned=${res.explain.indexed.nReturned})`
    );
    console.table({
      baseline: { avgMs: res.variants.baseline.avgMs, p50Ms: res.variants.baseline.p50Ms, p95Ms: res.variants.baseline.p95Ms, cache: res.variants.baseline.cacheMode },
      indexed: { avgMs: res.variants.indexed.avgMs, p50Ms: res.variants.indexed.p50Ms, p95Ms: res.variants.indexed.p95Ms, cache: res.variants.indexed.cacheMode },
      indexedLean: { avgMs: res.variants.indexedLean.avgMs, p50Ms: res.variants.indexedLean.p50Ms, p95Ms: res.variants.indexedLean.p95Ms, cache: res.variants.indexedLean.cacheMode },
      optimizedCached: { avgMs: res.variants.optimizedCached.avgMs, p50Ms: res.variants.optimizedCached.p50Ms, p95Ms: res.variants.optimizedCached.p95Ms, cache: res.variants.optimizedCached.cacheMode },
    });
    console.log('Isolated improvements (avg latency reduction %):');
    console.log(`  Indexing:            ${res.comparisons.indexing.avgImprovementPct}%`);
    console.log(`  Projection + .lean(): ${res.comparisons.projectionAndLean.avgImprovementPct}%`);
    console.log(`  App caching:         ${res.comparisons.appCaching.avgImprovementPct}%`);
    console.log(`  Overall combined:    ${res.comparisons.overallCombined.avgImprovementPct}%\n`);
  }

  await disconnectDB();
}

main().catch(async (err) => {
  console.error('Benchmark failed:', err);
  await disconnectDB();
  process.exit(1);
});
