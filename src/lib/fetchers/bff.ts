import type { BffResponse, Metrics, Distribution } from '../metrics/types';
import { measuredFetch, postMetrics, getRTTEstimate } from '../metrics/perf';
import { fitsInICW } from '../network/icw';
import { MeasuredPersister } from '../query/persistence';

export interface BffFetchParams {
  bloat?: boolean;
  delayMs?: number;
  jitter?: boolean;
  seed?: string;
  limit?: number;
  assumedICWSegments: number;
  mssBytes: number;
  persister?: MeasuredPersister;
}

export interface BffFetchResult {
  distribution: Distribution;
  metrics: Metrics;
}

/**
 * BFF Mode Fetcher
 *
 * Makes a single request to the BFF endpoint,
 * which handles upstream fetching and aggregation server-side.
 */
export async function fetchBff(params: BffFetchParams): Promise<BffFetchResult> {
  const {
    bloat = true,
    delayMs = 0,
    jitter = false,
    seed = 'talk',
    limit = 1000,
    assumedICWSegments,
    mssBytes,
    persister,
  } = params;

  // Estimate RTT first
  const rttEstimateMs = await getRTTEstimate();

  // Build URL
  const url = new URL('/api/bff', window.location.origin);
  url.searchParams.set('limit', limit.toString());
  url.searchParams.set('bloat', bloat ? '1' : '0');
  url.searchParams.set('delayMs', delayMs.toString());
  url.searchParams.set('jitter', jitter ? '1' : '0');
  url.searchParams.set('seed', seed);

  // Fetch with measurements
  const result = await measuredFetch<BffResponse>(url.toString());

  const { data, timings, bytes } = result;

  // Measure cache write/read by actually serializing the result
  let cacheWriteMs = 0;
  let cacheReadMs = 0;

  // Test cache write: stringify the distribution data
  const cacheWriteStart = performance.now();
  const cacheData = JSON.stringify({ distribution: data.distribution, meta: data.meta });
  const stringifyEnd = performance.now();
  const stringifyMs = stringifyEnd - cacheWriteStart;

  // Simulate localStorage write
  try {
    const testKey = 'test-cache-bff';
    localStorage.setItem(testKey, cacheData);
    const writeEnd = performance.now();
    cacheWriteMs = writeEnd - cacheWriteStart;

    // Test cache read
    const cacheReadStart = performance.now();
    const readData = localStorage.getItem(testKey);
    const readEnd = performance.now();
    const readMs = readEnd - cacheReadStart;

    // Parse it back
    const parseStart = performance.now();
    if (readData) JSON.parse(readData);
    const parseEnd = performance.now();
    const deserializeMs = parseEnd - parseStart;

    cacheReadMs = readMs + deserializeMs;

    // Cleanup
    localStorage.removeItem(testKey);
  } catch (e) {
    console.warn('Cache test failed:', e);
  }

  // Check ICW fit
  const transferSize = Math.max(
    bytes.transferSize || 0,
    bytes.encodedBodySize || 0,
    bytes.decodedBodySize || 0,
    bytes.jsonLength || 0
  );

  const icwCheck = fitsInICW({
    transferSize,
    assumedICWSegments,
    mssBytes,
  });

  // Build metrics
  const metrics: Metrics = {
    scenario: 'bff',
    timings: {
      ttfbMs: timings.ttfbMs,
      fetchMs: timings.fetchMs,
      parseMs: timings.parseMs,
      cacheWriteMs: Math.round(cacheWriteMs * 100) / 100,
      cacheReadMs: Math.round(cacheReadMs * 100) / 100,
    },
    bytes: {
      transferSize: bytes.transferSize,
      encodedBodySize: bytes.encodedBodySize,
      decodedBodySize: bytes.decodedBodySize,
      jsonLength: bytes.jsonLength,
    },
    network: {
      rttEstimateMs: Math.round(rttEstimateMs * 100) / 100,
      assumedICWSegments,
      mssBytes,
      fitsInICW: icwCheck.fits,
      excessBytes: icwCheck.excessBytes,
    },
    timestamp: Date.now(),
  };

  // Post metrics to server
  await postMetrics('bff', metrics.timings, metrics.bytes, metrics.network);

  return {
    distribution: data.distribution,
    metrics,
  };
}
