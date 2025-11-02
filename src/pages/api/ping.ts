import type { NextApiRequest, NextApiResponse } from 'next';
import type { PingResponse } from '../../lib/metrics/types';

/**
 * Ping endpoint for RTT measurement
 *
 * Returns a tiny, fast response with current timestamp.
 * Used to estimate Round-Trip Time (RTT).
 */
export default function handler(
  req: NextApiRequest,
  res: NextApiResponse<PingResponse>
) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');

  res.status(200).json({
    ok: true,
    ts: Date.now(),
  });
}
