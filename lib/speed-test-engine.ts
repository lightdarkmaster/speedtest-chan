import type {
  LatencyMeasurement,
  MeasurementMode,
  SpeedSample,
  TestEndpoints,
  TestPhase,
  TestProgress,
  TestResult,
} from "@/types/speed-test";
import { average, bytesToMbps, calculateJitter, median } from "@/lib/speed-calculator";

export interface SpeedTestEngineOptions {
  endpoints: TestEndpoints;
  phaseDurationMs: number;
  pingSamples: number;
  concurrency: number;
  mode?: MeasurementMode;
  signal?: AbortSignal;
  onProgress?: (progress: TestProgress) => void;
  onSample?: (sample: SpeedSample) => void;
}

export class SpeedTestError extends Error {
  constructor(
    message: string,
    public readonly phase: TestPhase,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "SpeedTestError";
  }
}

const WARMUP_MS = 2000;
const MIN_MEASUREMENT_MS = 1500;

function now() {
  return performance.now();
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

function withCacheBuster(url: string): string {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}t=${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (err instanceof Error && err.name === "AbortError")
  );
}

function toErrorMessage(err: unknown, phase: TestPhase): string {
  if (err instanceof SpeedTestError) return err.message;
  if (err instanceof TypeError) {
    return `Network error during ${phase} test. The testing endpoint may be unreachable or blocked by the browser/network (CORS or connectivity issue).`;
  }
  if (err instanceof Error) return err.message;
  return `An unexpected error occurred during the ${phase} test.`;
}

