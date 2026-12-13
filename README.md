# Pulse — Internet Speed Test

Pulse is a modern, browser-based internet speed test built with Next.js. It measures **download speed**, **upload speed**, **ping**, and **jitter** in real time using real HTTP network requests, then presents the results in a clean, responsive dashboard.

![Pulse speed test screenshot](./speedometer.png)

## Overview

Pulse (package name: `speedtest`) runs entirely in the browser. There is no backend application server, no account system, and no database. Test history is kept only in memory for the current page session and is cleared when the page is refreshed.

The app is designed to be:

- **Practical** — measures real transfer throughput and latency instead of showing simulated numbers.
- **Readable** — shows live metrics, a speedometer, charts, and a plain-language connection quality summary.
- **Honest** — results are estimates and can vary based on device, browser, network conditions, and endpoint location.

## Features

### Speed test
- **Real-time measurement** of download speed, upload speed, ping, and jitter.
- **Animated speedometer** with a non-linear Mbps scale (up to 1000 Mbps on the gauge).
- **Live throughput chart** (Recharts) showing download/upload samples over time.
- **Phase-based test flow**: connectivity check → ping/latency → download → upload → complete.
- **Cancel / retry** support while a test is running.
- **Completion feedback** with an optional subtle completion tone.

### Metrics and results
- Download and upload speed cards with configurable units.
- Ping and jitter cards, including min/max latency details.
- Connection quality assessment (Excellent / Very Good / Good / Fair / Poor) based on download speed and ping.
- Activity suitability estimates (web browsing, video streaming, video calls, online gaming, large downloads).
- Detailed result summary (latencies, duration, server label, timestamp, status).

### Settings
- **Test duration**: Quick, Normal, or Extended.
- **Measurement mode**: Full test, Download only, or Upload only.
- **Speed unit**: Mbps, MB/s, or Gbps.
- **Parallel connections**: 1–8 concurrent requests.
- **Animations** toggle.
- **Sound effects** toggle.
- **Auto-restart** toggle (starts a new test 3 seconds after completion).
- **Theme**: Dark, Light, or System (via `next-themes`).

Settings apply to the next test and reset when the page is refreshed.

### Network & device information
- Online/offline status (browser-reported).
- Connection type / effective type and browser downlink estimate (when available via the Network Information API).
- Browser RTT estimate (when available).
- Detected browser and OS.
- Active test endpoint details.

### Pages
- **`/`** — Main speed test dashboard (test, live metrics, results, history, network info).
- **`/about`** — Explanation of how Pulse works, privacy notes, and guidance for interpreting results.

## Tech Stack

