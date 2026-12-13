"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SpeedSample, SpeedUnit } from "@/types/speed-test";
import { convertMbps } from "@/lib/speed-calculator";

interface NetworkChartProps {
  samples: SpeedSample[];
  unit: SpeedUnit;
}

interface ChartPoint {
  index: number;
  label: string;
  download: number | null;
  upload: number | null;
}

function formatUnitValue(mbps: number, unit: SpeedUnit): number {
  const v = convertMbps(mbps, unit);
  return Number(v.toFixed(unit === "Gbps" ? 3 : 2));
}

export function NetworkChart({ samples, unit }: NetworkChartProps) {
  const data = useMemo<ChartPoint[]>(() => {
    let downloadCount = 0;
    let uploadCount = 0;
    return samples.map((s, index) => {
      if (s.phase === "download") downloadCount++;
      if (s.phase === "upload") uploadCount++;
      const phaseTime = s.phase === "download" ? downloadCount : uploadCount;
      return {
        index,
        label: `${s.phase === "download" ? "D" : "U"} ${phaseTime}`,
        download: s.phase === "download" ? formatUnitValue(s.speedMbps, unit) : null,
        upload: s.phase === "upload" ? formatUnitValue(s.speedMbps, unit) : null,
      };
    });
  }, [samples, unit]);

  const hasData = data.length > 0;

  return (
    <div className="h-[260px] w-full sm:h-[320px]" role="img" aria-label="Speed test chart showing download and upload throughput samples over time.">
      {hasData ? (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="downloadFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.45} />
                <stop offset="100%" stopColor="#22D3EE" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="uploadFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#A78BFA" stopOpacity={0.45} />
                <stop offset="100%" stopColor="#A78BFA" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 4" stroke="rgba(148,163,184,0.12)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "#93A4BF", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "rgba(148,163,184,0.15)" }}
              minTickGap={24}
            />
            <YAxis
              tick={{ fill: "#93A4BF", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={45}
              unit=""
            />
            <Tooltip
              contentStyle={{
                background: "rgba(15, 23, 42, 0.95)",
                border: "1px solid rgba(148,163,184,0.2)",
                borderRadius: "12px",
                color: "#F8FAFC",
                fontSize: "12px",
              }}
              labelStyle={{ color: "#93A4BF" }}
              formatter={(value, name) => {
                if (value === undefined || value === null || Array.isArray(value)) return ["-", String(name ?? "")];
                const label = name === "download" ? "Download" : "Upload";
                return [`${Number(value).toFixed(2)} ${unit}`, label];
              }}
            />
            <Area
              type="monotone"
              dataKey="download"
              stroke="#22D3EE"
              strokeWidth={2.5}
              fill="url(#downloadFill)"
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
              name="download"
            />
            <Area
              type="monotone"
              dataKey="upload"
              stroke="#A78BFA"
              strokeWidth={2.5}
              fill="url(#uploadFill)"
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
              name="upload"
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="relative flex h-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-border/70 bg-background/20">
          <div className="absolute inset-0 opacity-40" aria-hidden="true">
            <svg className="h-full w-full" viewBox="0 0 600 240" preserveAspectRatio="none">
              <defs>
                <linearGradient id="emptyLine" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#22D3EE" stopOpacity="0" />
                  <stop offset="50%" stopColor="#22D3EE" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 170 C 60 170, 80 120, 140 125 C 200 130, 220 80, 280 90 C 340 100, 360 150, 420 140 C 480 130, 520 105, 600 115" fill="none" stroke="url(#emptyLine)" strokeWidth="2" />
              <path d="M0 200 C 70 200, 90 165, 150 168 C 210 171, 240 145, 300 150 C 360 155, 390 185, 450 178 C 510 171, 540 160, 600 162" fill="none" stroke="rgba(167,139,250,0.18)" strokeWidth="2" />
              {[0,1,2,3,4].map((i) => (
                <line key={i} x1="0" y1={40 + i * 40} x2="600" y2={40 + i * 40} stroke="rgba(148,163,184,0.08)" />
              ))}
            </svg>
          </div>
          <div className="relative text-center px-6">
            <p className="text-sm font-medium text-foreground/90">Live throughput chart</p>
            <p className="mt-1 text-sm text-muted-foreground">Download and upload samples will appear here during the test.</p>
          </div>
        </div>
      )}
    </div>
  );
}
