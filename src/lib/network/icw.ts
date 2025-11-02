import type { ICWCheckParams, ICWCheckResult } from '../metrics/types';

/**
 * Check if a payload fits within the Initial Congestion Window (ICW).
 *
 * The ICW is the amount of data a server can send before receiving an ACK.
 * Modern servers typically start with 10 TCP segments (RFC 6928).
 *
 * This is a simplified estimation:
 * - ICW size = assumedICWSegments × mssBytes
 * - MSS (Maximum Segment Size) is typically 1460 bytes (1500 MTU - 40 bytes for headers)
 *
 * If your payload doesn't fit in the ICW, the server must wait for an RTT
 * before sending more data, adding latency.
 *
 * @param params - Transfer size and ICW parameters
 * @returns Whether the payload fits and how much excess data there is
 */
export function fitsInICW(params: ICWCheckParams): ICWCheckResult {
  const { transferSize, assumedICWSegments, mssBytes } = params;

  const icwBytes = assumedICWSegments * mssBytes;
  const fits = transferSize <= icwBytes;
  const excessBytes = fits ? 0 : transferSize - icwBytes;

  return {
    fits,
    excessBytes,
  };
}

/**
 * Format bytes to human-readable string
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

/**
 * Estimate RTT from navigator.connection or by pinging a fast endpoint
 */
export async function estimateRTT(pingEndpoint: string = '/api/ping'): Promise<number> {
  // Try to use native connection API first
  const connection = (navigator as any).connection;
  if (connection?.rtt && connection.rtt > 0) {
    return connection.rtt;
  }

  // Fall back to manual ping measurement
  const measurements: number[] = [];
  const numPings = 5;

  for (let i = 0; i < numPings; i++) {
    const start = performance.now();
    try {
      await fetch(pingEndpoint, { cache: 'no-store' });
      const end = performance.now();
      measurements.push(end - start);
    } catch {
      // Ignore failed pings
    }
  }

  if (measurements.length === 0) {
    // Default fallback RTT
    return 50;
  }

  // Return median
  measurements.sort((a, b) => a - b);
  const mid = Math.floor(measurements.length / 2);
  return measurements.length % 2 === 0
    ? (measurements[mid - 1] + measurements[mid]) / 2
    : measurements[mid];
}
