"use client";

import { useTheme } from "next-themes";
import { Settings2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DURATION_PRESETS } from "@/lib/constants";
import type { MeasurementMode, SpeedTestSettings, SpeedUnit, TestDurationMode } from "@/types/speed-test";

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: SpeedTestSettings;
  onUpdate: (patch: Partial<SpeedTestSettings>) => void;
  disabled?: boolean;
}

export function SettingsDialog({ open, onOpenChange, settings, onUpdate, disabled }: SettingsDialogProps) {
  const { theme, setTheme } = useTheme();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-accent-2" />
            Test settings
          </DialogTitle>
          <DialogDescription>
            Customize how Pulse measures your connection. Settings apply to the next test and reset when you refresh the page.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 pt-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="duration">Test duration</Label>
              <Select
                value={settings.durationMode}
                onValueChange={(v) => onUpdate({ durationMode: v as TestDurationMode })}
                disabled={disabled}
              >
                <SelectTrigger id="duration">
                  <SelectValue placeholder="Select duration" />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(DURATION_PRESETS) as TestDurationMode[]).map((key) => (
                    <SelectItem key={key} value={key}>
                      {DURATION_PRESETS[key].label} — {DURATION_PRESETS[key].description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="mode">Measurement mode</Label>
              <Select
                value={settings.mode}
                onValueChange={(v) => onUpdate({ mode: v as MeasurementMode })}
                disabled={disabled}
              >
                <SelectTrigger id="mode">
                  <SelectValue placeholder="Select mode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full">Full test (ping, download, upload)</SelectItem>
                  <SelectItem value="download-only">Download only</SelectItem>
                  <SelectItem value="upload-only">Upload only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="unit">Speed unit</Label>
              <Select value={settings.unit} onValueChange={(v) => onUpdate({ unit: v as SpeedUnit })}>
                <SelectTrigger id="unit">
                  <SelectValue placeholder="Select unit" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Mbps">Mbps (megabits per second)</SelectItem>
                  <SelectItem value="MB/s">MB/s (megabytes per second)</SelectItem>
                  <SelectItem value="Gbps">Gbps (gigabits per second)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="theme">Theme</Label>
              <Select value={theme ?? "system"} onValueChange={(v) => setTheme(v)}>
                <SelectTrigger id="theme">
                  <SelectValue placeholder="Select theme" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dark">Dark</SelectItem>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="system">System default</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="concurrency">Parallel connections</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  More connections can improve accuracy on fast networks, but may increase load.
                </p>
              </div>
              <span className="font-mono text-sm tabular-nums text-foreground">{settings.concurrency}</span>
            </div>
            <Slider
              id="concurrency"
              min={1}
              max={8}
              step={1}
              value={[settings.concurrency]}
              onValueChange={(v) => onUpdate({ concurrency: v[0] ?? 4 })}
              disabled={disabled}
            />
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>1</span>
              <span>8</span>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-border/70 bg-background/20 p-4">
            <SettingRow
              label="Animations"
              description="Enable gauge and UI animations."
              checked={settings.showAnimations}
              onCheckedChange={(v) => onUpdate({ showAnimations: v })}
            />
            <SettingRow
              label="Sound effects"
              description="Play a subtle sound when the test completes."
              checked={settings.soundEffects}
              onCheckedChange={(v) => onUpdate({ soundEffects: v })}
            />
            <SettingRow
              label="Auto-restart"
              description="Automatically start a new test after a completed run."
              checked={settings.autoRestart}
              onCheckedChange={(v) => onUpdate({ autoRestart: v })}
            />
          </div>

          {disabled && (
            <p className="text-xs text-amber-400">Some settings are locked while a test is running.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SettingRow({
  label,
  description,
  checked,
  onCheckedChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} aria-label={label} />
    </div>
  );
}
