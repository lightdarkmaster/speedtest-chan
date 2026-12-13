"use client";

import { useState } from "react";
import { Trash2, History, Clock, ArrowDown, ArrowUp, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatSpeed } from "@/lib/speed-calculator";
import type { SpeedUnit, TestResult } from "@/types/speed-test";

interface HistoryListProps {
  history: TestResult[];
  unit: SpeedUnit;
  onClear: () => void;
  onDelete: (id: string) => void;
}

function formatTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric",
  }).format(new Date(timestamp));
}

export function HistoryList({ history, unit, onClear, onDelete }: HistoryListProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <Card className="bg-card/60">
      <CardHeader className="pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <History className="h-5 w-5 text-muted-foreground" />
              Test history
            </CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Saved for this page session only. Refreshing the page clears this list.
            </p>
          </div>
          {history.length > 0 && (
            <div className="flex items-center gap-2 self-start sm:self-auto">
              {confirmClear ? (
                <>
                  <span className="text-xs text-muted-foreground">Clear all session results?</span>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      onClear();
                      setConfirmClear(false);
                    }}
                  >
                    Clear
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setConfirmClear(true)}>
                  <Trash2 className="h-4 w-4" />
                  Clear history
                </Button>
              )}
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 px-6 py-10 text-center">
            <p className="text-sm font-medium text-foreground">No tests yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Run a speed test and your results will appear here.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((item) => {
              const dl = formatSpeed(item.downloadMbps, unit);
              const ul = formatSpeed(item.uploadMbps, unit);
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-border/70 bg-background/25 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                    <div className="min-w-[140px]">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{formatTime(item.timestamp)}</span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.status === "complete" ? "Completed" : item.status === "cancelled" ? "Cancelled" : "Failed"}
                        {item.serverLabel ? ` · ${item.serverLabel}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-4 sm:gap-6">
                      <MetricMini icon={ArrowDown} label="Download" value={dl.value} unit={dl.unit} color="text-cyan-400" />
                      <MetricMini icon={ArrowUp} label="Upload" value={ul.value} unit={ul.unit} color="text-violet-400" />
                      <MetricMini icon={Activity} label="Ping" value={item.pingMs.toFixed(0)} unit="ms" color="text-emerald-400" />
                      <div className="hidden sm:block">
                        <MetricMini
                          icon={Activity}
                          label="Jitter"
                          value={item.jitterMs.toFixed(0)}
                          unit="ms"
                          color="text-amber-400"
                        />
                      </div>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete this test result"
                    onClick={() => onDelete(item.id)}
                    className="self-end text-muted-foreground hover:text-rose-400 sm:self-auto"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MetricMini({
  icon: Icon,
  label,
  value,
  unit,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  unit: string;
  color: string;
}) {
  return (
    <div className="min-w-[72px]">
      <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <Icon className={`h-3 w-3 ${color}`} />
        <span>{label}</span>
      </div>
      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
        {value} <span className="font-sans text-xs font-normal text-muted-foreground">{unit}</span>
      </p>
    </div>
  );
}
