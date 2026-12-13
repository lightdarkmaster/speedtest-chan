import type { ConnectionQuality, SpeedUnit } from "@/types/speed-test";
import { QUALITY_THRESHOLDS } from "@/lib/constants";

export function bytesToMbps(bytes: number, seconds: number): number {
  if (seconds <= 0) return 0;
  return (bytes * 8) / seconds / 1_000_000;
}

export function formatSpeed(mbps: number, unit: SpeedUnit): { value: string; unit: SpeedUnit } {
  switch (unit) {
    case "Mbps":
      return { value: formatNumber(mbps, mbps >= 100 ? 0 : mbps >= 10 ? 1 : 2), unit };
    case "MB/s":
      return {
        value: formatNumber(mbps / 8, mbps / 8 >= 100 ? 0 : mbps / 8 >= 10 ? 1 : 2),
        unit,
      };
    case "Gbps":
      return { value: formatNumber(mbps / 1000, mbps / 1000 >= 1 ? 2 : 3), unit };
  }
}

export function convertMbps(valueMbps: number, unit: SpeedUnit): number {
  switch (unit) {
    case "Mbps":
      return valueMbps;
    case "MB/s":
      return valueMbps / 8;
    case "Gbps":
      return valueMbps / 1000;
  }
}

export function unitLabel(unit: SpeedUnit): string {
  return unit;
}

function formatNumber(n: number, decimals: number): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  return n.toFixed(decimals);
}

export function calculateJitter(samples: number[]): number {
  if (samples.length < 2) return 0;
  let totalDiff = 0;
  for (let i = 1; i < samples.length; i++) {
    totalDiff += Math.abs(samples[i] - samples[i - 1]);
  }
  return totalDiff / (samples.length - 1);
}

export function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

export function getConnectionQuality(downloadMbps: number, pingMs: number): ConnectionQuality {
  if (downloadMbps >= QUALITY_THRESHOLDS.excellent.minDownload && pingMs <= QUALITY_THRESHOLDS.excellent.maxPing) {
    return "excellent";
  }
  if (downloadMbps >= QUALITY_THRESHOLDS.veryGood.minDownload && pingMs <= QUALITY_THRESHOLDS.veryGood.maxPing) {
    return "very-good";
  }
  if (downloadMbps >= QUALITY_THRESHOLDS.good.minDownload && pingMs <= QUALITY_THRESHOLDS.good.maxPing) {
    return "good";
  }
  if (downloadMbps >= QUALITY_THRESHOLDS.fair.minDownload && pingMs <= QUALITY_THRESHOLDS.fair.maxPing) {
    return "fair";
  }
  return "poor";
}

export function qualityLabel(quality: ConnectionQuality): string {
  switch (quality) {
    case "excellent":
      return "Excellent";
    case "very-good":
      return "Very Good";
    case "good":
      return "Good";
    case "fair":
      return "Fair";
    case "poor":
      return "Poor";
  }
}

export function qualityDescription(quality: ConnectionQuality): string {
  switch (quality) {
    case "excellent":
      return "Your connection is strong for demanding online activities.";
    case "very-good":
      return "Your connection should handle most online activities smoothly.";
    case "good":
      return "Your connection is suitable for everyday use with occasional limits on heavier tasks.";
    case "fair":
      return "Your connection may struggle with high-quality streaming or large downloads.";
    case "poor":
      return "Your connection may feel slow for many common online activities.";
  }
}

export function qualityColor(quality: ConnectionQuality): string {
  switch (quality) {
    case "excellent":
      return "text-emerald-400";
    case "very-good":
      return "text-cyan-400";
    case "good":
      return "text-blue-400";
    case "fair":
      return "text-amber-400";
    case "poor":
      return "text-rose-400";
  }
}

export function getActivityRatings(downloadMbps: number, uploadMbps: number, pingMs: number) {
  return [
    {
      name: "Web browsing",
      rating: downloadMbps >= 5 && pingMs <= 100 ? "Great" : downloadMbps >= 2 ? "Okay" : "Limited",
      detail: "Loading pages, email, and social feeds.",
    },
    {
      name: "Video streaming",
      rating: downloadMbps >= 25 ? "4K ready" : downloadMbps >= 10 ? "HD ready" : downloadMbps >= 5 ? "SD ready" : "Limited",
      detail: "Higher speeds help with HD/4K and fewer pauses.",
    },
    {
      name: "Video calls",
      rating: uploadMbps >= 5 && pingMs <= 80 ? "Smooth" : uploadMbps >= 2 && pingMs <= 150 ? "Usable" : "Choppy",
      detail: "Depends on both upload speed and latency.",
    },
    {
      name: "Online gaming",
      rating: pingMs <= 30 && downloadMbps >= 15 ? "Excellent" : pingMs <= 60 && downloadMbps >= 10 ? "Good" : pingMs <= 100 ? "Playable" : "Laggy",
      detail: "Low ping matters most; speed helps with downloads/updates.",
    },
    {
      name: "Large downloads",
      rating: downloadMbps >= 100 ? "Very fast" : downloadMbps >= 25 ? "Fast" : downloadMbps >= 10 ? "Moderate" : "Slow",
      detail: "Files and game updates complete faster with higher download speeds.",
    },
  ];
}
