import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Play, Loader2, Database, Activity, CheckCircle2, AlertCircle } from 'lucide-react';
import { performanceApi } from '../api/endpoints.js';
import { formatMs } from '../utils/format.js';
import { getApiErrorMessage } from '../api/client.js';

function ImprovementBadge({ value }) {
  const num = Number(value) || 0;
  const color =
    num > 0
      ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
      : num < 0
        ? 'text-rose-400 bg-rose-500/10 border-rose-500/30'
        : 'text-zinc-300 bg-zinc-500/10 border-zinc-500/30';

  return (
    <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-bold ${color}`}>
      {num > 0 ? `↓ ${num}% faster` : num < 0 ? `↑ ${Math.abs(num)}% slower` : '0%'}
    </span>
  );
}

export function PerformanceDashboardPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const [queryStats, setQueryStats] = useState(null);
  const [benchmark, setBenchmark] = useState(null);
  const [running, setRunning] = useState(false);
  const [loadingStats, setLoadingStats] = useState(true);
  const [error, setError] = useState('');

  const [controls, setControls] = useState({
    q: 'camera',
    searchType: 'prefix',
    category: '',
    iterations: 15,
    warmup: 3,
  });

  async function loadQueryStats() {
    setLoadingStats(true);
    try {
      const data = await performanceApi.queryStats({
        q: controls.q,
        searchType: controls.searchType,
        category: controls.category || undefined,
      });
      setQueryStats(data);
      if (data.recentRuns?.length && !benchmark) {
        // Leave live benchmark null unless user clicks Run, or display history in DB tab
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to fetch query stats. Make sure MongoDB is running.'));
    } finally {
      setLoadingStats(false);
    }
  }

  useEffect(() => {
    loadQueryStats();
  }, []);

  async function handleRunBenchmark(e) {
    e.preventDefault();
    setRunning(true);
    setError('');
    try {
      const data = await performanceApi.benchmark({
        q: controls.searchType === 'filter' ? '' : controls.q,
        searchType: controls.searchType,
        category: controls.category || undefined,
        iterations: controls.iterations,
        warmup: controls.warmup,
      });
      setBenchmark(data.benchmark);
      await loadQueryStats();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Benchmark failed. Verify backend and MongoDB are running.'));
    } finally {
      setRunning(false);
    }
  }

  const latencyBarData = benchmark
    ? [
        {
          name: 'Baseline',
          p50: benchmark.variants.baseline.p50Ms,
          p95: benchmark.variants.baseline.p95Ms,
          p99: benchmark.variants.baseline.p99Ms,
        },
        {
          name: 'Indexed',
          p50: benchmark.variants.indexed.p50Ms,
          p95: benchmark.variants.indexed.p95Ms,
          p99: benchmark.variants.indexed.p99Ms,
        },
        {
          name: 'Idx+Lean',
          p50: benchmark.variants.indexedLean.p50Ms,
          p95: benchmark.variants.indexedLean.p95Ms,
          p99: benchmark.variants.indexedLean.p99Ms,
        },
        {
          name: 'App Cache',
          p50: benchmark.variants.optimizedCached.p50Ms,
          p95: benchmark.variants.optimizedCached.p95Ms,
          p99: benchmark.variants.optimizedCached.p99Ms,
        },
      ]
    : [];

  const traceLineData = benchmark
    ? benchmark.variants.baseline.samplesMs.map((_, idx) => ({
        run: `#${idx + 1}`,
        baseline: benchmark.variants.baseline.samplesMs[idx],
        indexed: benchmark.variants.indexed.samplesMs[idx],
        indexedLean: benchmark.variants.indexedLean.samplesMs[idx],
        cached: benchmark.variants.optimizedCached.samplesMs[idx],
      }))
    : [];

  const activeExplain = benchmark?.explain || queryStats?.explain || null;
  const cacheStats = benchmark?.cacheStats || queryStats?.cacheStats || null;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#0d1117] text-zinc-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* APM Header & Tabs (Ref 3 inspired) */}
        <div className="flex flex-col gap-4 border-b border-[#30363d] pb-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-indigo-400 uppercase">
              <Activity className="h-4 w-4" />
              Search Telemetry &amp; Benchmarks
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-white">
              QuickCart Performance Console
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              All timings are measured live against MongoDB using{' '}
              <code className="rounded bg-[#161b22] px-1.5 py-0.5 text-zinc-200">
                process.hrtime.bigint()
              </code>{' '}
              and <code className="rounded bg-[#161b22] px-1.5 py-0.5 text-zinc-200">explain(&quot;executionStats&quot;)</code>.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-[#30363d] bg-[#161b22] p-1">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'db', label: 'DB Call Metrics' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Benchmark Runner Bar */}
        <form
          onSubmit={handleRunBenchmark}
          className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-[#30363d] bg-[#161b22] p-4 sm:grid-cols-2 lg:grid-cols-6"
        >
          <div className="lg:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400 uppercase">
              Search Query
            </label>
            <input
              type="text"
              disabled={controls.searchType === 'filter'}
              value={controls.q}
              onChange={(e) => setControls({ ...controls, q: e.target.value })}
              placeholder="e.g., camera"
              className="w-full rounded-lg border border-[#30363d] bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none disabled:opacity-50"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400 uppercase">
              Semantics
            </label>
            <select
              value={controls.searchType}
              onChange={(e) => setControls({ ...controls, searchType: e.target.value })}
              className="w-full rounded-lg border border-[#30363d] bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="prefix">Prefix (IXSCAN)</option>
              <option value="token">Token ($text)</option>
              <option value="filter">Filter only (ESR)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400 uppercase">
              Category Filter
            </label>
            <input
              type="text"
              value={controls.category}
              onChange={(e) => setControls({ ...controls, category: e.target.value })}
              placeholder="Optional"
              className="w-full rounded-lg border border-[#30363d] bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400 uppercase">
              Iterations
            </label>
            <select
              value={controls.iterations}
              onChange={(e) => setControls({ ...controls, iterations: Number(e.target.value) })}
              className="w-full rounded-lg border border-[#30363d] bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              {[10, 15, 20, 30].map((n) => (
                <option key={n} value={n}>{n} runs (+{controls.warmup} warmup)</option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={running}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-60"
            >
              {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {running ? 'Running…' : 'Run Benchmark'}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="mt-6 space-y-6">
            {!benchmark ? (
              <div className="rounded-2xl border border-dashed border-[#30363d] bg-[#161b22]/60 px-6 py-16 text-center">
                <Database className="mx-auto h-9 w-9 text-indigo-400" />
                <h2 className="mt-3 text-base font-bold text-white">No live benchmark run yet</h2>
                <p className="mx-auto mt-1 max-w-lg text-xs text-zinc-400">
                  We never display fabricated metrics. Click <strong>Run Benchmark</strong> above to
                  execute four isolated comparisons (Indexing, Projection + <code>.lean()</code>,
                  Application Caching, and Combined) against your actual{' '}
                  {queryStats ? `${queryStats.catalogSize.toLocaleString()} seeded products` : 'MongoDB catalog'}.
                </p>
              </div>
            ) : (
              <>
                {/* Parity & Catalog Status Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#30363d] bg-[#161b22] px-4 py-3 text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`h-4 w-4 ${benchmark.parityOk ? 'text-emerald-400' : 'text-amber-400'}`}
                    />
                    <span className="font-semibold text-white">
                      Result parity check: {benchmark.parityOk ? 'PASS (identical match count)' : 'DIFFERS'}
                    </span>
                    <span className="text-zinc-400">
                      · Catalog: {benchmark.catalogSize.toLocaleString()} docs · Semantics:{' '}
                      {benchmark.config.searchType}
                    </span>
                  </div>
                  <span className="text-zinc-400">
                    Measured at {new Date(benchmark.createdAt).toLocaleTimeString()}
                  </span>
                </div>

                {/* 4 Isolated Comparison Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    benchmark.comparisons.indexing,
                    benchmark.comparisons.projectionAndLean,
                    benchmark.comparisons.appCaching,
                    benchmark.comparisons.overallCombined,
                  ].map((cmp) => (
                    <div
                      key={cmp.title}
                      className="rounded-2xl border border-[#30363d] bg-[#161b22] p-5"
                    >
                      <p className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                        {cmp.title}
                      </p>
                      <div className="mt-3">
                        <ImprovementBadge value={cmp.avgImprovementPct} />
                      </div>
                      <p className="mt-3 text-[11px] text-zinc-500">
                        p50: {cmp.p50ImprovementPct}% · p95: {cmp.p95ImprovementPct}%
                      </p>
                      {cmp.note && <p className="mt-2 text-[10px] text-amber-300/80">{cmp.note}</p>}
                    </div>
                  ))}
                </div>

                {/* Charts Row (Ref 3 style) */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div className="rounded-2xl border border-[#30363d] bg-[#161b22] p-5">
                    <h3 className="mb-4 text-sm font-bold text-white">
                      Latency Percentiles by Strategy (ms)
                    </h3>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={latencyBarData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#30363d" />
                          <XAxis dataKey="name" stroke="#9ca3af" fontSize={12} />
                          <YAxis stroke="#9ca3af" fontSize={12} />
                          <Tooltip
                            contentStyle={{ backgroundColor: '#0d1117', borderColor: '#30363d', fontSize: 12 }}
                          />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                          <Bar dataKey="p50" name="p50 (ms)" fill="#eab308" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="p95" name="p95 (ms)" fill="#22c55e" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="p99" name="p99 (ms)" fill="#ec4899" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#30363d] bg-[#161b22] p-5">
                    <h3 className="mb-4 text-sm font-bold text-white">
                      Per-Iteration Latency Trace (ms)
                    </h3>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={traceLineData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#30363d" />
                          <XAxis dataKey="run" stroke="#9ca3af" fontSize={11} />
                          <YAxis stroke="#9ca3af" fontSize={11} />
                          <Tooltip
                            contentStyle={{ backgroundColor: '#0d1117', borderColor: '#30363d', fontSize: 12 }}
                          />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Line type="monotone" dataKey="baseline" name="Baseline" stroke="#ec4899" strokeWidth={2} dot={false} />
                          <Line type="monotone" dataKey="indexed" name="Indexed" stroke="#eab308" strokeWidth={2} dot={false} />
                          <Line type="monotone" dataKey="indexedLean" name="Indexed+Lean" stroke="#6366f1" strokeWidth={2} dot={false} />
                          <Line type="monotone" dataKey="cached" name="App Cache" stroke="#22c55e" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Key Operations Table (Ref 3 inspired) */}
                <div className="overflow-hidden rounded-2xl border border-[#30363d] bg-[#161b22]">
                  <div className="border-b border-[#30363d] px-5 py-4">
                    <h3 className="text-sm font-bold text-white">Key Operations Breakdown</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#0d1117]/60 text-zinc-400 uppercase">
                        <tr>
                          <th className="px-5 py-3 font-semibold">Strategy Variant</th>
                          <th className="px-4 py-3 font-semibold">Cache Mode</th>
                          <th className="px-4 py-3 font-semibold">Avg</th>
                          <th className="px-4 py-3 font-semibold">P50</th>
                          <th className="px-4 py-3 font-semibold">P95</th>
                          <th className="px-4 py-3 font-semibold">P99</th>
                          <th className="px-4 py-3 font-semibold">Matches</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#30363d]">
                        {Object.values(benchmark.variants).map((v) => (
                          <tr key={v.label} className="hover:bg-white/[0.02]">
                            <td className="px-5 py-3 font-semibold text-indigo-300">{v.label}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                                  v.cacheMode === 'app-cache-enabled'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-zinc-700/40 text-zinc-300'
                                }`}
                              >
                                {v.cacheMode}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono text-white">{formatMs(v.avgMs)}</td>
                            <td className="px-4 py-3 font-mono text-amber-300">{formatMs(v.p50Ms)}</td>
                            <td className="px-4 py-3 font-mono text-emerald-300">{formatMs(v.p95Ms)}</td>
                            <td className="px-4 py-3 font-mono text-pink-300">{formatMs(v.p99Ms)}</td>
                            <td className="px-4 py-3 font-mono text-zinc-300">
                              {v.totalMatches.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* DB CALL METRICS TAB */}
        {activeTab === 'db' && (
          <div className="mt-6 space-y-6">
            {loadingStats && !queryStats ? (
              <div className="p-10 text-center text-sm text-zinc-400">Loading MongoDB stats…</div>
            ) : (
              <>
                {/* explain("executionStats") Side-by-side */}
                {activeExplain && (
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {[
                      { label: 'Baseline explain("executionStats")', data: activeExplain.baseline },
                      { label: 'Optimized explain("executionStats")', data: activeExplain.indexed },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-2xl border border-[#30363d] bg-[#161b22] p-5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-white">{item.label}</h3>
                          <span
                            className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${
                              item.data.primaryScanStage === 'COLLSCAN'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {item.data.primaryScanStage}
                          </span>
                        </div>
                        <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                          <div className="rounded-xl bg-[#0d1117] p-3">
                            <dt className="text-zinc-500">docsExamined</dt>
                            <dd className="mt-1 font-mono text-lg font-bold text-white">
                              {item.data.docsExamined.toLocaleString()}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#0d1117] p-3">
                            <dt className="text-zinc-500">keysExamined</dt>
                            <dd className="mt-1 font-mono text-lg font-bold text-indigo-300">
                              {item.data.keysExamined.toLocaleString()}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#0d1117] p-3">
                            <dt className="text-zinc-500">nReturned</dt>
                            <dd className="mt-1 font-mono text-lg font-bold text-emerald-300">
                              {item.data.nReturned}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#0d1117] p-3">
                            <dt className="text-zinc-500">DB executionTimeMillis</dt>
                            <dd className="mt-1 font-mono text-lg font-bold text-amber-300">
                              {item.data.executionTimeMillis} ms
                            </dd>
                          </div>
                        </dl>
                        <p className="mt-3 text-[11px] text-zinc-400">
                          Stages: <code className="text-zinc-200">{item.data.stages.join(' → ')}</code>
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* In-memory Cache Stats */}
                {cacheStats && (
                  <div className="rounded-2xl border border-[#30363d] bg-[#161b22] p-5">
                    <h3 className="text-sm font-bold text-white">Application Cache Telemetry</h3>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
                      <div className="rounded-xl bg-[#0d1117] p-3">
                        <p className="text-zinc-500">Backend</p>
                        <p className="mt-1 font-semibold text-white">{cacheStats.backend}</p>
                      </div>
                      <div className="rounded-xl bg-[#0d1117] p-3">
                        <p className="text-zinc-500">Hits</p>
                        <p className="mt-1 font-mono text-lg font-bold text-emerald-300">{cacheStats.hits}</p>
                      </div>
                      <div className="rounded-xl bg-[#0d1117] p-3">
                        <p className="text-zinc-500">Misses</p>
                        <p className="mt-1 font-mono text-lg font-bold text-amber-300">{cacheStats.misses}</p>
                      </div>
                      <div className="rounded-xl bg-[#0d1117] p-3">
                        <p className="text-zinc-500">Hit Rate</p>
                        <p className="mt-1 font-mono text-lg font-bold text-indigo-300">{cacheStats.hitRatePct}%</p>
                      </div>
                      <div className="rounded-xl bg-[#0d1117] p-3">
                        <p className="text-zinc-500">Active Entries</p>
                        <p className="mt-1 font-mono text-lg font-bold text-white">{cacheStats.entries}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Indexes Table */}
                {queryStats?.indexes && (
                  <div className="overflow-hidden rounded-2xl border border-[#30363d] bg-[#161b22]">
                    <div className="border-b border-[#30363d] px-5 py-4">
                      <h3 className="text-sm font-bold text-white">
                        Active MongoDB Indexes on `products` ({queryStats.indexes.length})
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#0d1117]/60 text-zinc-400 uppercase">
                          <tr>
                            <th className="px-5 py-3 font-semibold">Index Name</th>
                            <th className="px-4 py-3 font-semibold">Key Pattern</th>
                            <th className="px-4 py-3 font-semibold">Weights / Notes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#30363d]">
                          {queryStats.indexes.map((idx) => (
                            <tr key={idx.name}>
                              <td className="px-5 py-3 font-mono font-semibold text-indigo-300">
                                {idx.name}
                              </td>
                              <td className="px-4 py-3 font-mono text-zinc-200">
                                {JSON.stringify(idx.key)}
                              </td>
                              <td className="px-4 py-3 font-mono text-zinc-400">
                                {idx.weights ? JSON.stringify(idx.weights) : idx.unique ? 'UNIQUE' : 'B-tree'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
