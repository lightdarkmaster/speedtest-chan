import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface MetricCardProps {
  label: string;
  value: string;
  unit: string;
  icon: LucideIcon;
  accent?: "cyan" | "violet" | "emerald" | "amber" | "blue";
  description?: string;
  subValue?: string;
  active?: boolean;
}

const accentStyles: Record<string, { icon: string; ring: string; glow: string; border: string; value: string }> = {
  cyan: {
    icon: "text-cyan-300 bg-cyan-400/10 ring-1 ring-cyan-400/15",
    ring: "ring-cyan-400/25 shadow-[0_0_0_1px_rgba(34,211,238,0.12),0_18px_50px_rgba(34,211,238,0.08)]",
    glow: "bg-cyan-400/12",
    border: "hover:border-cyan-400/20",
    value: "text-foreground",
  },
  violet: {
    icon: "text-violet-300 bg-violet-400/10 ring-1 ring-violet-400/15",
    ring: "ring-violet-400/25 shadow-[0_0_0_1px_rgba(167,139,250,0.12),0_18px_50px_rgba(167,139,250,0.08)]",
    glow: "bg-violet-400/12",
    border: "hover:border-violet-400/20",
    value: "text-foreground",
  },
  emerald: {
    icon: "text-emerald-300 bg-emerald-400/10 ring-1 ring-emerald-400/15",
    ring: "ring-emerald-400/25 shadow-[0_0_0_1px_rgba(52,211,153,0.12),0_18px_50px_rgba(52,211,153,0.08)]",
    glow: "bg-emerald-400/12",
    border: "hover:border-emerald-400/20",
    value: "text-foreground",
  },
  amber: {
    icon: "text-amber-300 bg-amber-400/10 ring-1 ring-amber-400/15",
    ring: "ring-amber-400/25 shadow-[0_0_0_1px_rgba(251,191,36,0.10),0_18px_50px_rgba(251,191,36,0.06)]",
    glow: "bg-amber-400/10",
    border: "hover:border-amber-400/20",
    value: "text-foreground",
  },
  blue: {
    icon: "text-blue-300 bg-blue-400/10 ring-1 ring-blue-400/15",
    ring: "ring-blue-400/25 shadow-[0_0_0_1px_rgba(96,165,250,0.12),0_18px_50px_rgba(96,165,250,0.08)]",
    glow: "bg-blue-400/12",
    border: "hover:border-blue-400/20",
    value: "text-foreground",
  },
};

export function MetricCard({
  label,
  value,
  unit,
  icon: Icon,
  accent = "blue",
  description,
  subValue,
  active,
}: MetricCardProps) {
  const styles = accentStyles[accent];
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-border/80 bg-card/55 p-5 backdrop-blur-sm transition-all duration-300",
        "shadow-[0_1px_0_rgba(255,255,255,0.03)_inset]",
        styles.border,
        active && "ring-1",
        active && styles.ring,
      )}
    >
      <div className={cn("pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl transition-opacity duration-300", styles.glow, active ? "opacity-100" : "opacity-60")} aria-hidden="true" />
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", styles.icon)}>
              <Icon className="h-[18px] w-[18px]" />
            </div>
            <span className="text-sm font-medium text-muted-foreground">{label}</span>
          </div>
          {active && <span className="inline-flex h-1.5 w-1.5 rounded-full bg-current opacity-70 animate-pulse" />}
        </div>

        <div className="mt-4">
          <div className="flex items-baseline gap-2">
            <span className={cn("font-mono text-3xl font-semibold tracking-tight tabular-nums sm:text-[2.1rem]", styles.value)}>
              {value}
            </span>
            <span className="text-sm font-medium text-muted-foreground">{unit}</span>
          </div>
          {subValue && <p className="mt-1.5 text-xs text-muted-foreground">{subValue}</p>}
          {description && <p className="mt-2 text-xs leading-5 text-muted-foreground/90">{description}</p>}
        </div>
      </div>
    </div>
  );
}