function parseServerTimingMs(header: string | null): number {
  if (!header) return 0;
  // Look for dur=123.45 in any metric, e.g. "cfRequestDuration;dur=12.3"
  const match = header.match(/dur=([0-9]+(?:\.[0-9]+)?)/i);
  if (!match) return 0;
  const value = Number(match[1]);
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function mbpsFromBytes(bytes: number, elapsedMs: number): number {
  return bytesToMbps(bytes, elapsedMs / 1000);
}

export async function runSpeedTest(options: SpeedTestEngineOptions): Promise<TestResult> {
  const {
    endpoints,
    phaseDurationMs,
    pingSamples,
    concurrency,
    mode = "full",
    signal,
    onProgress,
    onSample,
  } = options;

  const startedAt = Date.now();
  const testStart = now();
  const samples: SpeedSample[] = [];

  let currentPhase: TestPhase = "initializing";
  let pingMs: number | null = null;
  let jitterMs: number | null = null;
  let downloadMbps: number | null = null;
  let uploadMbps: number | null = null;
  let downloadLatencyMs: number | null = null;
  let uploadLatencyMs: number | null = null;
  let latencyMeasurement: LatencyMeasurement | null = null;

  const emit = (partial: Partial<TestProgress>) => {
    const progress: TestProgress = {
      phase: currentPhase,
      currentSpeedMbps: partial.currentSpeedMbps ?? 0,
      overallProgress: partial.overallProgress ?? 0,
      phaseProgress: partial.phaseProgress ?? 0,
      pingMs,
      jitterMs,
      downloadMbps,
      uploadMbps,
      statusMessage: partial.statusMessage ?? "",
    };
    onProgress?.(progress);
  };

  const throwIfAborted = () => {
    if (signal?.aborted) {
      throw new DOMException("The speed test was cancelled.", "AbortError");
    }
  };

  try {
    currentPhase = "initializing";
    emit({ statusMessage: "Checking connection...", overallProgress: 0, phaseProgress: 0 });
    throwIfAborted();

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new SpeedTestError(
        "You appear to be offline. Check your internet connection and try again.",
        "initializing",
      );
    }

    await probeConnectivity(endpoints.latency, signal);
    emit({ statusMessage: "Connection ready", overallProgress: 0.05, phaseProgress: 1 });

    // Ping / latency
    currentPhase = "ping";
    emit({ statusMessage: "Measuring ping...", overallProgress: 0.06, phaseProgress: 0 });
    latencyMeasurement = await measureLatency({
      url: endpoints.latency,
      samples: Math.max(5, pingSamples),
      signal,
      onUpdate: (m) => {
        // Report median as the primary ping value for stability.
        pingMs = median(m.samples);
        jitterMs = m.jitter;
        emit({
          statusMessage: `Ping ${Math.round(pingMs)} ms`,
          overallProgress: 0.06 + 0.14 * (m.samples.length / Math.max(5, pingSamples)),
          phaseProgress: m.samples.length / Math.max(5, pingSamples),
          currentSpeedMbps: 0,
        });
      },
    });
    pingMs = median(latencyMeasurement.samples);
    jitterMs = latencyMeasurement.jitter;
    emit({
      statusMessage: `Ping ${Math.round(pingMs)} ms`,
      overallProgress: 0.2,
      phaseProgress: 1,
    });

    const runDownload = mode === "full" || mode === "download-only";
    const runUpload = mode === "full" || mode === "upload-only";
    const effectiveConcurrency = clamp(concurrency, 2, 8);

    if (runDownload) {
      currentPhase = "download";
      emit({ statusMessage: "Testing download speed...", overallProgress: 0.22, phaseProgress: 0, currentSpeedMbps: 0 });
      const downloadResult = await measureDownload({
        url: endpoints.download,
        durationMs: Math.max(phaseDurationMs, 5000),
        concurrency: effectiveConcurrency,
        signal,
        onUpdate: (u) => {
          downloadMbps = u.finalMbpsSoFar;
          const base = 0.22;
          const span = runUpload ? 0.38 : 0.76;
          emit({
            statusMessage: "Testing download speed...",
            overallProgress: base + span * u.progress,
            phaseProgress: u.progress,
            currentSpeedMbps: u.currentMbps,
          });
        },
        onSample: (s) => {
          samples.push(s);
          onSample?.(s);
        },
      });
      downloadMbps = downloadResult.mbps;
      downloadLatencyMs = downloadResult.ttfbMs;
      emit({
        statusMessage: `Download ${downloadMbps.toFixed(2)} Mbps`,
        overallProgress: runUpload ? 0.6 : 0.98,
        phaseProgress: 1,
        currentSpeedMbps: 0,
      });
    }

    if (runDownload && runUpload) {
      await sleep(400, signal);
    }

    if (runUpload) {
      currentPhase = "upload";
      const startProgress = runDownload ? 0.62 : 0.22;
      const span = runDownload ? 0.36 : 0.76;
      emit({ statusMessage: "Testing upload speed...", overallProgress: startProgress, phaseProgress: 0, currentSpeedMbps: 0 });
      const uploadResult = await measureUpload({
        url: endpoints.upload,
        durationMs: Math.max(phaseDurationMs, 5000),
        concurrency: Math.min(effectiveConcurrency, 6),
        signal,
        onUpdate: (u) => {
          uploadMbps = u.finalMbpsSoFar;
          emit({
            statusMessage: "Testing upload speed...",
            overallProgress: startProgress + span * u.progress,
            phaseProgress: u.progress,
            currentSpeedMbps: u.currentMbps,
          });
        },
        onSample: (s) => {
          samples.push(s);
          onSample?.(s);
        },
      });
      uploadMbps = uploadResult.mbps;
      uploadLatencyMs = uploadResult.ttfbMs;
    }

    emit({ statusMessage: "Test complete", overallProgress: 1, phaseProgress: 1, currentSpeedMbps: 0 });
    currentPhase = "complete";
    const durationSeconds = (now() - testStart) / 1000;

    return {
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      timestamp: startedAt,
      downloadMbps: downloadMbps ?? 0,
      uploadMbps: uploadMbps ?? 0,
      pingMs: pingMs ?? 0,
      jitterMs: jitterMs ?? 0,
      latency: latencyMeasurement,
      downloadLatencyMs,
      uploadLatencyMs,
      durationSeconds,
      serverLabel: endpoints.label,
      samples,
      status: "complete",
    };
  } catch (err) {
    if (isAbortError(err)) {
      const durationSeconds = (now() - testStart) / 1000;
      return {
        id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
        timestamp: startedAt,
        downloadMbps: downloadMbps ?? 0,
        uploadMbps: uploadMbps ?? 0,
        pingMs: pingMs ?? 0,
        jitterMs: jitterMs ?? 0,
        latency: latencyMeasurement,
        downloadLatencyMs,
        uploadLatencyMs,
        durationSeconds,
        serverLabel: endpoints.label,
        samples,
        status: "cancelled",
        errorMessage: "Test cancelled.",
      };
    }

    const message = toErrorMessage(err, currentPhase);
    throw new SpeedTestError(message, currentPhase, err);
  }
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

async function probeConnectivity(url: string, signal?: AbortSignal): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const res = await fetch(withCacheBuster(url), {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: "*/*" },
    });
    if (!res.ok && res.status >= 400) {
      throw new SpeedTestError(
        `Testing endpoint responded with HTTP ${res.status}. Please try again later.`,
        "initializing",
      );
    }
    try {
      await res.body?.cancel();
    } catch {
      // ignore
    }
  } catch (err) {
    if (isAbortError(err) && signal?.aborted) throw err;
    if (isAbortError(err)) {
      throw new SpeedTestError(
        "Connection check timed out. The testing endpoint may be slow or unreachable.",
        "initializing",
      );
    }
    if (err instanceof SpeedTestError) throw err;
    throw new SpeedTestError(
      "Unable to reach the testing endpoint. Check your connection or try again later.",
      "initializing",
      err,
    );
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", onAbort);
  }
}

