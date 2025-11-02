import type { Timings, Bytes } from './types';
import { estimateRTT } from '../network/icw';

export interface FetchResult<T> {
  data: T;
  timings: {
    ttfbMs: number;
    fetchMs: number;
    parseMs: number;
  };
  bytes: Bytes;
}

/**
 * Wrapped fetch that captures performance metrics
 */
export async function measuredFetch<T>(url: string, init?: RequestInit): Promise<FetchResult<T>> {
  const fetchStartTime = performance.now();

  // Make the request
  const response = await fetch(url, init);

  const ttfbTime = performance.now();
  const ttfbMs = ttfbTime - fetchStartTime;

  // Get response text first to measure parse separately
  const textStartTime = performance.now();
  const text = await response.text();
  const textEndTime = performance.now();

  // Parse JSON and measure
  const parseStartTime = performance.now();
  const data = JSON.parse(text) as T;
  const parseEndTime = performance.now();

  const fetchMs = textEndTime - fetchStartTime;
  const parseMs = parseEndTime - parseStartTime;

  // Try to get resource timing info
  const resourceTiming = getResourceTiming(url);

  const bytes: Bytes = {
    jsonLength: text.length,
    transferSize: resourceTiming?.transferSize,
    encodedBodySize: resourceTiming?.encodedBodySize,
    decodedBodySize: resourceTiming?.decodedBodySize,
  };

  return {
    data,
    timings: {
      ttfbMs: Math.round(ttfbMs * 100) / 100,
      fetchMs: Math.round(fetchMs * 100) / 100,
      parseMs: Math.round(parseMs * 100) / 100,
    },
    bytes,
  };
}

/**
 * Measure JSON parse time
 */
export function measuredParse<T>(jsonString: string): { data: T; parseMs: number } {
  const start = performance.now();
  const data = JSON.parse(jsonString) as T;
  const end = performance.now();

  return {
    data,
    parseMs: Math.round((end - start) * 100) / 100,
  };
}

/**
 * Measure JSON stringify time
 */
export function measuredStringify(data: any): { json: string; stringifyMs: number } {
  const start = performance.now();
  const json = JSON.stringify(data);
  const end = performance.now();

  return {
    json,
    stringifyMs: Math.round((end - start) * 100) / 100,
  };
}

/**
 * Measure localStorage write
 */
export function measuredLocalStorageWrite(key: string, value: string): number {
  const start = performance.now();
  localStorage.setItem(key, value);
  const end = performance.now();
  return Math.round((end - start) * 100) / 100;
}

/**
 * Measure localStorage read
 */
export function measuredLocalStorageRead(key: string): { value: string | null; readMs: number } {
  const start = performance.now();
  const value = localStorage.getItem(key);
  const end = performance.now();
  return {
    value,
    readMs: Math.round((end - start) * 100) / 100,
  };
}

/**
 * Get PerformanceResourceTiming for a URL
 */
function getResourceTiming(url: string): PerformanceResourceTiming | undefined {
  if (typeof performance === 'undefined' || !performance.getEntriesByType) {
    return undefined;
  }

  const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];

  // Find the most recent entry matching this URL
  for (let i = entries.length - 1; i >= 0; i--) {
    if (entries[i].name.includes(url)) {
      return entries[i];
    }
  }

  return undefined;
}

/**
 * Estimate RTT using either navigator.connection or ping test
 */
export async function getRTTEstimate(): Promise<number> {
  return await estimateRTT('/api/ping');
}

/**
 * Post metrics to the server
 */
export async function postMetrics(
  scenario: 'raw' | 'bff',
  timings: Timings,
  bytes: Bytes,
  network: {
    rttEstimateMs: number;
    assumedICWSegments: number;
    mssBytes: number;
    fitsInICW: boolean;
    excessBytes: number;
  }
): Promise<void> {
  try {
    await fetch('/api/metrics', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        scenario,
        timings,
        bytes,
        network,
        timestamp: Date.now(),
      }),
    });
  } catch (error) {
    console.error('Failed to post metrics:', error);
  }
}
