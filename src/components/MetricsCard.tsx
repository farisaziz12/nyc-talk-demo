import type { Metrics } from '../lib/metrics/types';
import { formatBytes } from '../lib/network/icw';

interface MetricsCardProps {
  title: string;
  metrics: Metrics | null;
  loading?: boolean;
  colorScheme?: 'purple' | 'green';
}

export default function MetricsCard({ title, metrics, loading, colorScheme = 'purple' }: MetricsCardProps) {
  const colors = {
    purple: {
      border: 'border-purple-200 dark:border-purple-800',
      bg: 'bg-purple-50 dark:bg-purple-900/20',
      text: 'text-purple-700 dark:text-purple-300',
      badge: 'bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200',
    },
    green: {
      border: 'border-green-200 dark:border-green-800',
      bg: 'bg-green-50 dark:bg-green-900/20',
      text: 'text-green-700 dark:text-green-300',
      badge: 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200',
    },
  };

  const scheme = colors[colorScheme];

  if (loading) {
    return (
      <div className={`bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4 sm:p-6 border-2 ${scheme.border}`}>
        <h3 className="text-lg sm:text-xl font-bold mb-4">{title}</h3>
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-5/6"></div>
        </div>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className={`bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4 sm:p-6 border-2 ${scheme.border}`}>
        <h3 className="text-lg sm:text-xl font-bold mb-4">{title}</h3>
        <div className={`${scheme.bg} rounded-lg p-6 text-center`}>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
            Click the button above to run this scenario and see performance metrics
          </p>
        </div>
      </div>
    );
  }

  const { timings, bytes, network } = metrics;

  // Calculate total time
  const totalTime = timings.fetchMs + timings.parseMs + timings.cacheWriteMs;

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4 sm:p-6 border-2 ${scheme.border}`}>
      <h3 className="text-lg sm:text-xl font-bold mb-4">{title}</h3>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 mb-6">
        <SummaryCard
          label="Total Time"
          value={`${totalTime.toFixed(0)}ms`}
          colorScheme={colorScheme}
          tooltip="Total time for fetch + parse + cache write"
        />
        <SummaryCard
          label="Payload Size"
          value={formatBytes(bytes.jsonLength || 0)}
          colorScheme={colorScheme}
          tooltip="Size of JSON payload received"
        />
      </div>

      {/* Timing Breakdown */}
      <div className="mb-6">
        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center">
          <span className="mr-2">⏱️</span>
          Timing Breakdown
        </h4>
        <div className="space-y-2">
          <TimingBar
            label="Fetch"
            value={timings.fetchMs}
            total={totalTime}
            tooltip="Time to download all data from server"
          />
          <TimingBar
            label="Parse JSON"
            value={timings.parseMs}
            total={totalTime}
            tooltip="Time to parse JSON into JavaScript objects"
          />
          <TimingBar
            label="Cache Write"
            value={timings.cacheWriteMs}
            total={totalTime}
            tooltip="Time to serialize and write to localStorage"
          />
          <MetricRow
            label="Cache Read"
            value={`${timings.cacheReadMs.toFixed(2)} ms`}
            small
            tooltip="Time to read and deserialize from localStorage"
          />
        </div>
      </div>

      {/* Network Analysis */}
      <div className="mb-6">
        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center">
          <span className="mr-2">🌐</span>
          Network Analysis
        </h4>
        <div className="space-y-2">
          <MetricRow label="RTT" value={`${network.rttEstimateMs.toFixed(0)} ms`} tooltip="Round-trip time to server" />
          <MetricRow
            label="ICW Limit"
            value={formatBytes(network.assumedICWSegments * network.mssBytes)}
            tooltip="Initial Congestion Window size (10 segments × 1460 bytes)"
          />
          <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 flex items-center">
                Fits in ICW
                <InfoTooltip text="If payload fits in ICW, it can be sent in one round-trip. Otherwise requires extra RTTs." />
              </span>
              <ICWBadge fits={network.fitsInICW} />
            </div>
            {!network.fitsInICW && network.excessBytes > 0 && (
              <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
                ⚠️ {formatBytes(network.excessBytes)} excess requires {Math.ceil(network.excessBytes / (network.assumedICWSegments * network.mssBytes))} extra RTT{Math.ceil(network.excessBytes / (network.assumedICWSegments * network.mssBytes)) > 1 ? 's' : ''}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Payload Details */}
      <details className="group">
        <summary className="cursor-pointer text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 flex items-center">
          <span className="mr-2 group-open:rotate-90 transition-transform">▶</span>
          Advanced Payload Details
        </summary>
        <div className="mt-3 space-y-1 pl-4 text-xs sm:text-sm">
          {bytes.transferSize !== undefined && (
            <MetricRow label="Transfer Size" value={formatBytes(bytes.transferSize)} small />
          )}
          {bytes.encodedBodySize !== undefined && (
            <MetricRow label="Encoded (compressed)" value={formatBytes(bytes.encodedBodySize)} small />
          )}
          {bytes.decodedBodySize !== undefined && (
            <MetricRow label="Decoded (uncompressed)" value={formatBytes(bytes.decodedBodySize)} small />
          )}
          <MetricRow label="JSON Length" value={formatBytes(bytes.jsonLength || 0)} small />
        </div>
      </details>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  colorScheme,
  tooltip,
}: {
  label: string;
  value: string;
  colorScheme: 'purple' | 'green';
  tooltip?: string;
}) {
  const colors = {
    purple: 'bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800',
    green: 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800',
  };

  return (
    <div className={`${colors[colorScheme]} rounded-lg p-3 border`}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-gray-600 dark:text-gray-400">{label}</span>
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
      <div className="text-lg sm:text-xl font-bold text-gray-900 dark:text-gray-100">{value}</div>
    </div>
  );
}

function TimingBar({ label, value, total, tooltip }: { label: string; value: number; total: number; tooltip?: string }) {
  const percentage = total > 0 ? (value / total) * 100 : 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center">
          <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">{label}</span>
          {tooltip && <InfoTooltip text={tooltip} />}
        </div>
        <span className="text-xs sm:text-sm font-mono font-semibold text-gray-900 dark:text-gray-100">
          {value.toFixed(2)} ms
        </span>
      </div>
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
        <div
          className="bg-blue-500 dark:bg-blue-600 h-2 rounded-full transition-all duration-500"
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>
    </div>
  );
}

function MetricRow({
  label,
  value,
  small,
  tooltip,
}: {
  label: string;
  value: React.ReactNode;
  small?: boolean;
  tooltip?: string;
}) {
  const textSize = small ? 'text-xs' : 'text-sm';

  return (
    <div className={`flex justify-between items-center ${textSize}`}>
      <div className="flex items-center">
        <span className="text-gray-600 dark:text-gray-400">{label}</span>
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
      <span className="font-mono font-semibold text-gray-900 dark:text-gray-100">{value}</span>
    </div>
  );
}

function ICWBadge({ fits }: { fits: boolean }) {
  if (fits) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
        ✓ Yes
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
      ✗ No
    </span>
  );
}

function InfoTooltip({ text }: { text: string }) {
  return (
    <div className="group relative inline-block ml-1">
      <span className="cursor-help text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-xs">
        ⓘ
      </span>
      <div className="invisible group-hover:visible absolute z-10 w-48 sm:w-64 p-2 text-xs text-white bg-gray-900 rounded-lg shadow-lg bottom-full left-1/2 transform -translate-x-1/2 mb-2">
        {text}
        <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
      </div>
    </div>
  );
}
