import type { NextApiRequest, NextApiResponse } from 'next';
import type { Metrics, MetricsResponse } from '../../lib/metrics/types';

// In-memory store for metrics (last 20 entries)
const metricsStore: Metrics[] = [];
const MAX_METRICS = 20;

/**
 * Metrics API endpoint
 *
 * POST: Accept client-posted metrics and store in memory
 * GET: Return recent metrics
 */
export default function handler(
  req: NextApiRequest,
  res: NextApiResponse<MetricsResponse | { success: boolean; message?: string }>
) {
  if (req.method === 'POST') {
    try {
      const metrics = req.body as Metrics;

      // Validate required fields
      if (!metrics.scenario || !metrics.timings || !metrics.bytes || !metrics.network) {
        return res.status(400).json({
          success: false,
          message: 'Invalid metrics data',
        });
      }

      // Add to store
      metricsStore.push(metrics);

      // Keep only last MAX_METRICS entries
      if (metricsStore.length > MAX_METRICS) {
        metricsStore.shift();
      }

      return res.status(200).json({ success: true });
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: 'Failed to parse metrics',
      });
    }
  } else if (req.method === 'GET') {
    return res.status(200).json({
      recent: metricsStore,
    });
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({
      success: false,
      message: `Method ${req.method} Not Allowed`,
    });
  }
}
