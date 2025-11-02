# Dark Arts of Caching

A Next.js demo comparing **Raw Mode** (multiple bloated API requests) vs **BFF Mode** (single slim Backend-for-Frontend request) to illustrate the performance impact of payload bloat on parse time, cache time, and Initial Congestion Window (ICW) fit.

## What This Demo Proves

This project demonstrates how payload size affects:

- **Parse Time**: Larger JSON payloads take longer to parse
- **Cache Time**: Serializing/deserializing large payloads to localStorage is slower
- **Initial Congestion Window (ICW)**: Large payloads may not fit in the ICW, requiring additional RTTs
- **Overall Fetch Time**: Multiple requests vs. one aggregated request

## Architecture

### Raw Mode: Client-Side Aggregation

```
┌─────────┐                                           ┌──────────┐
│         │  1. GET /api/upstream?page=1&bloat=1     │          │
│         │ ───────────────────────────────────────> │          │
│         │  <- 100-300 KB JSON                      │          │
│         │                                           │          │
│         │  2. GET /api/upstream?page=2&bloat=1     │ Upstream │
│         │ ───────────────────────────────────────> │   API    │
│         │  <- 100-300 KB JSON                      │ (Bloated)│
│ Browser │                                           │          │
│         │  3-5. Same for pages 3, 4, 5...          │          │
│         │ ───────────────────────────────────────> │          │
│         │  <- 100-300 KB JSON each                 │          │
│         │                                           │          │
│         │  6. Aggregate birthdays client-side      └──────────┘
│         │     (parse all 5 responses, compute)
└─────────┘

Total: ~500 KB - 1.5 MB transferred
Parse: 5 separate JSON.parse() calls
Cache: Large localStorage entry
```

### BFF Mode: Server-Side Aggregation

```
┌─────────┐                      ┌─────────┐                    ┌──────────┐
│         │  1. GET /api/bff     │         │  Fetch 5 pages     │          │
│         │ ──────────────────>  │   BFF   │ ─────────────────> │ Upstream │
│         │                      │ Backend │  (server-side)     │   API    │
│         │                      │         │ <───────────────── │ (Bloated)│
│ Browser │                      │         │  ~1.5 MB total     │          │
│         │                      │         │                    └──────────┘
│         │  <- ~2 KB JSON       │         │
│         │  (aggregated)        │         │  Aggregate birthdays
│         │                      │         │  server-side, return
└─────────┘                      └─────────┘  tiny payload

Total: ~2 KB transferred
Parse: 1 small JSON.parse()
Cache: Tiny localStorage entry
```

## Key Metrics

### What We Measure

- **TTFB (Time to First Byte)**: Time until first response byte arrives
- **Fetch Time**: Total time to complete the request(s)
- **Parse Time**: Time to parse JSON response(s)
- **Cache Write/Read Time**: Time to serialize/deserialize and write/read from localStorage
- **Transfer Size**: Actual bytes sent over the network
- **JSON Length**: Size of the JSON payload
- **RTT Estimate**: Round-trip time to the server
- **ICW Fit**: Whether the payload fits in the Initial Congestion Window

### Initial Congestion Window (ICW)

The ICW is the amount of data a TCP connection can send before receiving an ACK from the client. Modern servers typically use **10 TCP segments** (RFC 6928).

- **MSS (Maximum Segment Size)**: Typically 1460 bytes (1500 MTU - 40 bytes for headers)
- **ICW Size**: 10 segments × 1460 bytes = **14,600 bytes**

If your payload exceeds the ICW, the server must wait for an RTT before sending more data, adding latency.

## Project Structure

