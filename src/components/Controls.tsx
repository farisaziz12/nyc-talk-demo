interface ControlsProps {
  assumedICWSegments: number;
  setAssumedICWSegments: (value: number) => void;
  mssBytes: number;
  setMssBytes: (value: number) => void;
  delayMs: number;
  setDelayMs: (value: number) => void;
  jitter: boolean;
  setJitter: (value: boolean) => void;
  bloat: boolean;
  setBloat: (value: boolean) => void;
  distributionMode: 'month' | 'day';
  setDistributionMode: (value: 'month' | 'day') => void;
  onRunRaw: () => void;
  onRunBff: () => void;
  onResetCaches: () => void;
  rawLoading: boolean;
  bffLoading: boolean;
}

export default function Controls({
  assumedICWSegments,
  setAssumedICWSegments,
  mssBytes,
  setMssBytes,
  delayMs,
  setDelayMs,
  jitter,
  setJitter,
  bloat,
  setBloat,
  distributionMode,
  setDistributionMode,
  onRunRaw,
  onRunBff,
  onResetCaches,
  rawLoading,
  bffLoading,
}: ControlsProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 mb-6">
      <h2 className="text-xl font-bold mb-4">Controls</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {/* ICW Segments */}
        <div>
          <label htmlFor="icw-segments" className="block text-sm font-medium mb-1">
            ICW Segments
          </label>
          <input
            id="icw-segments"
            type="number"
            min="1"
            max="100"
            value={assumedICWSegments}
            onChange={(e) => setAssumedICWSegments(parseInt(e.target.value, 10))}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
          />
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Default: 10 (RFC 6928)</p>
        </div>

        {/* MSS Bytes */}
        <div>
          <label htmlFor="mss-bytes" className="block text-sm font-medium mb-1">
            MSS (bytes)
          </label>
          <input
            id="mss-bytes"
            type="number"
            min="500"
            max="9000"
            value={mssBytes}
            onChange={(e) => setMssBytes(parseInt(e.target.value, 10))}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
          />
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Default: 1460</p>
        </div>

        {/* Delay */}
        <div>
          <label htmlFor="delay-ms" className="block text-sm font-medium mb-1">
            Delay (ms)
          </label>
          <input
            id="delay-ms"
            type="number"
            min="0"
            max="5000"
            step="50"
            value={delayMs}
            onChange={(e) => setDelayMs(parseInt(e.target.value, 10))}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
          />
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Artificial API delay</p>
        </div>
      </div>

      {/* Checkboxes */}
      <div className="flex flex-wrap gap-4 mb-6">
        <label className="flex items-center space-x-2 cursor-pointer">
          <input
            type="checkbox"
            checked={jitter}
            onChange={(e) => setJitter(e.target.checked)}
            className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
          />
          <span className="text-sm">Jitter (±25% delay variation)</span>
        </label>

        <label className="flex items-center space-x-2 cursor-pointer">
          <input
            type="checkbox"
            checked={bloat}
            onChange={(e) => setBloat(e.target.checked)}
            className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
          />
          <span className="text-sm">Bloat (include extra data)</span>
        </label>
      </div>

      {/* Distribution Mode */}
      <div className="mb-6">
        <label className="block text-sm font-medium mb-2">Distribution View</label>
        <div className="flex gap-2">
          <button
            onClick={() => setDistributionMode('month')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              distributionMode === 'month'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            By Month
          </button>
          <button
            onClick={() => setDistributionMode('day')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              distributionMode === 'day'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            By Day
          </button>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={onRunRaw}
          disabled={rawLoading}
          className="px-6 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-400 text-white rounded-md font-medium transition-colors"
        >
          {rawLoading ? 'Running...' : 'Run Raw'}
        </button>

        <button
          onClick={onRunBff}
          disabled={bffLoading}
          className="px-6 py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white rounded-md font-medium transition-colors"
        >
          {bffLoading ? 'Running...' : 'Run BFF'}
        </button>

        <button
          onClick={onResetCaches}
          disabled={rawLoading || bffLoading}
          className="px-6 py-2 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-400 text-white rounded-md font-medium transition-colors"
        >
          Reset Caches
        </button>
      </div>
    </div>
  );
}
