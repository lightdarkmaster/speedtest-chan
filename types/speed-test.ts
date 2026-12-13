export type TestPhase =
  | "idle"
  | "initializing"
  | "ping"
  | "download"
  | "upload"
  | "complete"
  | "error";

export type ConnectionQuality = "excellent" | "very-good" | "good" | "fair" | "poor";

export type SpeedUnit = "Mbps" | "MB/s" | "Gbps";

export type TestDurationMode = "quick" | "normal" | "extended";

export type MeasurementMode = "full" | "download-only" | "upload-only";

export interface TestEndpoints {
  /** Endpoint used for latency probes and as a connectivity check. Should respond quickly. */
  latency: string;
  /** Endpoint that returns downloadable bytes. Accepts a `bytes` query param. */
  download: string;
  /** Endpoint that accepts POST uploads. */
  upload: string;
  /** Human-readable label for the selected endpoint/provider. */
  label: string;
}

export interface LatencyMeasurement {
  avg: number;
  min: number;
  max: number;
  jitter: number;
  samples: number[];
}

export interface SpeedSample {
  time: number; // seconds since test phase start
  speedMbps: number;
  phase: "download" | "upload";
}

export interface TestResult {
  id: string;
  timestamp: number;
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs: number;
  latency: LatencyMeasurement | null;
  downloadLatencyMs: number | null;
  uploadLatencyMs: number | null;
  durationSeconds: number;
  serverLabel: string;
  samples: SpeedSample[];
  status: "complete" | "failed" | "cancelled";
  errorMessage?: string;
}

export interface TestProgress {
  phase: TestPhase;
  /** Current instantaneous/rolling speed in Mbps for download/upload phases. */
  currentSpeedMbps: number;
  /** 0-1 progress within the overall test. */
  overallProgress: number;
  /** 0-1 progress within the current phase. */
  phaseProgress: number;
  pingMs: number | null;
  jitterMs: number | null;
  downloadMbps: number | null;
  uploadMbps: number | null;
  statusMessage: string;
}

export interface SpeedTestSettings {
  durationMode: TestDurationMode;
  mode: MeasurementMode;
  concurrency: number;
  unit: SpeedUnit;
  showAnimations: boolean;
  soundEffects: boolean;
  autoRestart: boolean;
}

export interface NetworkInfoSnapshot {
  online: boolean;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
  type?: string;
}

export interface BrowserInfo {
  browser: string;
  os: string;
  userAgent: string;
}
