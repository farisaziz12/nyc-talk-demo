import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import type { Metrics, Distribution } from '../lib/metrics/types';
import { fetchRaw } from '../lib/fetchers/raw';
import { fetchBff } from '../lib/fetchers/bff';
import { createMeasuredPersister } from '../lib/query/persistence';
import Controls from '../components/Controls';
import MetricsCard from '../components/MetricsCard';
import DistributionChart from '../components/DistributionChart';
import CompareBanner from '../components/CompareBanner';

export default function Home() {
  const router = useRouter();

  // Controls state
  const [assumedICWSegments, setAssumedICWSegments] = useState(10);
  const [mssBytes, setMssBytes] = useState(1460);
  const [delayMs, setDelayMs] = useState(0);
  const [jitter, setJitter] = useState(false);
  const [bloat, setBloat] = useState(true);
  const [distributionMode, setDistributionMode] = useState<'month' | 'day'>('month');

  // Results state
  const [rawMetrics, setRawMetrics] = useState<Metrics | null>(null);
  const [rawDistribution, setRawDistribution] = useState<Distribution | null>(null);
  const [rawLoading, setRawLoading] = useState(false);

  const [bffMetrics, setBffMetrics] = useState<Metrics | null>(null);
  const [bffDistribution, setBffDistribution] = useState<Distribution | null>(null);
  const [bffLoading, setBffLoading] = useState(false);

  // Persisters
  const [rawPersister] = useState(() => createMeasuredPersister('raw'));
  const [bffPersister] = useState(() => createMeasuredPersister('bff'));

  // Load state from URL query params
  useEffect(() => {
    if (router.isReady) {
      const { delayMs: qDelayMs, bloat: qBloat, assumedICW, mss } = router.query;

      if (qDelayMs) {
        const parsed = parseInt(qDelayMs as string, 10);
        if (!isNaN(parsed)) setDelayMs(parsed);
      }

      if (qBloat !== undefined) {
        setBloat(qBloat === '1');
      }

      if (assumedICW) {
        const parsed = parseInt(assumedICW as string, 10);
        if (!isNaN(parsed)) setAssumedICWSegments(parsed);
      }

      if (mss) {
        const parsed = parseInt(mss as string, 10);
        if (!isNaN(parsed)) setMssBytes(parsed);
      }
    }
  }, [router.isReady, router.query]);

  const handleRunRaw = async () => {
    setRawLoading(true);
    try {
      const result = await fetchRaw({
        bloat,
        delayMs,
        jitter,
        assumedICWSegments,
        mssBytes,
        persister: rawPersister,
      });
      setRawMetrics(result.metrics);
      setRawDistribution(result.distribution);
    } catch (error) {
      console.error('Failed to fetch raw:', error);
      alert('Failed to fetch raw data. Check console for details.');
    } finally {
      setRawLoading(false);
    }
  };

  const handleRunBff = async () => {
    setBffLoading(true);
    try {
      const result = await fetchBff({
        bloat,
        delayMs,
        jitter,
        assumedICWSegments,
        mssBytes,
        persister: bffPersister,
      });
      setBffMetrics(result.metrics);
      setBffDistribution(result.distribution);
    } catch (error) {
      console.error('Failed to fetch BFF:', error);
      alert('Failed to fetch BFF data. Check console for details.');
    } finally {
      setBffLoading(false);
    }
  };

  const handleResetCaches = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('tanstack-query-raw');
      localStorage.removeItem('tanstack-query-bff');
      setRawMetrics(null);
      setRawDistribution(null);
      setBffMetrics(null);
      setBffDistribution(null);
      alert('Caches cleared!');
    }
  };

  return (
    <>
      <Head>
        <title>Dark Arts of Caching - Raw vs BFF Demo</title>
        <meta name="description" content="Compare Raw vs BFF data fetching strategies" />
      </Head>

      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8 px-4">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <header className="mb-8">
            <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100 mb-2">
              Dark Arts of Caching
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Compare Raw Mode (5× bloated requests) vs BFF Mode (1× slim request)
            </p>
            <div className="mt-2">
              <Link
                href="/experiments"
                className="text-blue-600 dark:text-blue-400 hover:underline text-sm"
              >
                → View Micro-Benchmarks
              </Link>
            </div>
          </header>

          {/* Controls */}
          <Controls
            assumedICWSegments={assumedICWSegments}
            setAssumedICWSegments={setAssumedICWSegments}
            mssBytes={mssBytes}
            setMssBytes={setMssBytes}
            delayMs={delayMs}
            setDelayMs={setDelayMs}
            jitter={jitter}
            setJitter={setJitter}
            bloat={bloat}
            setBloat={setBloat}
            distributionMode={distributionMode}
            setDistributionMode={setDistributionMode}
            onRunRaw={handleRunRaw}
            onRunBff={handleRunBff}
            onResetCaches={handleResetCaches}
            rawLoading={rawLoading}
            bffLoading={bffLoading}
          />

          {/* Comparison Banner */}
          <CompareBanner rawMetrics={rawMetrics} bffMetrics={bffMetrics} />

          {/* Two-column layout */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            {/* Raw Mode Column */}
            <div className="space-y-4 sm:space-y-6">
              <div className="flex items-center gap-2">
                <span className="text-2xl sm:text-3xl">🔴</span>
                <h2 className="text-xl sm:text-2xl font-bold text-purple-600 dark:text-purple-400">
                  Raw Mode
                </h2>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 -mt-2">
                5 parallel requests with bloated payloads
              </p>
              <MetricsCard
                title="Raw Metrics"
                metrics={rawMetrics}
                loading={rawLoading}
                colorScheme="purple"
              />
              <DistributionChart
                distribution={rawDistribution}
                mode={distributionMode}
                title="Birthday Distribution (Raw)"
              />
            </div>

            {/* BFF Mode Column */}
            <div className="space-y-4 sm:space-y-6">
              <div className="flex items-center gap-2">
                <span className="text-2xl sm:text-3xl">🟢</span>
                <h2 className="text-xl sm:text-2xl font-bold text-green-600 dark:text-green-400">
                  BFF Mode
                </h2>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 -mt-2">
                1 optimized request with server-side aggregation
              </p>
              <MetricsCard
                title="BFF Metrics"
                metrics={bffMetrics}
                loading={bffLoading}
                colorScheme="green"
              />
              <DistributionChart
                distribution={bffDistribution}
                mode={distributionMode}
                title="Birthday Distribution (BFF)"
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