async function measureLatency(opts: {
  url: string;
  samples: number;
  signal?: AbortSignal;
  onUpdate?: (m: LatencyMeasurement) => void;
}): Promise<LatencyMeasurement> {
  const { url, samples: sampleCount, signal, onUpdate } = opts;
  const samples: number[] = [];

  // Warm-up request (discarded) to establish connection/TLS.
  try {
    await singleLatencyProbe(url, signal, 8000);
  } catch (err) {
    if (isAbortError(err)) throw err;
    // continue; real samples will surface errors
  }

  for (let i = 0; i < sampleCount; i++) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const ms = await singleLatencyProbe(url, signal, 8000);
    samples.push(ms);
    const measurement: LatencyMeasurement = {
      avg: average(samples),
      min: Math.min(...samples),
      max: Math.max(...samples),
      jitter: calculateJitter(samples),
      samples: [...samples],
    };
    onUpdate?.(measurement);
    if (i < sampleCount - 1) {
      await sleep(100, signal);
    }
  }

  return {
    avg: average(samples),
    min: Math.min(...samples),
    max: Math.max(...samples),
    jitter: calculateJitter(samples),
    samples,
  };
}

async function singleLatencyProbe(url: string, signal?: AbortSignal, timeoutMs = 8000): Promise<number> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  const target = withCacheBuster(url);
  const fallbackStart = now();
  try {
    const res = await fetch(target, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: "*/*" },
    });
    await res.arrayBuffer();
    const fallbackEnd = now();

    if (!res.ok && res.status >= 400) {
      throw new SpeedTestError(`Latency probe failed with HTTP ${res.status}.`, "ping");
    }

    // Prefer Resource Timing when available (closer to network RTT than full JS round trip).
    let rttMs = fallbackEnd - fallbackStart;
    try {
      const entries = performance.getEntriesByName(target, "resource") as PerformanceResourceTiming[];
      const entry = entries[entries.length - 1];
      if (entry && entry.requestStart > 0 && entry.responseStart > 0) {
        const serverMs = parseServerTimingMs(res.headers.get("server-timing"));
        const timingRtt = entry.responseStart - entry.requestStart;
        // Subtract server processing time only when header is present and plausible.
        const adjusted = serverMs > 0 ? Math.max(0.1, timingRtt - serverMs) : timingRtt;
        if (adjusted > 0 && Number.isFinite(adjusted)) {
          rttMs = adjusted;
        }
      }
      // Clean up resource entries to avoid unbounded buffer growth.
      if (typeof performance.clearResourceTimings === "function") {
        performance.clearResourceTimings();
      }
    } catch {
      // Fallback to wall-clock timing.
    }

    return rttMs;
  } catch (err) {
    if (isAbortError(err) && signal?.aborted) throw err;
    if (isAbortError(err)) {
      throw new SpeedTestError("Latency probe timed out.", "ping");
    }
    throw err;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", onAbort);
  }
}

interface ThroughputUpdate {
  currentMbps: number;
  finalMbpsSoFar: number;
  progress: number;
  bytes: number;
  elapsedMs: number;
}

