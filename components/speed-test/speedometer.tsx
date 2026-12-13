"use client";

import { useId, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { formatSpeed } from "@/lib/speed-calculator";
import type { SpeedUnit, TestPhase } from "@/types/speed-test";

interface SpeedometerProps {
  phase: TestPhase;
  speedMbps: number;
  pingMs: number | null;
  unit: SpeedUnit;
  progress: number; // 0-1 overall
  onStart: () => void;
  onCancel: () => void;
}

const SCALE_MAX = 1000;
const START_ANGLE = -120;
const END_ANGLE = 120;
const SWEEP = END_ANGLE - START_ANGLE;

const SCALE_ANCHORS: { value: number; t: number }[] = [
  { value: 0, t: 0 },
  { value: 5, t: 0.075 },
  { value: 10, t: 0.15 },
  { value: 50, t: 0.29 },
  { value: 100, t: 0.43 },
  { value: 250, t: 0.59 },
  { value: 500, t: 0.75 },
  { value: 750, t: 0.875 },
  { value: 1000, t: 1 },
];

const LABELS = [0, 5, 10, 50, 100, 250, 500, 750, 1000];

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function speedToT(speedMbps: number): number {
  const v = clamp(speedMbps, 0, SCALE_MAX);
  for (let i = 0; i < SCALE_ANCHORS.length - 1; i++) {
    const a = SCALE_ANCHORS[i];
    const b = SCALE_ANCHORS[i + 1];
    if (v >= a.value && v <= b.value) {
      const local = (v - a.value) / (b.value - a.value || 1);
      return a.t + local * (b.t - a.t);
    }
  }
  return 1;
}

function speedToAngle(speedMbps: number): number {
  return START_ANGLE + speedToT(speedMbps) * SWEEP;
}

function round(n: number, decimals = 3) {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: round(cx + r * Math.cos(rad)),
    y: round(cy + r * Math.sin(rad)),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const sweep = endAngle - startAngle;
  const largeArcFlag = Math.abs(sweep) <= 180 ? "0" : "1";
  const sweepFlag = sweep >= 0 ? "1" : "0";
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} ${sweepFlag} ${end.x} ${end.y}`;
}

function formatSpeedValue(mbps: number, unit: SpeedUnit): string {
  const { value } = formatSpeed(mbps, unit);
  return value;
}

const STATUS_TEXT: Record<TestPhase, string> = {
  idle: "Ready to test your connection",
  initializing: "Connecting to test endpoint...",
  ping: "Measuring latency...",
  download: "Testing download speed...",
  upload: "Testing upload speed...",
  complete: "Test complete",
  error: "Test could not be completed",
};

export function Speedometer({ phase, speedMbps, pingMs, unit, progress: _progress, onStart, onCancel }: SpeedometerProps) {
  void _progress;
  const uid = useId().replace(/:/g, "");
  const showIdle = phase === "idle";

  // During ping we don't show Mbps as speed; keep needle at 0.
  const gaugeSpeed = phase === "ping" || phase === "initializing" ? 0 : speedMbps;
  const angle = speedToAngle(gaugeSpeed);
  const fillPct = clamp(speedToT(gaugeSpeed) * 100, 0, 100);

  const cx = 200;
  const cy = 195;
  const radius = 148;
  const trackWidth = 18;

  const arcTrack = useMemo(() => describeArc(cx, cy, radius, START_ANGLE, END_ANGLE), []);

  // Tick marks
  const ticks = useMemo(() => {
    const items: { angle: number; major: boolean; value?: number }[] = [];
    // Minor ticks every 1 unit in 0-10, 10 in 10-100, 50 in 100-500, 50 in 500-1000 - but keep simple.
    const minorSteps: number[] = [];
    for (let v = 0; v <= 10; v += 1) minorSteps.push(v);
    for (let v = 20; v < 50; v += 10) minorSteps.push(v);
    for (let v = 60; v < 100; v += 10) minorSteps.push(v);
    for (let v = 150; v < 250; v += 50) minorSteps.push(v);
    for (let v = 300; v < 500; v += 50) minorSteps.push(v);
    for (let v = 550; v < 750; v += 50) minorSteps.push(v);
    for (let v = 800; v < 1000; v += 50) minorSteps.push(v);
    for (let v = 0; v <= 1000; v += 250) {
      // ensure majors included
      if (!minorSteps.includes(v)) minorSteps.push(v);
    }
    [0, 5, 10, 50, 100, 250, 500, 750, 1000].forEach((v) => {
      if (!minorSteps.includes(v)) minorSteps.push(v);
    });
    const unique = Array.from(new Set(minorSteps)).sort((a, b) => a - b);
    for (const v of unique) {
      const a = speedToAngle(v);
      const major = LABELS.includes(v);
      items.push({ angle: a, major, value: major ? v : undefined });
    }
    return items;
  }, []);

  const needleLength = radius - 28;
  const displayAngle = phase === "ping" || phase === "initializing" || phase === "idle" ? START_ANGLE : angle;

  const displayValue =
    phase === "idle" || phase === "initializing" || phase === "ping"
      ? "0.00"
      : formatSpeedValue(gaugeSpeed, unit);

  const displayUnit = unit;
  const arcVisible = (phase === "download" || phase === "upload" || phase === "complete") && gaugeSpeed > 0;

  return (
    <div className="relative mx-auto w-full max-w-[620px] select-none">
      <div className="absolute inset-x-[12%] top-[8%] h-[60%] rounded-full bg-blue-500/5 blur-3xl" aria-hidden="true" />
      <svg
        viewBox="0 0 400 310"
        className="relative z-10 mx-auto w-full"
        role="img"
        aria-label={`Speedometer. Phase: ${phase}. ${phase === "ping" ? `Ping ${pingMs ?? "—"} milliseconds.` : `Speed ${displayValue} ${displayUnit}.`}`}
      >
        <defs>
          <linearGradient
            id={`${uid}-arc`}
            gradientUnits="userSpaceOnUse"
            x1={cx - radius}
            y1={cy}
            x2={cx + radius}
            y2={cy}
          >
            <stop offset="0%" stopColor="#06b6d4" />
            <stop offset="20%" stopColor="#3b82f6" />
            <stop offset="45%" stopColor="#6366f1" />
            <stop offset="70%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
          <linearGradient
            id={`${uid}-arcGlow`}
            gradientUnits="userSpaceOnUse"
            x1={cx - radius}
            y1={cy}
            x2={cx + radius}
            y2={cy}
          >
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="50%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#f472b6" />
          </linearGradient>
          <filter
            id={`${uid}-glow`}
            filterUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="400"
            height="310"
          >
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter
            id={`${uid}-softGlow`}
            filterUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="400"
            height="310"
          >
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id={`${uid}-pivot`} cx="35%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="45%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#334155" />
          </radialGradient>
        </defs>

        {/* Inactive track */}
        <path
          d={arcTrack}
          fill="none"
          stroke="rgba(71,85,105,0.35)"
          strokeWidth={trackWidth}
          strokeLinecap="round"
          pathLength={100}
        />

        {/* Active arc glow */}
        {arcVisible && (
          <path
            d={arcTrack}
            fill="none"
            stroke={`url(#${uid}-arcGlow)`}
            strokeWidth={trackWidth}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={100}
            strokeDashoffset={100 - fillPct}
            opacity={0.55}
            filter={`url(#${uid}-glow)`}
            style={{ transition: "stroke-dashoffset 220ms ease-out, opacity 200ms ease" }}
          />
        )}
        {/* Active arc */}
        {arcVisible && (
          <path
            d={arcTrack}
            fill="none"
            stroke={`url(#${uid}-arc)`}
            strokeWidth={trackWidth}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={100}
            strokeDashoffset={100 - fillPct}
            opacity={1}
            filter={`url(#${uid}-softGlow)`}
            style={{ transition: "stroke-dashoffset 220ms ease-out, opacity 200ms ease" }}
          />
        )}

        {/* Tick marks */}
        {ticks.map((tick, i) => {
          const outerR = radius + trackWidth / 2 + 10;
          const innerR = tick.major ? radius + trackWidth / 2 + 2 : radius + trackWidth / 2 + 5;
          const p1 = polarToCartesian(cx, cy, innerR, tick.angle);
          const p2 = polarToCartesian(cx, cy, outerR, tick.angle);
          const isActive = arcVisible && tick.angle <= angle;
          return (
            <line
              key={i}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={isActive ? "#c4b5fd" : tick.major ? "rgba(226,232,240,0.72)" : "rgba(148,163,184,0.35)"}
              strokeWidth={tick.major ? 1.6 : 0.8}
              strokeLinecap="round"
            />
          );
        })}

        {/* Labels */}
        {LABELS.map((v) => {
          const a = speedToAngle(v);
          const p = polarToCartesian(cx, cy, radius + trackWidth / 2 + 24, a);
          return (
            <text
              key={v}
              x={p.x}
              y={p.y}
              fontSize="10"
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-muted-foreground font-sans"
            >
              {v >= 1000 ? `${v / 1000}k` : v}
            </text>
          );
        })}

        {/* Needle */}
        <g
          style={{
            transform: `rotate(${displayAngle}deg)`,
            transformOrigin: `${cx}px ${cy}px`,
            transition: "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <line
            x1={cx}
            y1={cy + 18}
            x2={cx}
            y2={cy - needleLength}
            stroke="rgba(226,232,240,0.88)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <line
            x1={cx}
            y1={cy + 18}
            x2={cx}
            y2={cy - needleLength + 18}
            stroke="rgba(255,255,255,0.25)"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>

        {/* Pivot */}
        <circle cx={cx} cy={cy} r="11" fill="#1e293b" stroke="rgba(148,163,184,0.35)" strokeWidth="1" />
        <circle cx={cx} cy={cy} r="7" fill={`url(#${uid}-pivot)`} />
        <circle cx={cx} cy={cy} r="2.5" fill="#e2e8f0" />

        {/* Speed readout */}
        <text
          x={cx}
          y={258}
          textAnchor="middle"
          className="fill-foreground font-sans"
          fontSize="56"
          fontWeight="500"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {displayValue}
        </text>
        <text
          x={cx}
          y={282}
          textAnchor="middle"
          className="fill-muted-foreground font-sans"
          fontSize="14"
          letterSpacing="0.04em"
        >
          {displayUnit}
        </text>
      </svg>

      {/* GO / controls overlay (HTML for accessibility & interaction) */}
      <div className="mt-1 flex flex-col items-center gap-3 relative z-20">
        <AnimatePresence mode="wait">
          {showIdle ? (
            <motion.div
              key="idle-actions"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="flex flex-col items-center gap-3"
            >
              <button
                onClick={onStart}
                className="group relative inline-flex min-w-[140px] items-center justify-center rounded-full px-8 py-3 text-sm font-semibold tracking-[0.18em] text-white outline-none transition-all focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                aria-label="Start speed test"
              >
                <span className="absolute inset-0 rounded-full bg-gradient-to-r from-cyan-500 via-blue-500 to-violet-500 opacity-90 transition-opacity group-hover:opacity-100" />
                <span className="absolute inset-0 rounded-full blur-md bg-gradient-to-r from-cyan-500/40 via-blue-500/30 to-violet-500/40 opacity-60 group-hover:opacity-90 transition-opacity" />
                <span className="absolute inset-px rounded-full bg-slate-950/25" />
                <span className="relative">GO</span>
              </button>
              <p className="text-sm text-muted-foreground">{STATUS_TEXT.idle}</p>
            </motion.div>
          ) : phase === "complete" || phase === "error" ? (
            <motion.div
              key="done-actions"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="flex flex-col items-center gap-3"
            >
              <button
                onClick={onStart}
                className="inline-flex items-center justify-center rounded-full border border-border/80 bg-background/50 px-6 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Test again"
              >
                Test again
              </button>
              <p className="text-sm text-muted-foreground">{STATUS_TEXT[phase]}</p>
            </motion.div>
          ) : (
            <motion.div
              key="running-actions"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="flex flex-col items-center gap-3"
            >
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{STATUS_TEXT[phase]}</span>
              </div>
              <button
                onClick={onCancel}
                className="rounded-full border border-border/80 bg-background/40 px-4 py-1.5 text-xs font-medium text-muted-foreground transition-all hover:bg-muted hover:text-foreground"
              >
                Cancel test
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
