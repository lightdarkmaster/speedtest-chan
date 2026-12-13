"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  Gauge,
  Wifi,
  Activity,
  RotateCcw,
  Info,
} from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Speedometer } from "@/components/speed-test/speedometer";
import { MetricCard } from "@/components/speed-test/metric-card";
import { NetworkChart } from "@/components/speed-test/network-chart";
import { HistoryList } from "@/components/history/history-list";
import { NetworkInformation } from "@/components/network/network-information";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useSpeedTest } from "@/hooks/use-speed-test";
import {
  formatSpeed,
  getActivityRatings,
  getConnectionQuality,
  qualityColor,
  qualityDescription,
  qualityLabel,
} from "@/lib/speed-calculator";
import { cn } from "@/lib/utils";
import type { TestPhase } from "@/types/speed-test";

function phaseIndex(phase: TestPhase): number {
  const order: TestPhase[] = ["idle", "initializing", "ping", "download", "upload", "complete", "error"];
  return order.indexOf(phase);
}

function playCompletionTone() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // ignore audio errors
  }
}

export function SpeedTestDashboard() {
  const {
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
  } = useSpeedTest();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const lastCompletedIdRef = useRef<string | null>(null);
  const autoRestartTimerRef = useRef<number | null>(null);

  // Sound effect on completion
  useEffect(() => {
    if (result?.status === "complete" && settings.soundEffects && result.id !== lastCompletedIdRef.current) {
      lastCompletedIdRef.current = result.id;
      playCompletionTone();
    }
  }, [result, settings.soundEffects]);

  // Auto restart
  useEffect(() => {
    if (autoRestartTimerRef.current) {
      window.clearTimeout(autoRestartTimerRef.current);
      autoRestartTimerRef.current = null;
    }
    if (settings.autoRestart && phase === "complete" && result?.status === "complete") {
      autoRestartTimerRef.current = window.setTimeout(() => {
        void startTest();
      }, 3000);
    }
    return () => {
      if (autoRestartTimerRef.current) {
        window.clearTimeout(autoRestartTimerRef.current);
        autoRestartTimerRef.current = null;
      }
    };
  }, [phase, result, settings.autoRestart, startTest]);

  const showDownload = (progress.downloadMbps !== null) || (result !== null && samples.some((s) => s.phase === "download"));
  const showUpload = (progress.uploadMbps !== null) || (result !== null && samples.some((s) => s.phase === "upload"));

  const displaySpeed =
    phase === "download"
      ? progress.currentSpeedMbps
      : phase === "upload"
        ? progress.currentSpeedMbps
        : phase === "complete"
          ? (showUpload ? (result?.uploadMbps ?? 0) : (result?.downloadMbps ?? 0))
          : 0;
  const downloadDisplay = formatSpeed(progress.downloadMbps ?? result?.downloadMbps ?? 0, settings.unit);
  const uploadDisplay = formatSpeed(progress.uploadMbps ?? result?.uploadMbps ?? 0, settings.unit);
  const pingValue = progress.pingMs ?? result?.pingMs ?? null;
  const jitterValue = progress.jitterMs ?? result?.jitterMs ?? null;

  const quality = result && result.status === "complete"
    ? getConnectionQuality(result.downloadMbps || 0, result.pingMs || 0)
    : null;

  const activities = result && result.status === "complete"
    ? getActivityRatings(result.downloadMbps, result.uploadMbps, result.pingMs)
    : null;

  const stageStates = {
    ping: phase === "ping" ? "active" : pingValue !== null && phaseIndex(phase) > phaseIndex("ping") ? "done" : "idle",
    download:
      phase === "download"
        ? "active"
        : showDownload && (phase === "complete" || phase === "upload" || (phase === "error" && progress.downloadMbps !== null))
          ? "done"
          : "idle",
    upload:
      phase === "upload"
        ? "active"
        : showUpload && (phase === "complete" || (phase === "error" && progress.uploadMbps !== null))
          ? "done"
          : "idle",
  } as const;

  return (
    <div className="min-h-full flex flex-col app-bg">
      <div className="pointer-events-none fixed inset-0 grid-overlay opacity-60" aria-hidden="true" />
      <Navbar onOpenSettings={() => setSettingsOpen(true)} />

      <main className="relative flex-1">
        <section id="test" className="mx-auto max-w-7xl px-4 pb-8 pt-8 sm:px-6 sm:pt-12 lg:px-8 lg:pt-16">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="secondary" className="mb-4 border-border/80 bg-background/50 text-muted-foreground">
              <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Real browser-based network measurement
            </Badge>
            <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Test your internet{" "}
              <span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-violet-400 bg-clip-text text-transparent">
                speed
              </span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              Measure download, upload, ping, and jitter in real time. Results are estimates based on your device,
              browser, and the selected test endpoint.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
            <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/35 p-4 shadow-[0_24px_80px_rgba(0,0,0,0.20)] backdrop-blur-sm sm:p-6 lg:p-8">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" aria-hidden="true" />
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Connection test</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Endpoint: {endpoints.label} <span className="text-muted-foreground/60">·</span> {settings.mode === "full" ? "Full test" : settings.mode === "download-only" ? "Download only" : "Upload only"}</p>
                </div>
                <div className="flex items-center gap-2">
                  {isRunning ? (
                    <Badge variant="success">Live</Badge>
                  ) : phase === "complete" ? (
                    <Badge variant="default">Complete</Badge>
                  ) : phase === "error" ? (
                    <Badge variant="danger">Error</Badge>
                  ) : (
                    <Badge variant="secondary">Ready</Badge>
                  )}
                </div>
              </div>

              <Speedometer
                phase={phase}
                speedMbps={displaySpeed}
                pingMs={pingValue}
                unit={settings.unit}
                progress={progress.overallProgress}
                onStart={() => void startTest()}
                onCancel={cancelTest}
              />
              <p className="sr-only" aria-live="polite" aria-atomic="true">
                {progress.statusMessage}
              </p>

              <div className="mt-8 grid grid-cols-3 gap-3">
                <StagePill
                  label="Ping"
                  value={pingValue !== null ? `${pingValue.toFixed(0)} ms` : "—"}
                  icon={Activity}
                  state={stageStates.ping}
                  color="emerald"
                />
                <StagePill
                  label="Download"
                  value={showDownload ? `${downloadDisplay.value} ${downloadDisplay.unit}` : "—"}
                  icon={ArrowDown}
                  state={stageStates.download}
                  color="cyan"
                />
                <StagePill
                  label="Upload"
                  value={showUpload ? `${uploadDisplay.value} ${uploadDisplay.unit}` : "—"}
                  icon={ArrowUp}
                  state={stageStates.upload}
                  color="violet"
                />
              </div>

              {error && phase === "error" && (
                <div className="mt-6 rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4">
                  <div className="flex items-start gap-3">
                    <Info className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-foreground">Test could not be completed</p>
                      <p className="text-sm leading-6 text-muted-foreground">{error}</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button size="sm" onClick={() => void startTest()}>
                          <RotateCcw className="h-4 w-4" />
                          Try again
                        </Button>
                        <Button size="sm" variant="outline" onClick={reset}>
                          Reset
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <MetricCard
                  label="Download"
                  value={showDownload ? downloadDisplay.value : "—"}
                  unit={downloadDisplay.unit}
                  icon={ArrowDown}
                  accent="cyan"
                  active={phase === "download"}
                  description={phase === "download" ? "Measuring how fast you can receive data." : "How fast you can receive data."}
                />
                <MetricCard
                  label="Upload"
                  value={showUpload ? uploadDisplay.value : "—"}
                  unit={uploadDisplay.unit}
                  icon={ArrowUp}
                  accent="violet"
                  active={phase === "upload"}
                  description={phase === "upload" ? "Measuring how fast you can send data." : "How fast you can send data."}
                />
                <MetricCard
                  label="Ping"
                  value={pingValue !== null ? pingValue.toFixed(0) : "—"}
                  unit="ms"
                  icon={Activity}
                  accent="emerald"
                  active={phase === "ping"}
                  description="Round-trip response time."
                  subValue={result?.latency ? `Min ${result.latency.min.toFixed(0)} ms · Max ${result.latency.max.toFixed(0)} ms` : undefined}
                />
                <MetricCard
                  label="Jitter"
                  value={jitterValue !== null ? jitterValue.toFixed(0) : "—"}
                  unit="ms"
                  icon={Gauge}
                  accent="amber"
                  active={phase === "ping"}
                  description="Variation between latency measurements."
                />
              </div>

              <Card className="bg-card/60">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <CardTitle className="text-lg">Live performance</CardTitle>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Real-time throughput samples collected during the test.
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cyan-400" />Download</span>
                      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-violet-400" />Upload</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <NetworkChart samples={samples} unit={settings.unit} />
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Results */}
        <section id="results" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-accent-2">Results</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Your connection details
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                A summary of your latest test. Results are not saved after a page refresh.
              </p>
            </div>
            {result && result.status === "complete" && (
              <Button variant="outline" onClick={() => void startTest()} disabled={isRunning}>
                <RotateCcw className="h-4 w-4" />
                Test again
              </Button>
            )}
          </div>

          <AnimatePresence mode="wait">
            {result && result.status === "complete" ? (
              <motion.div
                key={result.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
                  <Card className="bg-card/60">
                    <CardHeader>
                      <CardTitle className="text-lg">Connection quality</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div className="flex items-center gap-4">
                        <div className={cn("text-3xl font-semibold tracking-tight", quality ? qualityColor(quality) : "text-foreground")}>
                          {quality ? qualityLabel(quality) : "—"}
                        </div>
                        {quality && (
                          <Badge
                            variant={
                              quality === "excellent" || quality === "very-good"
                                ? "success"
                                : quality === "good"
                                  ? "default"
                                  : quality === "fair"
                                    ? "warning"
                                    : "danger"
                            }
                          >
                            Based on download + ping
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm leading-6 text-muted-foreground">
                        {quality ? qualityDescription(quality) : "Run a test to see your connection quality."}
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {activities?.map((a) => (
                          <div key={a.name} className="rounded-xl border border-border/60 bg-background/20 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-medium text-foreground">{a.name}</p>
                              <span className="text-xs font-medium text-accent-2">{a.rating}</span>
                            </div>
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">{a.detail}</p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-card/60">
                    <CardHeader>
                      <CardTitle className="text-lg">Test details</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <dl className="grid grid-cols-2 gap-4">
                        <Detail label="Download" value={showDownload ? `${formatSpeed(result.downloadMbps, settings.unit).value} ${formatSpeed(result.downloadMbps, settings.unit).unit}` : "Not tested"} />
                        <Detail label="Upload" value={showUpload ? `${formatSpeed(result.uploadMbps, settings.unit).value} ${formatSpeed(result.uploadMbps, settings.unit).unit}` : "Not tested"} />
                        <Detail label="Ping (avg)" value={`${result.pingMs.toFixed(0)} ms`} />
                        <Detail label="Jitter" value={`${result.jitterMs.toFixed(0)} ms`} />
                        <Detail label="Min latency" value={result.latency ? `${result.latency.min.toFixed(0)} ms` : "—"} />
                        <Detail label="Max latency" value={result.latency ? `${result.latency.max.toFixed(0)} ms` : "—"} />
                        <Detail label="Download latency" value={result.downloadLatencyMs ? `${result.downloadLatencyMs.toFixed(0)} ms` : "—"} />
                        <Detail label="Upload latency" value={result.uploadLatencyMs ? `${result.uploadLatencyMs.toFixed(0)} ms` : "—"} />
                        <Detail label="Test duration" value={`${result.durationSeconds.toFixed(1)} s`} />
                        <Detail label="Server" value={result.serverLabel} />
                        <Detail label="Date & time" value={new Date(result.timestamp).toLocaleString()} />
                        <Detail label="Status" value="Completed" />
                      </dl>
                      <p className="mt-5 text-xs leading-5 text-muted-foreground">
                        These values are measured estimates. Browser-based tests can be affected by Wi-Fi quality, device load,
                        browser overhead, and endpoint location.
                      </p>
                    </CardContent>
                  </Card>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="no-result"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="rounded-2xl border border-dashed border-border/80 bg-card/30 px-6 py-12 text-center"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                  <Wifi className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-foreground">No completed test yet</h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                  Run a speed test to see your download speed, upload speed, ping, jitter, and connection quality assessment.
                </p>
                <Button className="mt-5" onClick={() => void startTest()} disabled={isRunning}>
                  Start test
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* History & Network */}
        <section id="history" className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
          <HistoryList history={history} unit={settings.unit} onClear={clearHistory} onDelete={deleteHistoryItem} />
          <NetworkInformation endpoints={endpoints} />
        </section>
      </main>

      <Footer />

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onUpdate={updateSettings}
        disabled={isRunning}
      />
    </div>
  );
}

function StagePill({
  label,
  value,
  icon: Icon,
  state,
  color,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  state: "idle" | "active" | "done";
  color: "emerald" | "cyan" | "violet";
}) {
  const colorMap = {
    emerald: {
      active: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
      done: "text-emerald-400",
      icon: "text-emerald-400",
    },
    cyan: {
      active: "border-cyan-400/30 bg-cyan-400/10 text-cyan-300",
      done: "text-cyan-400",
      icon: "text-cyan-400",
    },
    violet: {
      active: "border-violet-400/30 bg-violet-400/10 text-violet-300",
      done: "text-violet-400",
      icon: "text-violet-400",
    },
  } as const;
  const c = colorMap[color];

  return (
    <div
      className={cn(
        "rounded-2xl border px-3 py-3 sm:px-4 transition-all duration-300",
        state === "active"
          ? c.active
          : "border-border/70 bg-background/20 text-muted-foreground",
      )}
    >
      <div className="flex items-center gap-2">
        <Icon className={cn("h-4 w-4", state === "idle" ? "text-muted-foreground" : c.icon)} />
        <span className="text-xs font-medium uppercase tracking-wider">{label}</span>
        {state === "active" && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-current animate-pulse" />}
        {state === "done" && <span className="ml-auto text-[10px] uppercase tracking-wider opacity-80">Done</span>}
      </div>
      <p className={cn("mt-2 font-mono text-sm font-semibold tabular-nums sm:text-base", state === "idle" ? "text-muted-foreground" : "text-foreground")}>
        {value}
      </p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-border/50 pb-3 last:border-0 last:pb-0">
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-foreground break-words">{value}</dd>
    </div>
  );
}
