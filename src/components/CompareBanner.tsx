import type { Metrics } from '../lib/metrics/types';
import { formatBytes } from '../lib/network/icw';

interface CompareBannerProps {
  rawMetrics: Metrics | null;
  bffMetrics: Metrics | null;
}

export default function CompareBanner({ rawMetrics, bffMetrics }: CompareBannerProps) {
  if (!rawMetrics || !bffMetrics) {
    return (
      <div className="bg-gradient-to-r from-purple-50 to-green-50 dark:from-purple-900/20 dark:to-green-900/20 rounded-xl shadow-lg p-4 sm:p-6 mb-6 border border-gray-200 dark:border-gray-700">
        <div className="text-center">
          <h2 className="text-lg sm:text-xl font-bold mb-2 text-gray-900 dark:text-gray-100">
            📊 Performance Comparison
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Run both Raw and BFF modes to see the comparison
          </p>
        </div>
      </div>
    );
  }

  // Calculate improvements (Raw → BFF)
  const rawTotalTime = rawMetrics.timings.fetchMs + rawMetrics.timings.parseMs + rawMetrics.timings.cacheWriteMs;
  const bffTotalTime = bffMetrics.timings.fetchMs + bffMetrics.timings.parseMs + bffMetrics.timings.cacheWriteMs;

  const timeImprovement = calculateImprovement(rawTotalTime, bffTotalTime);
  const parseImprovement = calculateImprovement(rawMetrics.timings.parseMs, bffMetrics.timings.parseMs);
  const cacheImprovement = calculateImprovement(rawMetrics.timings.cacheWriteMs, bffMetrics.timings.cacheWriteMs);

  const rawBytes = rawMetrics.bytes.jsonLength || 0;
  const bffBytes = bffMetrics.bytes.jsonLength || 0;
  const bytesImprovement = calculateImprovement(rawBytes, bffBytes);

  const rawRtts = rawMetrics.network.fitsInICW ? 1 : 1 + Math.ceil(rawMetrics.network.excessBytes / (rawMetrics.network.assumedICWSegments * rawMetrics.network.mssBytes));
  const bffRtts = bffMetrics.network.fitsInICW ? 1 : 1 + Math.ceil(bffMetrics.network.excessBytes / (bffMetrics.network.assumedICWSegments * bffMetrics.network.mssBytes));

  const isSignificantWin = timeImprovement > 50 && bytesImprovement > 90;

  return (
    <div className="bg-gradient-to-r from-purple-50 to-green-50 dark:from-purple-900/20 dark:to-green-900/20 rounded-xl shadow-lg p-4 sm:p-6 mb-6 border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <h2 className="text-lg sm:text-2xl font-bold flex items-center text-gray-900 dark:text-gray-100">
          <span className="mr-2">📊</span>
          BFF vs Raw Comparison
        </h2>
        {isSignificantWin && (
          <span className="px-3 py-1 bg-green-500 text-white text-xs sm:text-sm font-semibold rounded-full">
            🎉 Significant Win!
          </span>
        )}
      </div>

      {/* Key Insight */}
      <div className="bg-white dark:bg-gray-800 rounded-lg p-4 mb-4 border-l-4 border-green-500">
        <p className="text-sm sm:text-base font-medium text-gray-900 dark:text-gray-100">
          <span className="text-green-600 dark:text-green-400 font-bold">BFF Mode</span> is{' '}
          <span className="font-bold text-green-600 dark:text-green-400">{timeImprovement.toFixed(0)}% faster</span> and uses{' '}
          <span className="font-bold text-green-600 dark:text-green-400">{bytesImprovement.toFixed(0)}% less data</span> than Raw Mode
        </p>
      </div>

      {/* Main Comparison Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4">
        <ComparisonCard
          title="Total Time"
          rawValue={`${rawTotalTime.toFixed(0)}ms`}
          bffValue={`${bffTotalTime.toFixed(0)}ms`}
          improvement={timeImprovement}
          description="Fetch + Parse + Cache"
        />
        <ComparisonCard
          title="Payload Size"
          rawValue={formatBytes(rawBytes)}
          bffValue={formatBytes(bffBytes)}
          improvement={bytesImprovement}
          description="JSON size transferred"
        />
        <ComparisonCard
          title="Parse Time"
          rawValue={`${rawMetrics.timings.parseMs.toFixed(0)}ms`}
          bffValue={`${bffMetrics.timings.parseMs.toFixed(0)}ms`}
          improvement={parseImprovement}
          description="JSON.parse() duration"
        />
        <ComparisonCard
          title="Cache Write"
          rawValue={`${rawMetrics.timings.cacheWriteMs.toFixed(0)}ms`}
          bffValue={`${bffMetrics.timings.cacheWriteMs.toFixed(0)}ms`}
          improvement={cacheImprovement}
          description="localStorage write"
        />
      </div>

      {/* Network Impact */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        <NetworkComparison
          title="Raw Mode Network"
          fits={rawMetrics.network.fitsInICW}
          rtts={rawRtts}
          excessBytes={rawMetrics.network.excessBytes}
          color="purple"
        />
        <NetworkComparison
          title="BFF Mode Network"
          fits={bffMetrics.network.fitsInICW}
          rtts={bffRtts}
          excessBytes={bffMetrics.network.excessBytes}
          color="green"
        />
      </div>

      {/* Why BFF Wins */}
      <details className="mt-4">
        <summary className="cursor-pointer text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100">
          💡 Why does BFF win?
        </summary>
        <div className="mt-3 text-xs sm:text-sm text-gray-600 dark:text-gray-400 space-y-2 pl-4">
          <p>• <strong>Server-side aggregation:</strong> BFF processes data server-side, sending only what's needed</p>
          <p>• <strong>Single request:</strong> One HTTP request instead of 5 reduces network overhead</p>
          <p>• <strong>Smaller payload:</strong> Less data to transfer, parse, and cache</p>
          <p>• <strong>ICW friendly:</strong> Smaller payloads fit in the Initial Congestion Window, avoiding extra RTTs</p>
          <p>• <strong>Faster parse:</strong> Less JSON to parse means faster JavaScript execution</p>
          <p>• <strong>Efficient caching:</strong> Smaller data writes to localStorage faster</p>
        </div>
      </details>
    </div>
  );
}

function ComparisonCard({
  title,
  rawValue,
  bffValue,
  improvement,
  description,
}: {
  title: string;
  rawValue: string;
  bffValue: string;
  improvement: number;
  description: string;
}) {
  const isImprovement = improvement > 0;
  const isDegradation = improvement < 0;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-3 sm:p-4 shadow border border-gray-200 dark:border-gray-700">
      <h3 className="text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">{title}</h3>
      <div className="space-y-1 mb-2">
        <div className="flex items-center justify-between text-xs sm:text-sm">
          <span className="text-purple-600 dark:text-purple-400 font-medium">Raw:</span>
          <span className="font-mono font-bold text-gray-900 dark:text-gray-100">{rawValue}</span>
        </div>
        <div className="flex items-center justify-between text-xs sm:text-sm">
          <span className="text-green-600 dark:text-green-400 font-medium">BFF:</span>
          <span className="font-mono font-bold text-gray-900 dark:text-gray-100">{bffValue}</span>
        </div>
      </div>
      <div className={`flex items-center justify-between pt-2 border-t border-gray-200 dark:border-gray-700`}>
        <span className="text-xs text-gray-500 dark:text-gray-400">{description}</span>
        <ImprovementBadge improvement={improvement} />
      </div>
    </div>
  );
}