```
src/
├── components/
│   ├── CompareBanner.tsx      # Side-by-side comparison
│   ├── Controls.tsx           # UI controls for parameters
│   ├── DistributionChart.tsx  # Chart.js birthday distribution
│   └── MetricsCard.tsx        # Display metrics for each mode
├── lib/
│   ├── data/
│   │   └── generateUsers.ts   # Faker-based deterministic user generation
│   ├── fetchers/
│   │   ├── raw.ts             # Raw mode fetcher (5 parallel requests)
│   │   └── bff.ts             # BFF mode fetcher (1 aggregated request)
│   ├── metrics/
│   │   ├── perf.ts            # Performance measurement utilities
│   │   └── types.ts           # TypeScript type definitions
│   ├── network/
│   │   └── icw.ts             # ICW calculation and RTT estimation
│   └── query/
│       ├── client.ts          # TanStack Query client
│       └── persistence.ts     # Measured localStorage persister
├── pages/
│   ├── api/
│   │   ├── bff.ts             # BFF aggregation endpoint
│   │   ├── metrics.ts         # Metrics collection endpoint
│   │   ├── ping.ts            # RTT measurement endpoint
│   │   └── upstream.ts        # Bloated upstream API simulator
│   ├── _app.tsx               # App wrapper with QueryClientProvider
│   ├── experiments.tsx        # Micro-benchmarks page
│   └── index.tsx              # Main dashboard
└── styles/
    └── globals.css            # Tailwind CSS
```

## Getting Started

### Prerequisites

- Node.js 18+ (20+ recommended)
- npm, yarn, or pnpm

### Installation

```bash
# Clone or navigate to the project directory
cd dark-arts-caching

# Install dependencies
npm install

# Copy environment file (optional)
cp .env.local.example .env.local

# Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Lint code
- `npm run typecheck` - Type check with TypeScript

## How to Demo

### Basic Demo Flow

1. **Run Raw Mode**
   - Click "Run Raw"
   - Observe 5 parallel requests in Network tab
   - Note large payload sizes (~100-300 KB each)
   - See ICW fit status (likely "Does Not Fit")
   - Check parse time, cache write time

2. **Run BFF Mode**
   - Click "Run BFF"
   - Observe single request in Network tab
   - Note tiny payload size (~2 KB)
   - See ICW fit status (likely "Fits")
   - Check significantly lower parse and cache times

3. **Compare Results**
   - The comparison banner shows relative improvements
   - BFF should show:
     - ~95-99% smaller payload
     - ~90-95% faster parse time
     - ~90-95% faster cache time
     - Better ICW fit

### Advanced Demo Scenarios

#### Scenario 1: Extreme Bloat + Delay

```bash
# Navigate to:
http://localhost:3000?delayMs=200&bloat=1&assumedICW=10&mss=1460
```

- Set Delay to 200ms
- Enable Jitter
- Run Raw → 5 sequential slow requests
- Run BFF → 1 single request (server handles the delays)

#### Scenario 2: No Bloat Comparison

- Disable "Bloat" checkbox
- Run both modes
- See that BFF still wins due to aggregation, but margins are smaller

#### Scenario 3: Cache Persistence

1. Run Raw or BFF mode
2. Refresh the page
3. TanStack Query will restore from localStorage
4. Click the same button again
5. Observe near-instant results (stale-while-revalidate)

#### Scenario 4: ICW Tuning

- Lower ICW segments to 5 or MSS to 1200
- Run both modes
- Observe how fewer payloads fit in the constrained ICW

### Micro-Benchmarks

Visit [http://localhost:3000/experiments](http://localhost:3000/experiments) to run:

- **JSON Parse/Stringify**: Measure parse and stringify time for varying payload sizes
- **LocalStorage Performance**: Measure write/read time to localStorage
- **RTT Measurement**: Ping the server 5 times and calculate average/median RTT

## Configuration

### Environment Variables

Create a `.env.local` file from `.env.local.example`:

```bash
# Enable TanStack Query Devtools
NEXT_PUBLIC_DEVTOOLS=1

# Default ICW configuration
NEXT_PUBLIC_DEFAULT_ASSUMED_ICW_SEGMENTS=10
NEXT_PUBLIC_DEFAULT_MSS_BYTES=1460