- **Framework:** [Next.js](https://nextjs.org/) (App Router) + React + TypeScript
- **Styling:** Tailwind CSS v4, custom CSS theme variables, dark mode
- **UI primitives:** Radix UI (Dialog, Select, Slider, Switch, Label, Slot)
- **Animation:** Motion (`motion/react`)
- **Charts:** Recharts
- **Icons:** Lucide React
- **Notifications:** Sonner
- **Theming:** `next-themes`
- **Utilities:** `clsx`, `tailwind-merge`, `class-variance-authority`

## How the Speed Test Works

Pulse performs browser-based measurements using `fetch` and `XMLHttpRequest` against a configurable public test endpoint.

### Default test endpoint

The default provider is **Cloudflare Edge** (`https://speed.cloudflare.com`):

| Purpose | Endpoint | Notes |
|---|---|---|
| Latency / connectivity probe | `__down?bytes=0` | Low-overhead request used for ping samples and connectivity check |
| Download test | `__down?bytes=N` | Returns `N` bytes (CORS-enabled) |
| Upload test | `__up` | Accepts POST request bodies (CORS-enabled) |

Endpoint configuration lives in [`config/test-endpoints.ts`](./config/test-endpoints.ts).

### Measurement flow

1. **Initialization**
   - Checks browser online status.
   - Performs a connectivity probe to the latency endpoint (with timeout).

2. **Ping / latency**
   - Runs a warm-up probe (discarded).
   - Collects multiple latency samples (count depends on duration preset).
   - Prefers browser Resource Timing (`responseStart - requestStart`) when available.
   - Subtracts server processing time when a `Server-Timing: dur=...` header is present and plausible.
   - Reports median latency as the primary ping value and calculates jitter as the average absolute difference between consecutive samples.

3. **Download**
   - Downloads chunks (`10,000,000` bytes per request) using parallel workers.
   - Reads response streams in real time to count bytes.
   - Updates live speed using a rolling ~3-second window.
   - Records periodic samples for the chart.
   - Calculates final speed using a warm-up-adjusted measurement window (ignores the initial warm-up period when enough data is available).

4. **Upload**
   - Generates a random payload (4 MB) and uploads it repeatedly with parallel workers.
   - Tracks progress using `XMLHttpRequest` upload progress events.
   - Updates live speed using a rolling ~3-second window.
   - Calculates final speed with the same warm-up-adjusted approach.

5. **Completion**
   - Produces a final result summary (speeds, latency stats, duration, samples, status).
   - Adds the result to in-memory history (up to 20 items).

### Duration presets

| Preset | Phase duration | Ping samples | Approx. total time |
|---|---:|---:|---:|
| Quick | 6 s | 12 | ~18 s |
| Normal | 10 s | 20 | ~30 s |
| Extended | 15 s | 25 | ~45 s |

### Accuracy notes and limitations

- Results are **estimates**, not lab-grade measurements.
- Browser-based tests are affected by browser overhead, device performance, Wi-Fi quality, background network usage, VPNs/proxies, and local network conditions.
- Endpoint location and routing can significantly affect latency and throughput.
- A browser-only HTTP test cannot match the precision of native socket-based speed test tools.
- The Network Information API is not available in all browsers; Pulse still works without it.

## Project Structure

```text
app/
  about/page.tsx                 # About page (how it works, privacy, result interpretation)
  globals.css                    # Global styles and theme variables
  layout.tsx                     # Root layout, fonts, metadata, providers
  page.tsx                       # Home page (renders dashboard)

components/
  history/history-list.tsx       # In-memory test history list
  layout/navbar.tsx              # Top navigation
  layout/footer.tsx              # Footer
  layout/theme-toggle.tsx        # Theme toggle control
  network/network-information.tsx# Browser/network info panel
  settings/settings-dialog.tsx   # Test settings dialog
  speed-test/
    speed-test-dashboard.tsx     # Main dashboard orchestration/UI
    speedometer.tsx              # Animated SVG speedometer
    metric-card.tsx              # Metric display card
    network-chart.tsx            # Live throughput chart
  ui/                            # Reusable UI primitives (button, card, dialog, etc.)
  providers.tsx                  # Theme and toast providers

config/
  test-endpoints.ts              # Default/public test endpoints

hooks/
  use-speed-test.ts              # Test state machine, orchestration, history
  use-network-information.ts     # Browser Network Information API hook

lib/
  speed-test-engine.ts           # Core measurement engine (ping/download/upload)
  speed-calculator.ts            # Unit conversion, stats, quality/rating helpers
  browser-detection.ts           # Browser/OS detection and connection labels
  constants.ts                   # App constants and defaults
  utils.ts                       # Shared utilities (e.g. className merge)

types/
  speed-test.ts                  # Shared TypeScript types
```

## Getting Started

### Prerequisites

- **Node.js** 20+ (recommended)
- **npm** (or another package manager such as pnpm/yarn/bun)

### Install dependencies

```bash
npm install
```

### Run the development server

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

### Build for production

```bash
npm run build
npm run start
```

### Lint

```bash
npm run lint
```

## Available Scripts

| Script | Command | Description |
|---|---|---|
| `dev` | `next dev` | Starts the local development server |
| `build` | `next build` | Creates a production build |
| `start` | `next start` | Runs the production server |
| `lint` | `eslint` | Runs ESLint checks |

## Configuration

### Test endpoints

Default endpoint settings are defined in [`config/test-endpoints.ts`](./config/test-endpoints.ts):

- `latency` — URL used for ping probes and connectivity checks
- `download` — URL used for download measurement (expects a `bytes` query parameter)
- `upload` — URL used for upload measurement (POST body)
- `label` — human-readable endpoint/provider name shown in the UI

If you change the endpoint provider, make sure it supports the required request/response behavior and CORS for browser-based measurements.

### App defaults

Global defaults are defined in [`lib/constants.ts`](./lib/constants.ts), including:

- Default test settings (duration mode, measurement mode, concurrency, unit, UI toggles)
- Duration presets
- History size limit
- Quality thresholds

## Privacy

- Pulse does **not** require an account.
- Pulse does **not** store test results on a server.
- Test results and history are kept in browser memory for the current page session only.
- Running a test sends network requests to the configured test endpoint; this is required to perform the measurement.

See the in-app [`/about`](./app/about/page.tsx) page for the user-facing explanation.

## Deployment

This is a standard Next.js application and can be deployed to platforms that support Next.js (for example, Vercel).

Before deploying, run:

```bash
npm run lint
npm run build
```

## License

This project is licensed under the MIT License. See [`LICENSE`](./LICENSE) for details.
