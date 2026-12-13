"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { runSpeedTest, SpeedTestError } from "@/lib/speed-test-engine";
import { DEFAULT_SETTINGS, DURATION_PRESETS, MAX_HISTORY_ITEMS } from "@/lib/constants";
import { DEFAULT_TEST_ENDPOINTS } from "@/config/test-endpoints";
import type {
  SpeedSample,
  SpeedTestSettings,
  TestEndpoints,
  TestPhase,
  TestProgress,
  TestResult,
} from "@/types/speed-test";

export interface UseSpeedTestReturn {
  phase: TestPhase;
  progress: TestProgress;
  result: TestResult | null;
  error: string | null;
  samples: SpeedSample[];
  history: TestResult[];
  settings: SpeedTestSettings;
  endpoints: TestEndpoints;
  isRunning: boolean;
  startTest: () => Promise<void>;
  cancelTest: () => void;
  reset: () => void;
  clearHistory: () => void;
  deleteHistoryItem: (id: string) => void;
  updateSettings: (patch: Partial<SpeedTestSettings>) => void;
}

const initialProgress: TestProgress = {
  phase: "idle",
  currentSpeedMbps: 0,
  overallProgress: 0,
  phaseProgress: 0,
  pingMs: null,
  jitterMs: null,
  downloadMbps: null,
  uploadMbps: null,
  statusMessage: "Ready to test",
};

export function useSpeedTest(): UseSpeedTestReturn {
  const [phase, setPhase] = useState<TestPhase>("idle");
  const [progress, setProgress] = useState<TestProgress>(initialProgress);
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [samples, setSamples] = useState<SpeedSample[]>([]);
  const [history, setHistory] = useState<TestResult[]>([]);
  const [settings, setSettings] = useState<SpeedTestSettings>(DEFAULT_SETTINGS);
  const [endpoints] = useState<TestEndpoints>(DEFAULT_TEST_ENDPOINTS);

  const abortRef = useRef<AbortController | null>(null);
  const runningRef = useRef(false);
  const lastUiUpdateRef = useRef(0);
  const pendingProgressRef = useRef<TestProgress | null>(null);
  const rafRef = useRef<number | null>(null);

  const isRunning = phase === "initializing" || phase === "ping" || phase === "download" || phase === "upload";

  const flushProgress = useCallback(() => {
    rafRef.current = null;
    const pending = pendingProgressRef.current;
    if (!pending) return;
    pendingProgressRef.current = null;
    setProgress(pending);
    setPhase(pending.phase);
  }, []);

  const scheduleProgress = useCallback(
    (next: TestProgress) => {
      pendingProgressRef.current = next;
      const now = performance.now();
      const elapsed = now - lastUiUpdateRef.current;
      // Throttle UI updates to ~10 per second to keep the gauge smooth but light.
      if (elapsed >= 100) {
        lastUiUpdateRef.current = now;
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        flushProgress();
      } else if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(() => {
          lastUiUpdateRef.current = performance.now();
          flushProgress();
        });
      }
    },
    [flushProgress],
  );

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const startTest = useCallback(async () => {
    if (runningRef.current) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    runningRef.current = true;

    setError(null);
    setResult(null);
    setSamples([]);
    setPhase("initializing");
    setProgress({ ...initialProgress, phase: "initializing", statusMessage: "Starting..." });

    const preset = DURATION_PRESETS[settings.durationMode];

    try {
      const r = await runSpeedTest({
        endpoints,
        phaseDurationMs: preset.phaseDurationMs,
        pingSamples: preset.pingSamples,
        concurrency: settings.concurrency,
        mode: settings.mode,
        signal: controller.signal,
        onProgress: (p) => {
          scheduleProgress(p);
        },
        onSample: (s) => {
          // Samples arrive ~every 200ms; updating state here keeps the chart live.
          setSamples((prev) => [...prev, s]);
        },
      });

      // Ensure final progress is applied.
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      if (r.status === "cancelled") {
        setPhase("idle");
        setProgress({
          ...initialProgress,
          statusMessage: "Test cancelled",
          pingMs: r.pingMs || null,
          downloadMbps: r.downloadMbps || null,
          uploadMbps: r.uploadMbps || null,
        });
        toast.message("Speed test cancelled");
        return;
      }

      setResult(r);
      setPhase("complete");
      setProgress({
        phase: "complete",
        currentSpeedMbps: 0,
        overallProgress: 1,
        phaseProgress: 1,
        pingMs: r.pingMs,
        jitterMs: r.jitterMs,
        downloadMbps: r.downloadMbps,
        uploadMbps: r.uploadMbps,
        statusMessage: "Test complete",
      });
      setHistory((prev) => [r, ...prev].slice(0, MAX_HISTORY_ITEMS));
      toast.success("Speed test complete");
    } catch (err) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const message =
        err instanceof SpeedTestError
          ? err.message
          : err instanceof Error
            ? err.message
            : "The speed test failed unexpectedly.";
      setError(message);
      setPhase("error");
      setProgress((prev) => ({
        ...prev,
        phase: "error",
        currentSpeedMbps: 0,
        statusMessage: message,
      }));
      toast.error("Speed test failed", { description: message });
    } finally {
      runningRef.current = false;
      abortRef.current = null;
    }
  }, [endpoints, scheduleProgress, settings.concurrency, settings.durationMode, settings.mode]);

  const cancelTest = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    runningRef.current = false;
    setPhase("idle");
    setProgress(initialProgress);
    setResult(null);
    setError(null);
    setSamples([]);
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  const deleteHistoryItem = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const updateSettings = useCallback((patch: Partial<SpeedTestSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  return useMemo(
    () => ({
      phase,
      progress,
      result,
      error,
      samples,
      history,
      settings,
      endpoints,
      isRunning,
      startTest,
      cancelTest,
      reset,
      clearHistory,
      deleteHistoryItem,
      updateSettings,
    }),
    [
      phase,
      progress,
      result,
      error,
      samples,
      history,
      settings,
      endpoints,
      isRunning,
      startTest,
      cancelTest,
      reset,
      clearHistory,
      deleteHistoryItem,
      updateSettings,
    ],
  );
}