# Default API delay
NEXT_PUBLIC_DEFAULT_DELAY_MS=0
```

### Query Parameters

You can prefill the dashboard controls via URL query parameters:

- `delayMs` - Artificial API delay in milliseconds (e.g., `200`)
- `bloat` - Enable bloat (`1`) or disable (`0`)
- `assumedICW` - ICW segments (e.g., `10`)
- `mss` - MSS in bytes (e.g., `1460`)

Example:

```
http://localhost:3000?delayMs=150&bloat=1&assumedICW=12&mss=1200
```

## How It Works

### Data Generation

Uses `@faker-js/faker` with deterministic seeding to generate consistent user data across runs. Each user includes:

- `id`, `name`, `email`, `dateOfBirth` (always)
- Optional bloat fields (when bloat is enabled):
  - `profile` with bio, avatar, preferences, metadata
  - `settings` with theme, notifications, privacy
  - `permissions` array (100+ items)
  - `auditTrail` array (20+ long strings)
  - `blobs` array (2 base64-encoded strings)

### API Endpoints

#### `/api/upstream`

Simulates a bloated external API. Returns 1 page of users with optional bloat and artificial delay.

Query params:
- `page` (1-5)
- `limit` (default 1000)
- `bloat` (0 or 1)
- `delayMs` (artificial delay)
- `jitter` (0 or 1, adds ±25% variation)
- `seed` (default "talk")

#### `/api/bff`

Backend-for-Frontend endpoint. Fetches 5 pages from `/api/upstream` in parallel, aggregates birthdays, and returns a tiny payload.

Returns:
```json
{
  "meta": {
    "totalUsers": 5000,
    "pages": 5,
    "upstreamBytes": 1234567,
    "upstreamTimeMs": 456
  },
  "distribution": {
    "byMonth": [417, 392, ...],  // 12 values
    "byDay": [161, 165, ...]     // 31 values
  }
}
```

#### `/api/ping`

Fast endpoint for RTT measurement. Returns `{ ok: true, ts: <timestamp> }`.

#### `/api/metrics`

- **POST**: Accept metrics from client and store last 20 entries
- **GET**: Return recent metrics

### Performance Measurement

The `measuredFetch` utility wraps `fetch()` and captures:

- TTFB (time to first byte)
- Total fetch time
- JSON parse time
- Resource timing info (transfer size, encoded/decoded sizes)

The `MeasuredPersister` wraps TanStack Query's persister to measure:

- Serialize time (JSON.stringify)
- Deserialize time (JSON.parse)
- LocalStorage write time
- LocalStorage read time

### ICW Calculation

The `fitsInICW` utility checks whether a payload fits in the Initial Congestion Window:

```typescript
icwBytes = assumedICWSegments × mssBytes
fits = transferSize <= icwBytes
excessBytes = fits ? 0 : transferSize - icwBytes
```

If the payload doesn't fit, the server must wait for an RTT before sending the excess data, adding latency.

## Clearing Caches

### In the App

Click "Reset Caches" to clear localStorage entries for both Raw and BFF modes.

### Manual Cleanup

```bash
# Clear Next.js build cache
rm -rf .next

# Clear node_modules (if needed)
rm -rf node_modules && npm install
```

### Browser

Open DevTools → Application → Local Storage → Clear entries for:
- `tanstack-query-raw`
- `tanstack-query-bff`

## Technology Stack

- **Next.js 16** (Pages Router)
- **React 19**
- **TypeScript**
- **TanStack Query v5** (with localStorage persistence)
- **Chart.js + react-chartjs-2**
- **Tailwind CSS v4**
- **Faker.js** (deterministic data generation)
- **Seedrandom** (deterministic RNG)
- **Zod** (runtime type validation, if needed)

## Performance Notes

### Why BFF Wins

1. **Smaller Payload**: 2 KB vs 1.5 MB = ~750× smaller
2. **Single Parse**: 1 JSON.parse() vs 5 = ~5× fewer parse operations
3. **Smaller Cache**: Faster serialize/deserialize and localStorage operations
4. **ICW Fit**: More likely to fit in ICW, avoiding extra RTTs
5. **Server-Side Parallelism**: Server fetches 5 pages in parallel, browser only waits for 1 response

### Trade-offs

- BFF adds server-side complexity
- BFF requires an additional hop (browser → BFF → upstream)
- BFF caching strategy must be carefully designed (ETag, max-age, etc.)
- Raw mode is simpler architecturally but pays a heavy performance cost

## Troubleshooting

### Type Errors

Run `npm run typecheck` to check for TypeScript errors.

### Build Errors

Ensure all dependencies are installed:

```bash
rm -rf node_modules package-lock.json
npm install
```

### Chart.js Issues

Chart.js must be registered before use. The `DistributionChart` component handles registration automatically.

### Performance Timing Not Available

`PerformanceResourceTiming` may not be available in all browsers or for all requests. The app falls back to manual timing when needed.

## License

This is a demo project for educational purposes.

## Credits

Built with Claude Code for a conference talk on caching strategies and performance optimization.
