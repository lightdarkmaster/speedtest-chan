import type { BrowserInfo } from "@/types/speed-test";

export function getBrowserInfo(): BrowserInfo {
  if (typeof navigator === "undefined") {
    return { browser: "Unknown", os: "Unknown", userAgent: "" };
  }

  const ua = navigator.userAgent;
  return {
    browser: detectBrowser(ua),
    os: detectOS(ua),
    userAgent: ua,
  };
}

function detectBrowser(ua: string): string {
  // Order matters.
  const edge = ua.match(/Edg\/([\d.]+)/);
  if (edge) return `Edge ${edge[1]}`;
  const opr = ua.match(/OPR\/([\d.]+)/);
  if (opr) return `Opera ${opr[1]}`;
  const chrome = ua.match(/Chrome\/([\d.]+)/);
  if (chrome && !ua.includes("Edg/") && !ua.includes("OPR/")) return `Chrome ${chrome[1]}`;
  const firefox = ua.match(/Firefox\/([\d.]+)/);
  if (firefox) return `Firefox ${firefox[1]}`;
  const safari = ua.match(/Version\/([\d.]+).*Safari/);
  if (safari && !ua.includes("Chrome")) return `Safari ${safari[1]}`;
  if (ua.includes("Safari") && !ua.includes("Chrome")) return "Safari";
  return "Unknown browser";
}

function detectOS(ua: string): string {
  if (ua.includes("Windows NT 10.0")) return "Windows 10/11";
  if (ua.includes("Windows NT 6.3")) return "Windows 8.1";
  if (ua.includes("Windows NT 6.1")) return "Windows 7";
  if (ua.includes("Android")) {
    const m = ua.match(/Android ([\d.]+)/);
    return m ? `Android ${m[1]}` : "Android";
  }
  if (ua.includes("iPhone") || ua.includes("iPad")) {
    const m = ua.match(/OS ([\d_]+)/);
    return m ? `iOS ${m[1].replace(/_/g, ".")}` : "iOS";
  }
  if (ua.includes("Mac OS X")) {
    const m = ua.match(/Mac OS X ([\d_]+)/);
    return m ? `macOS ${m[1].replace(/_/g, ".")}` : "macOS";
  }
  if (ua.includes("Linux")) return "Linux";
  if (ua.includes("CrOS")) return "ChromeOS";
  return "Unknown OS";
}

export function getConnectionTypeLabel(effectiveType?: string): string {
  if (!effectiveType) return "Unavailable";
  const map: Record<string, string> = {
    "slow-2g": "Slow 2G",
    "2g": "2G",
    "3g": "3G",
    "4g": "4G / Wi-Fi (estimated)",
  };
  return map[effectiveType] ?? effectiveType.toUpperCase();
}
