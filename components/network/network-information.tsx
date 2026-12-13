"use client";

import { useEffect, useState } from "react";
import { Globe, Wifi, Router, MonitorSmartphone, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useNetworkInformation } from "@/hooks/use-network-information";
import { getBrowserInfo, getConnectionTypeLabel } from "@/lib/browser-detection";
import type { BrowserInfo, TestEndpoints } from "@/types/speed-test";

interface NetworkInformationProps {
  endpoints: TestEndpoints;
}

const UNKNOWN_BROWSER: BrowserInfo = { browser: "Unknown", os: "Unknown", userAgent: "" };

export function NetworkInformation({ endpoints }: NetworkInformationProps) {
  const net = useNetworkInformation();
  const [browser, setBrowser] = useState<BrowserInfo>(UNKNOWN_BROWSER);

  useEffect(() => {
    // Defer to avoid synchronous setState-in-effect lint and keep SSR/client markup stable.
    const id = window.setTimeout(() => setBrowser(getBrowserInfo()), 0);
    return () => window.clearTimeout(id);
  }, []);

  const items = [
    {
      icon: Wifi,
      label: "Status",
      value: net.online ? "Online" : "Offline",
      note: net.online ? "Browser reports an active connection" : "Browser reports no connection",
    },
    {
      icon: Router,
      label: "Connection type",
      value: getConnectionTypeLabel(net.effectiveType),
      note: typeof net.downlink === "number" ? `Browser downlink estimate: ${net.downlink} Mbps` : "Browser estimate unavailable",
    },
    {
      icon: Globe,
      label: "RTT estimate",
      value: typeof net.rtt === "number" ? `${net.rtt} ms` : "Unavailable",
      note: "Reported by browser Network Information API",
    },
    {
      icon: MonitorSmartphone,
      label: "Device / Browser",
      value: browser.browser,
      note: browser.os,
    },
  ];

  return (
    <Card className="bg-card/60">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <CardTitle className="text-lg">Network information</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Details reported by your browser. Browser estimates are not the same as the measured speed test result.
            </p>
          </div>
          <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <Info className="h-5 w-5" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => (
            <div key={item.label} className="rounded-xl border border-border/70 bg-background/30 p-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <item.icon className="h-4 w-4" />
                <span className="text-xs font-medium uppercase tracking-wider">{item.label}</span>
              </div>
              <p className="mt-3 text-base font-semibold text-foreground">{item.value}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.note}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border/60 bg-background/20 px-4 py-3 text-xs text-muted-foreground">
          <span>
            <span className="text-foreground/80">Test endpoint:</span> {endpoints.label}
          </span>
          <span className="hidden sm:inline text-border">|</span>
          <span className="break-all">
            <span className="text-foreground/80">Latency probe:</span> {endpoints.latency}
          </span>
          {net.effectiveType === undefined && net.downlink === undefined && net.rtt === undefined && (
            <>
              <span className="hidden sm:inline text-border">|</span>
              <span>Network Information API details are unavailable in this browser; the speed test still works.</span>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