function computeWarmupAdjustedMbps(
  timeline: { t: number; bytes: number }[],
  totalBytes: number,
  totalElapsedMs: number,
): number {
  if (totalElapsedMs <= 0) return 0;
  const warmupEnd = WARMUP_MS;
  if (totalElapsedMs <= warmupEnd + MIN_MEASUREMENT_MS) {
    return mbpsFromBytes(totalBytes, totalElapsedMs);
  }

  // Find bytes at (or just after) warmup boundary.
  let bytesAtWarmup = 0;
  for (const point of timeline) {
    if (point.t <= warmupEnd) {
      bytesAtWarmup = point.bytes;
    } else {
      break;
    }
  }

  const measuredBytes = Math.max(0, totalBytes - bytesAtWarmup);
  const measuredMs = Math.max(1, totalElapsedMs - warmupEnd);
  const adjusted = mbpsFromBytes(measuredBytes, measuredMs);
  return adjusted > 0 ? adjusted : mbpsFromBytes(totalBytes, totalElapsedMs);
}

async function measureDownload(opts: {
  url: string;
  durationMs: number;
  concurrency: number;
  signal?: AbortSignal;
  onUpdate?: (u: ThroughputUpdate) => void;
  onSample?: (s: SpeedSample) => void;
}): Promise<{ mbps: number; bytes: number; ttfbMs: number | null }> {
  const { url, durationMs, concurrency, signal, onUpdate, onSample } = opts;
  const chunkBytes = 10_000_000; // 10 MB per request
  const startedAt = now();
  const deadline = startedAt + durationMs;
  let totalBytes = 0;
  let ttfbMs: number | null = null;
  let stopped = false;

  // Rolling window for live speed display.
  const windowSamples: { t: number; bytes: number }[] = [];
  const timeline: { t: number; bytes: number }[] = [];
  const pushWindow = (bytes: number) => {
    const t = now();
    windowSamples.push({ t, bytes });
    const cutoff = t - 3000;
    while (windowSamples.length > 1 && windowSamples[0].t < cutoff) {
      windowSamples.shift();
    }
  };
  const recordTimeline = () => {
    timeline.push({ t: now() - startedAt, bytes: totalBytes });
  };

  const getCurrentMbps = (): number => {
    if (windowSamples.length < 2) {
      const elapsed = (now() - startedAt) / 1000;
      return bytesToMbps(totalBytes, elapsed);
    }
    const first = windowSamples[0];
    const last = windowSamples[windowSamples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const db = last.bytes - first.bytes;
    if (dt <= 0) return bytesToMbps(totalBytes, (now() - startedAt) / 1000);
    return bytesToMbps(db, dt);
  };

  const controllers: AbortController[] = [];

  const report = () => {
    const elapsedMs = now() - startedAt;
    const progress = clamp01(elapsedMs / durationMs);
    const currentMbps = getCurrentMbps();
    const finalMbpsSoFar = computeWarmupAdjustedMbps(timeline, totalBytes, elapsedMs);
    onUpdate?.({ currentMbps, finalMbpsSoFar, progress, bytes: totalBytes, elapsedMs });
  };

  const sampleInterval = setInterval(() => {
    if (stopped) return;
    pushWindow(totalBytes);
    recordTimeline();
    const elapsedSec = (now() - startedAt) / 1000;
    onSample?.({ time: elapsedSec, speedMbps: getCurrentMbps(), phase: "download" });
    report();
  }, 200);

  const onAbort = () => {
    stopped = true;
    for (const c of controllers) c.abort();
  };
  signal?.addEventListener("abort", onAbort, { once: true });

  const worker = async () => {
    while (!stopped && now() < deadline) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const controller = new AbortController();
      controllers.push(controller);
      const reqStart = now();
      try {
        const res = await fetch(withCacheBuster(`${url}?bytes=${chunkBytes}`), {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
          headers: { Accept: "application/octet-stream" },
        });
        if (!res.ok) {
          if (res.status === 429 || res.status === 403) {
            throw new SpeedTestError(
              `Download test was rate-limited by the endpoint (HTTP ${res.status}). Please wait a moment and try again.`,
              "download",
            );
          }
          throw new SpeedTestError(`Download request failed with HTTP ${res.status}.`, "download");
        }
        if (!res.body) {
          const blob = await res.blob();
          totalBytes += blob.size;
          if (ttfbMs === null) ttfbMs = now() - reqStart;
          pushWindow(totalBytes);
          recordTimeline();
          continue;
        }
        const reader = res.body.getReader();
        let firstChunk = true;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            totalBytes += value.byteLength;
            if (firstChunk) {
              if (ttfbMs === null) ttfbMs = now() - reqStart;
              firstChunk = false;
            }
          }
          if (stopped || now() >= deadline) {
            try {
              await reader.cancel();
            } catch {
              // ignore
            }
            break;
          }
        }
        pushWindow(totalBytes);
        recordTimeline();
      } catch (err) {
        if (isAbortError(err) && (signal?.aborted || stopped)) {
          return;
        }
        if (err instanceof SpeedTestError && (err.message.includes("rate-limited") || err.message.includes("HTTP"))) {
          // For rate limits / hard HTTP errors, fail if we have no data; otherwise stop early and use what we have.
          if (totalBytes <= 0) throw err;
          stopped = true;
          return;
        }
        if (totalBytes > 0) {
          try {
            await sleep(200, signal);
          } catch {
            return;
          }
          continue;
        }
        throw err;
      } finally {
        const idx = controllers.indexOf(controller);
        if (idx >= 0) controllers.splice(idx, 1);
      }
    }
  };

  try {
    const workers = Array.from({ length: Math.max(1, concurrency) }, () => worker());
    await Promise.all(workers);
  } finally {
    stopped = true;
    clearInterval(sampleInterval);
    signal?.removeEventListener("abort", onAbort);
    for (const c of controllers) {
      try {
        c.abort();
      } catch {
        // ignore
      }
    }
  }

  const elapsedMs = now() - startedAt;
  if (totalBytes <= 0) {
    throw new SpeedTestError(
      "No data was downloaded. The test endpoint may be unavailable or blocked.",
      "download",
    );
  }

  recordTimeline();
  const finalMbps = computeWarmupAdjustedMbps(timeline, totalBytes, elapsedMs);
  onSample?.({ time: elapsedMs / 1000, speedMbps: finalMbps, phase: "download" });
  report();

  return { mbps: finalMbps, bytes: totalBytes, ttfbMs };
}