function ImprovementBadge({ improvement }: { improvement: number }) {
  const isImprovement = improvement > 0;
  const isDegradation = improvement < 0;

  if (Math.abs(improvement) < 1) {
    return <span className="text-xs text-gray-500">~same</span>;
  }

  return (
    <span
      className={`text-xs font-bold ${
        isImprovement
          ? 'text-green-600 dark:text-green-400'
          : isDegradation
          ? 'text-red-600 dark:text-red-400'
          : 'text-gray-600 dark:text-gray-400'
      }`}
    >
      {improvement > 0 ? '↓' : '↑'} {Math.abs(improvement).toFixed(0)}%
    </span>
  );
}

function NetworkComparison({
  title,
  fits,
  rtts,
  excessBytes,
  color,
}: {
  title: string;
  fits: boolean;
  rtts: number;
  excessBytes: number;
  color: 'purple' | 'green';
}) {
  const colors = {
    purple: 'border-purple-200 dark:border-purple-700 bg-purple-50 dark:bg-purple-900/10',
    green: 'border-green-200 dark:border-green-700 bg-green-50 dark:bg-green-900/10',
  };

  return (
    <div className={`${colors[color]} rounded-lg p-3 sm:p-4 border`}>
      <h3 className="text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">{title}</h3>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">ICW Fit:</span>
          {fits ? (
            <span className="text-xs font-semibold text-green-600 dark:text-green-400">✓ Yes</span>
          ) : (
            <span className="text-xs font-semibold text-red-600 dark:text-red-400">✗ No</span>
          )}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">RTTs Needed:</span>
          <span className="text-xs sm:text-sm font-mono font-bold text-gray-900 dark:text-gray-100">{rtts}</span>
        </div>
        {!fits && excessBytes > 0 && (
          <p className="text-xs text-orange-600 dark:text-orange-400 pt-1 border-t border-gray-200 dark:border-gray-700">
            ⚠️ {formatBytes(excessBytes)} excess data
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Calculate percentage improvement (positive = better with BFF)
 */
function calculateImprovement(rawValue: number, bffValue: number): number {
  if (rawValue === 0) return 0;
  return ((rawValue - bffValue) / rawValue) * 100;
}
