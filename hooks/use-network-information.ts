"use client";

import { useEffect, useState } from "react";
import type { NetworkInfoSnapshot } from "@/types/speed-test";

interface NetworkConnectionLike {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
  type?: string;
  addEventListener?: (type: "change", listener: () => void) => void;
  removeEventListener?: (type: "change", listener: () => void) => void;
}

function readSnapshot(): NetworkInfoSnapshot {
  if (typeof navigator === "undefined") {
    return { online: true };
  }
  const nav = navigator as Navigator & {
    connection?: NetworkConnectionLike;
    mozConnection?: NetworkConnectionLike;
    webkitConnection?: NetworkConnectionLike;
  };
  const conn = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
  return {
    online: navigator.onLine,
    effectiveType: conn?.effectiveType,
    downlink: conn?.downlink,
    rtt: conn?.rtt,
    saveData: conn?.saveData,
    type: conn?.type,
  };
}

export function useNetworkInformation(): NetworkInfoSnapshot {
  const [snapshot, setSnapshot] = useState<NetworkInfoSnapshot>({ online: true });

  useEffect(() => {
    const update = () => setSnapshot(readSnapshot());
    // Defer initial sync to avoid synchronous setState within effect body (lint rule).
    const timer = window.setTimeout(update, 0);

    window.addEventListener("online", update);
    window.addEventListener("offline", update);

    const nav = navigator as Navigator & {
      connection?: NetworkConnectionLike;
      mozConnection?: NetworkConnectionLike;
      webkitConnection?: NetworkConnectionLike;
    };
    const conn = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
    conn?.addEventListener?.("change", update);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      conn?.removeEventListener?.("change", update);
    };
  }, []);

  return snapshot;
}
