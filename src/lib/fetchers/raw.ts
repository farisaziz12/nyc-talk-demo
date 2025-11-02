import type { Distribution, UpstreamResponse, Metrics } from '../metrics/types';
import { measuredFetch, postMetrics, getRTTEstimate } from '../metrics/perf';
import { fitsInICW } from '../network/icw';
import { MeasuredPersister } from '../query/persistence';

export interface RawFetchParams {
  bloat?: boolean;
  delayMs?: number;
  jitter?: boolean;
  seed?: string;
  limit?: number;
  assumedICWSegments: number;
  mssBytes: number;
  persister?: MeasuredPersister;
}

export interface RawFetchResult {
  distribution: Distribution;
  metrics: Metrics;
}

/**
 * Raw Mode Fetcher
 *
 * Fetches 5 pages from the upstream API in parallel,
 * aggregates birthdays client-side, and collects metrics.
 */
export async function fetchRaw(params: RawFetchParams): Promise<RawFetchResult> {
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

  const pages = [1, 2, 3, 4, 5];

  // Estimate RTT first
  const rttEstimateMs = await getRTTEstimate();

  // Fetch all pages in parallel
  const startTime = performance.now();
  const results = await Promise.all(
    pages.map((page) => {
      const url = new URL('/api/upstream', window.location.origin);
      url.searchParams.set('page', page.toString());
      url.searchParams.set('limit', limit.toString());
      url.searchParams.set('bloat', bloat ? '1' : '0');
      url.searchParams.set('delayMs', delayMs.toString());
      url.searchParams.set('jitter', jitter ? '1' : '0');
      url.searchParams.set('seed', seed);

      return measuredFetch<UpstreamResponse>(url.toString());
    })
  );
  const endTime = performance.now();

  // Aggregate timings and bytes
  let totalTtfbMs = 0;
  let totalFetchMs = endTime - startTime;
  let totalParseMs = 0;
  let totalTransferSize = 0;
  let totalEncodedBodySize = 0;
  let totalDecodedBodySize = 0;
  let totalJsonLength = 0;

  results.forEach((result) => {
    totalTtfbMs += result.timings.ttfbMs;
    totalParseMs += result.timings.parseMs;
    totalTransferSize += result.bytes.transferSize || 0;
    totalEncodedBodySize += result.bytes.encodedBodySize || 0;
    totalDecodedBodySize += result.bytes.decodedBodySize || 0;
    totalJsonLength += result.bytes.jsonLength || 0;
  });

  // Average TTFB across requests
  const avgTtfbMs = totalTtfbMs / results.length;

  // Flatten all users
  const allUsers = results.flatMap((r) => r.data.users);

  // Aggregate birthdays
  const distribution: Distribution = {
    byMonth: new Array(12).fill(0),
    byDay: new Array(31).fill(0),
  };

  allUsers.forEach((user) => {
    const dob = new Date(user.dateOfBirth);
    const month = dob.getMonth(); // 0-11
    const day = dob.getDate(); // 1-31

    distribution.byMonth[month] += 1;
    if (day >= 1 && day <= 31) {
      distribution.byDay[day - 1] += 1;
    }
  });

  // Measure cache write/read by actually serializing the result
  let cacheWriteMs = 0;
  let cacheReadMs = 0;

  // Test cache write: stringify the full response data
  const cacheWriteStart = performance.now();
  const cacheData = JSON.stringify({ distribution, users: allUsers.slice(0, 100) }); // Sample for size
  const stringifyEnd = performance.now();
  const stringifyMs = stringifyEnd - cacheWriteStart;

  // Simulate localStorage write
  try {
    const testKey = 'test-cache-raw';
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

  // Check ICW fit - use per-request average, not total
  const avgTransferSize = totalTransferSize / results.length;
  const avgJsonLength = totalJsonLength / results.length;

  // Use the largest single request size for ICW check
  const maxSingleRequestSize = Math.max(avgTransferSize, avgJsonLength);

  const icwCheck = fitsInICW({
    transferSize: maxSingleRequestSize,
    assumedICWSegments,
    mssBytes,
  });

  // Build metrics
  const metrics: Metrics = {
    scenario: 'raw',
    timings: {
      ttfbMs: Math.round(avgTtfbMs * 100) / 100,
      fetchMs: Math.round(totalFetchMs * 100) / 100,
      parseMs: Math.round(totalParseMs * 100) / 100,
      cacheWriteMs: Math.round(cacheWriteMs * 100) / 100,
      cacheReadMs: Math.round(cacheReadMs * 100) / 100,
    },
    bytes: {
      transferSize: totalTransferSize || undefined,
      encodedBodySize: totalEncodedBodySize || undefined,
      decodedBodySize: totalDecodedBodySize || undefined,
      jsonLength: totalJsonLength,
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
  await postMetrics('raw', metrics.timings, metrics.bytes, metrics.network);

  return {
    distribution,
    metrics,
  };
}
