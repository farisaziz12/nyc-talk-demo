import type { NextApiRequest, NextApiResponse } from 'next';
import type { BffResponse, UpstreamResponse, Distribution } from '../../lib/metrics/types';

/**
 * BFF (Backend for Frontend) endpoint
 *
 * Fetches data from the upstream API (5 pages in parallel),
 * aggregates birthdays into distribution, and returns a slim payload.
 *
 * Query params (forwarded to upstream):
 * - bloat: 0 or 1 (default 1)
 * - delayMs: artificial delay (default 0)
 * - jitter: 0 or 1 (default 0)
 * - seed: seed string (default "talk")
 * - limit: users per page (default 1000)
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<BffResponse>
) {
  const {
    bloat = '1',
    delayMs = '0',
    jitter = '0',
    seed = 'talk',
    limit = '1000',
  } = req.query;

  const pages = [1, 2, 3, 4, 5];
  const baseUrl = `${getBaseUrl(req)}/api/upstream`;

  const startTime = performance.now();
  let totalUpstreamBytes = 0;

  // Fetch all pages in parallel
  const responses = await Promise.all(
    pages.map(async (page) => {
      const url = new URL(baseUrl);
      url.searchParams.set('page', page.toString());
      url.searchParams.set('limit', limit as string);
      url.searchParams.set('bloat', bloat as string);
      url.searchParams.set('delayMs', delayMs as string);
      url.searchParams.set('jitter', jitter as string);
      url.searchParams.set('seed', seed as string);

      const response = await fetch(url.toString());
      const payloadBytes = parseInt(response.headers.get('X-Payload-Bytes') || '0', 10);
      totalUpstreamBytes += payloadBytes;

      const data: UpstreamResponse = await response.json();
      return data.users;
    })
  );

  const endTime = performance.now();
  const upstreamTimeMs = endTime - startTime;

  // Flatten all users
  const allUsers = responses.flat();

  // Aggregate birthdays by month and day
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

  const response: BffResponse = {
    meta: {
      totalUsers: allUsers.length,
      pages: pages.length,
      upstreamBytes: totalUpstreamBytes,
      upstreamTimeMs: Math.round(upstreamTimeMs),
    },
    distribution,
  };

  const jsonStr = JSON.stringify(response);
  const aggregatedBytes = Buffer.byteLength(jsonStr, 'utf8');

  // Set headers
  res.setHeader('X-Upstream-Bytes', totalUpstreamBytes.toString());
  res.setHeader('X-Aggregated-Bytes', aggregatedBytes.toString());
  res.setHeader('Server-Timing', `upstream;dur=${Math.round(upstreamTimeMs)}`);
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.setHeader('ETag', `"${generateETag(jsonStr)}"`);
  res.setHeader('Content-Type', 'application/json');

  res.status(200).json(response);
}

/**
 * Get base URL from request
 */
function getBaseUrl(req: NextApiRequest): string {
  const protocol = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return `${protocol}://${host}`;
}

/**
 * Simple ETag generation
 */
function generateETag(content: string): string {
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}
