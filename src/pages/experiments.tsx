import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { measuredParse, measuredStringify, measuredLocalStorageWrite, measuredLocalStorageRead } from '../lib/metrics/perf';
import { estimateRTT } from '../lib/network/icw';
import { generateUsers } from '../lib/data/generateUsers';

export default function Experiments() {
  const [payloadSize, setPayloadSize] = useState(1000);
  const [parseTime, setParseTime] = useState<number | null>(null);
  const [stringifyTime, setStringifyTime] = useState<number | null>(null);
  const [lsWriteTime, setLsWriteTime] = useState<number | null>(null);
  const [lsReadTime, setLsReadTime] = useState<number | null>(null);
  const [rttMeasurements, setRttMeasurements] = useState<number[]>([]);
  const [rttLoading, setRttLoading] = useState(false);

  const runParseTest = () => {
    // Generate data
    const users = generateUsers({
      page: 1,
      limit: payloadSize,
      bloat: true,
      seedBase: 'test',
    });

    // Stringify it
    const { json, stringifyMs } = measuredStringify(users);
    setStringifyTime(stringifyMs);

    // Parse it
    const { parseMs } = measuredParse(json);
    setParseTime(parseMs);
  };

  const runLocalStorageTest = () => {
    // Generate data
    const users = generateUsers({
      page: 1,
      limit: payloadSize,
      bloat: true,
      seedBase: 'test',
    });

    const json = JSON.stringify(users);
    const testKey = 'perf-test-key';

    // Write
    const writeMs = measuredLocalStorageWrite(testKey, json);
    setLsWriteTime(writeMs);

    // Read
    const { readMs } = measuredLocalStorageRead(testKey);
    setLsReadTime(readMs);

    // Cleanup
    localStorage.removeItem(testKey);
  };

  const runRttTest = async () => {
    setRttLoading(true);
    const measurements: number[] = [];

    for (let i = 0; i < 5; i++) {
      const start = performance.now();
      await fetch('/api/ping', { cache: 'no-store' });
      const end = performance.now();
      measurements.push(end - start);
    }

    setRttMeasurements(measurements);
    setRttLoading(false);
  };

  const avgRtt = rttMeasurements.length > 0
    ? rttMeasurements.reduce((a, b) => a + b, 0) / rttMeasurements.length
    : 0;

  const medianRtt = rttMeasurements.length > 0
    ? (() => {
        const sorted = [...rttMeasurements].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 === 0
          ? (sorted[mid - 1] + sorted[mid]) / 2
          : sorted[mid];
      })()
    : 0;

  return (
    <>
      <Head>
        <title>Micro-Benchmarks - Dark Arts of Caching</title>
        <meta name="description" content="Performance micro-benchmarks" />
      </Head>

      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8 px-4">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <header className="mb-8">
            <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100 mb-2">
              Micro-Benchmarks
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mb-2">
              Measure JSON parse/stringify, localStorage, and RTT performance
            </p>
            <Link
              href="/"
              className="text-blue-600 dark:text-blue-400 hover:underline text-sm"
            >
              ← Back to Dashboard
            </Link>
          </header>

          {/* Payload Size Control */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 mb-6">
            <label htmlFor="payload-size" className="block text-sm font-medium mb-2">
              Number of Users (Payload Size)
            </label>
            <input
              id="payload-size"
              type="number"
              min="100"
              max="5000"
              step="100"
              value={payloadSize}
              onChange={(e) => setPayloadSize(parseInt(e.target.value, 10))}
              className="w-full max-w-xs px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Higher values = larger JSON payloads
            </p>
          </div>

          {/* JSON Parse/Stringify Test */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 mb-6">
            <h2 className="text-xl font-bold mb-4">JSON Parse & Stringify</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              Generate a payload of {payloadSize} users with bloat, stringify it, then parse it back.
            </p>
            <button
              onClick={runParseTest}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium transition-colors mb-4"
            >
              Run Test
            </button>

            {parseTime !== null && stringifyTime !== null && (
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Stringify Time:</span>
                  <span className="font-mono font-semibold">{stringifyTime.toFixed(2)} ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Parse Time:</span>
                  <span className="font-mono font-semibold">{parseTime.toFixed(2)} ms</span>
                </div>
              </div>
            )}
          </div>

          {/* LocalStorage Test */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 mb-6">
            <h2 className="text-xl font-bold mb-4">LocalStorage Performance</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              Write and read a payload of {payloadSize} users to/from localStorage.
            </p>
            <button
              onClick={runLocalStorageTest}
              className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-md font-medium transition-colors mb-4"
            >
              Run Test
            </button>

            {lsWriteTime !== null && lsReadTime !== null && (
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Write Time:</span>
                  <span className="font-mono font-semibold">{lsWriteTime.toFixed(2)} ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Read Time:</span>
                  <span className="font-mono font-semibold">{lsReadTime.toFixed(2)} ms</span>
                </div>
              </div>
            )}
          </div>

          {/* RTT Test */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4">RTT (Round-Trip Time) Measurement</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              Ping the /api/ping endpoint 5 times and measure latency.
            </p>
            <button
              onClick={runRttTest}
              disabled={rttLoading}
              className="px-6 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-400 text-white rounded-md font-medium transition-colors mb-4"
            >
              {rttLoading ? 'Running...' : 'Run RTT Test'}
            </button>

            {rttMeasurements.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-semibold mb-2">Results (5 pings)</h3>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700">
                        <th className="text-left py-2 px-3">Attempt</th>
                        <th className="text-right py-2 px-3">RTT (ms)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rttMeasurements.map((rtt, idx) => (
                        <tr key={idx} className="border-b border-gray-100 dark:border-gray-800">
                          <td className="py-2 px-3">#{idx + 1}</td>
                          <td className="text-right py-2 px-3 font-mono">{rtt.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Average RTT:</span>
                    <span className="font-mono font-semibold">{avgRtt.toFixed(2)} ms</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Median RTT:</span>
                    <span className="font-mono font-semibold">{medianRtt.toFixed(2)} ms</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