async function measureUpload(opts: {
  url: string;
  durationMs: number;
  concurrency: number;
  signal?: AbortSignal;
  onUpdate?: (u: ThroughputUpdate) => void;
  onSample?: (s: SpeedSample) => void;
}): Promise<{ mbps: number; bytes: number; ttfbMs: number | null }> {
  const { url, durationMs, concurrency, signal, onUpdate, onSample } = opts;
  // 4 MB payload per upload request (random bytes) to better saturate fast uplinks.
  const payloadSize = 4_000_000;
  const payload = new Uint8Array(payloadSize);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const maxChunk = 65536;
    for (let i = 0; i < payload.length; i += maxChunk) {
      crypto.getRandomValues(payload.subarray(i, Math.min(i + maxChunk, payload.length)));
    }
  } else {
    for (let i = 0; i < payload.length; i++) payload[i] = Math.floor(Math.random() * 256);
  }
  const blob = new Blob([payload], { type: "application/octet-stream" });

  const startedAt = now();
  const deadline = startedAt + durationMs;
  let completedBytes = 0;
  let ttfbMs: number | null = null;
  let stopped = false;

  const inflight = new Map<number, number>();
  let reqSeq = 0;

  const totalBytes = () => {
    let sum = completedBytes;
    for (const v of inflight.values()) sum += v;
    return sum;
  };

  const windowSamples: { t: number; bytes: number }[] = [];
  const timeline: { t: number; bytes: number }[] = [];
  const pushWindow = () => {
    const t = now();
    windowSamples.push({ t, bytes: totalBytes() });
    const cutoff = t - 3000;
    while (windowSamples.length > 1 && windowSamples[0].t < cutoff) {
      windowSamples.shift();
    }
  };
  const recordTimeline = () => {
    timeline.push({ t: now() - startedAt, bytes: totalBytes() });
  };

  const getCurrentMbps = (): number => {
    if (windowSamples.length < 2) {
      const elapsed = (now() - startedAt) / 1000;
      return bytesToMbps(totalBytes(), elapsed);
    }
    const first = windowSamples[0];
    const last = windowSamples[windowSamples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const db = last.bytes - first.bytes;
    if (dt <= 0) return bytesToMbps(totalBytes(), (now() - startedAt) / 1000);
    return bytesToMbps(db, dt);
  };

  const report = () => {
    const elapsedMs = now() - startedAt;
    const progress = clamp01(elapsedMs / durationMs);
    const bytes = totalBytes();
    onUpdate?.({
      currentMbps: getCurrentMbps(),
      finalMbpsSoFar: computeWarmupAdjustedMbps(timeline, bytes, elapsedMs),
      progress,
      bytes,
      elapsedMs,
    });
  };

  const sampleInterval = setInterval(() => {
    if (stopped) return;
    pushWindow();
    recordTimeline();
    const elapsedSec = (now() - startedAt) / 1000;
    onSample?.({ time: elapsedSec, speedMbps: getCurrentMbps(), phase: "upload" });
    report();
  }, 200);

  const activeXhrs: XMLHttpRequest[] = [];

  const abortAll = () => {
    stopped = true;
    for (const xhr of activeXhrs) {
      try {
        xhr.abort();
      } catch {
        // ignore
      }
    }
  };

  const onAbort = () => abortAll();
  signal?.addEventListener("abort", onAbort, { once: true });

  const runOne = (): Promise<void> =>
    new Promise((resolve, reject) => {
      if (stopped || now() >= deadline || signal?.aborted) {
        resolve();
        return;
      }
      const id = ++reqSeq;
      inflight.set(id, 0);
      const xhr = new XMLHttpRequest();
      activeXhrs.push(xhr);
      const reqStart = now();
      let settled = false;

      const cleanup = () => {
        const idx = activeXhrs.indexOf(xhr);
        if (idx >= 0) activeXhrs.splice(idx, 1);
      };

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          inflight.set(id, e.loaded);
          if (ttfbMs === null && e.loaded > 0) {
            ttfbMs = now() - reqStart;
          }
        }
      };

      xhr.onload = () => {
        if (settled) return;
        settled = true;
        cleanup();
        const loaded = inflight.get(id) ?? payloadSize;
        inflight.delete(id);
        if (xhr.status >= 200 && xhr.status < 400) {
          // Count full payload as successfully sent.
          completedBytes += Math.max(loaded, payloadSize);
        } else if (xhr.status === 429 || xhr.status === 403) {
          if (loaded > 0) completedBytes += loaded;
          // Signal rate limiting via rejection only if nothing measured yet.
          if (completedBytes <= 0) {
            reject(new SpeedTestError(`Upload test was rate-limited by the endpoint (HTTP ${xhr.status}).`, "upload"));
            return;
          }
          stopped = true;
        } else {
          if (loaded > 0) completedBytes += loaded;
        }
        resolve();
      };

      xhr.onerror = () => {
        if (settled) return;
        settled = true;
        cleanup();
        const loaded = inflight.get(id) ?? 0;
        inflight.delete(id);
        if (loaded > 0) completedBytes += loaded;
        if (stopped || signal?.aborted) {
          resolve();
          return;
        }
        if (completedBytes > 0) {
          resolve();
        } else {
          reject(new SpeedTestError("Upload request failed due to a network error.", "upload"));
        }
      };

      xhr.onabort = () => {
        if (settled) return;
        settled = true;
        cleanup();
        const loaded = inflight.get(id) ?? 0;
        inflight.delete(id);
        if (loaded > 0) completedBytes += loaded;
        resolve();
      };

      try {
        xhr.open("POST", withCacheBuster(url), true);
        xhr.setRequestHeader("Content-Type", "application/octet-stream");
        xhr.send(blob);
      } catch (err) {
        settled = true;
        cleanup();
        inflight.delete(id);
        reject(err);
      }
    });

  const worker = async () => {
    while (!stopped && now() < deadline) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      try {
        await runOne();
      } catch (err) {
        if (isAbortError(err) || stopped || signal?.aborted) return;
        if (completedBytes > 0) {
          try {
            await sleep(200, signal);
          } catch {
            return;
          }
          continue;
        }
        throw err;
      }
    }
  };

  try {
    const workers = Array.from({ length: Math.max(1, concurrency) }, () => worker());
    await Promise.all(workers);
  } finally {
    stopped = true;
    clearInterval(sampleInterval);
    signal?.removeEventListener("abort", onAbort);
    abortAll();
  }

  const elapsedMs = now() - startedAt;
  const bytes = totalBytes();
  if (bytes <= 0) {
    throw new SpeedTestError(
      "No data was uploaded. The upload endpoint may be unavailable or blocked.",
      "upload",
    );
  }

  recordTimeline();
  const finalMbps = computeWarmupAdjustedMbps(timeline, bytes, elapsedMs);
  onSample?.({ time: elapsedMs / 1000, speedMbps: finalMbps, phase: "upload" });
  report();

  return { mbps: finalMbps, bytes, ttfbMs };
}
