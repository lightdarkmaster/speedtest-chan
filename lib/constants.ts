import type { SpeedTestSettings, TestDurationMode } from "@/types/speed-test";

export const APP_NAME = "Pulse";
export const APP_TAGLINE = "Measure your real connection.";
export const APP_DESCRIPTION =
  "A modern browser-based internet speed test that measures download, upload, ping, and jitter using real network requests.";

export const DURATION_PRESETS: Record<
  TestDurationMode,
  { label: string; phaseDurationMs: number; pingSamples: number; description: string }
> = {
  quick: {
    label: "Quick",
    phaseDurationMs: 6000,
    pingSamples: 12,
    description: "~18 seconds, fewer samples",
  },
  normal: {
    label: "Normal",
    phaseDurationMs: 10000,
    pingSamples: 20,
    description: "~30 seconds, balanced accuracy",
  },
  extended: {
    label: "Extended",
    phaseDurationMs: 15000,
    pingSamples: 25,
    description: "~45 seconds, more samples",
  },
};

export const DEFAULT_SETTINGS: SpeedTestSettings = {
  durationMode: "normal",
  mode: "full",
  concurrency: 6,
  unit: "Mbps",
  showAnimations: true,
  soundEffects: false,
  autoRestart: false,
};

export const MAX_HISTORY_ITEMS = 20;

/** Gauge max in Mbps (visual scale). The gauge clamps above this but the number still shows. */
export const GAUGE_MAX_MBPS = 500;

/** Thresholds for connection quality (based on download Mbps and ping ms). */
export const QUALITY_THRESHOLDS = {
  excellent: { minDownload: 100, maxPing: 20 },
  veryGood: { minDownload: 50, maxPing: 40 },
  good: { minDownload: 25, maxPing: 70 },
  fair: { minDownload: 10, maxPing: 120 },
} as const;
