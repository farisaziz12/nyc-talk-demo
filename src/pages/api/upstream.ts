import type { NextApiRequest, NextApiResponse } from 'next';
import { generateUsers } from '../../lib/data/generateUsers';
import type { UpstreamResponse } from '../../lib/metrics/types';

/**
 * Upstream API endpoint - simulates a bloated external API
 *
 * Query params:
 * - page: 1-5 (default 1)
 * - limit: number of users per page (default 1000)
 * - bloat: 0 or 1 (default 1) - whether to include bloat fields
 * - delayMs: artificial delay in milliseconds (default 0)
 * - jitter: 0 or 1 (default 0) - adds random delay variation
 * - seed: seed string for deterministic generation (default "talk")
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<UpstreamResponse>
) {
  const {
    page = '1',
    limit = '1000',
    bloat = '1',
    delayMs = '0',
    jitter = '0',
    seed = 'talk',
  } = req.query;

  const pageNum = Math.max(1, Math.min(5, parseInt(page as string, 10)));
  const limitNum = Math.max(1, Math.min(2000, parseInt(limit as string, 10)));
  const bloatEnabled = bloat === '1';
  const delayMsNum = Math.max(0, parseInt(delayMs as string, 10));
  const jitterEnabled = jitter === '1';
  const seedStr = seed as string;

  // Add artificial delay if requested
  if (delayMsNum > 0) {
    let actualDelay = delayMsNum;
    if (jitterEnabled) {
      // Add random jitter: ± 25% of delayMs
      const jitterAmount = delayMsNum * 0.25;
      actualDelay = delayMsNum + (Math.random() * 2 - 1) * jitterAmount;
    }
    await new Promise((resolve) => setTimeout(resolve, actualDelay));
  }

  // Generate users
  const users = generateUsers({
    page: pageNum,
    limit: limitNum,
    bloat: bloatEnabled,
    seedBase: seedStr,
  });

  const response: UpstreamResponse = { users };
  const jsonStr = JSON.stringify(response);
  const payloadBytes = Buffer.byteLength(jsonStr, 'utf8');

  // Set headers
  res.setHeader('X-Users-Count', users.length.toString());
  res.setHeader('X-Payload-Bytes', payloadBytes.toString());
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');

  res.status(200).json(response);
}
