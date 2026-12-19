import os from 'node:os';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../config/db.js';
import { runIsolatedBenchmark } from '../services/benchmarkService.js';
import { seedDatabase } from './seedProducts.js';

async function main() {
  const useMemoryDemo = process.argv.includes('--demo');
  let mongoServer = null;

  if (useMemoryDemo) {
    console.log('Starting in-memory MongoDB (--demo mode, real mongod binary)...');
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
    await seedDatabase({ count: Number(process.env.SEED_COUNT) || 12000, reset: false });
  } else {
    await connectDB();
  }

  // Log exact test environment for reproducible README benchmark reporting
  const buildInfo = await mongoose.connection.db.admin().command({ buildInfo: 1 }).catch(() => ({}));
  const cpus = os.cpus();
  console.log('\n=== TEST ENVIRONMENT ===');
  console.log(`OS:      ${os.type()} ${os.release()} (${os.arch()})`);
  console.log(`CPU:     ${cpus[0]?.model || 'Unknown'} (${cpus.length} cores)`);
  console.log(`RAM:     ${(os.totalmem() / 1024 ** 3).toFixed(1)} GB`);
  console.log(`Node.js: ${process.version}`);
  console.log(`MongoDB: ${buildInfo.version || 'Unknown'} (${useMemoryDemo ? 'mongodb-memory-server' : 'configured MONGO_URI'})`);
  console.log('\nRunning isolated QuickCart benchmarks...\n');

  const scenarios = [
    { q: 'camera', searchType: 'prefix', category: '' },
    { q: 'wireless security camera', searchType: 'token', category: '' },
    { q: '', searchType: 'filter', category: 'Electronics', minPrice: 1000, maxPrice: 15000 },
  ];

  for (const scenario of scenarios) {
    const res = await runIsolatedBenchmark({ ...scenario, iterations: 15, warmup: 3 });
    console.log(`=== ${scenario.searchType.toUpperCase()} | q="${scenario.q}" | category="${scenario.category}" ===`);
    console.log(`Catalog size: ${res.catalogSize} | Result parity OK: ${res.parityOk} | Matches: ${res.variants.baseline.totalMatches}`);
    console.log(
      `Explain baseline: ${res.explain.baseline.primaryScanStage} (docsExamined=${res.explain.baseline.docsExamined}, keysExamined=${res.explain.baseline.keysExamined}, nReturned=${res.explain.baseline.nReturned}, execMs=${res.explain.baseline.executionTimeMillis})`
    );
    console.log(
      `Explain indexed:  ${res.explain.indexed.primaryScanStage} (docsExamined=${res.explain.indexed.docsExamined}, keysExamined=${res.explain.indexed.keysExamined}, nReturned=${res.explain.indexed.nReturned}, execMs=${res.explain.indexed.executionTimeMillis})`
    );
    console.table({
      baseline: { avgMs: res.variants.baseline.avgMs, p50Ms: res.variants.baseline.p50Ms, p95Ms: res.variants.baseline.p95Ms, p99Ms: res.variants.baseline.p99Ms, cache: res.variants.baseline.cacheMode },
      indexed: { avgMs: res.variants.indexed.avgMs, p50Ms: res.variants.indexed.p50Ms, p95Ms: res.variants.indexed.p95Ms, p99Ms: res.variants.indexed.p99Ms, cache: res.variants.indexed.cacheMode },
      indexedLean: { avgMs: res.variants.indexedLean.avgMs, p50Ms: res.variants.indexedLean.p50Ms, p95Ms: res.variants.indexedLean.p95Ms, p99Ms: res.variants.indexedLean.p99Ms, cache: res.variants.indexedLean.cacheMode },
      optimizedCached: { avgMs: res.variants.optimizedCached.avgMs, p50Ms: res.variants.optimizedCached.p50Ms, p95Ms: res.variants.optimizedCached.p95Ms, p99Ms: res.variants.optimizedCached.p99Ms, cache: res.variants.optimizedCached.cacheMode },
    });
    console.log('Isolated improvements (avg latency reduction %):');
    console.log(`  Indexing:             ${res.comparisons.indexing.avgImprovementPct}%`);
    console.log(`  Projection + .lean(): ${res.comparisons.projectionAndLean.avgImprovementPct}%`);
    console.log(`  App caching:          ${res.comparisons.appCaching.avgImprovementPct}%`);
    console.log(`  Overall combined:     ${res.comparisons.overallCombined.avgImprovementPct}%\n`);
  }

  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}

main().catch(async (err) => {
  console.error('Benchmark failed:', err);
  await disconnectDB();
  process.exit(1);
});
