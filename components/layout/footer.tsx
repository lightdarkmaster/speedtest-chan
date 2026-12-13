import Link from "next/link";
import { Activity } from "lucide-react";
import { APP_DESCRIPTION } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="border-t border-border/70 bg-background/40">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-[1.2fr_0.8fr_0.8fr]">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent-2/20 via-accent/20 to-accent-3/20 ring-1 ring-white/10">
                <Activity className="h-5 w-5 text-accent-2" />
              </div>
              <div>
                <p className="text-base font-semibold tracking-tight">Pulse</p>
                <p className="text-xs text-muted-foreground">Internet Speed Test</p>
              </div>
            </div>
            <p className="max-w-md text-sm leading-6 text-muted-foreground">{APP_DESCRIPTION}</p>
          </div>

          <div>
            <p className="mb-3 text-sm font-medium text-foreground">Product</p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/#test" className="transition-colors hover:text-foreground">
                  Speed Test
                </Link>
              </li>
              <li>
                <Link href="/#results" className="transition-colors hover:text-foreground">
                  Results
                </Link>
              </li>
              <li>
                <Link href="/about" className="transition-colors hover:text-foreground">
                  About
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="mb-3 text-sm font-medium text-foreground">Information</p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/about#privacy" className="transition-colors hover:text-foreground">
                  Privacy
                </Link>
              </li>
              <li>
                <Link href="/about#technology" className="transition-colors hover:text-foreground">
                  Technology
                </Link>
              </li>
              <li>
                <span className="text-muted-foreground/80">No account required</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-border/70 pt-6 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-3xl text-xs leading-5 text-muted-foreground">
            Results are estimates based on your device, browser, network conditions, and the selected testing
            endpoint. Actual performance may vary by time, location, server, and connection quality. Pulse is an
            independent project and is not affiliated with or endorsed by Ookla or Speedtest.net.
          </p>
          <p className="shrink-0 text-xs text-muted-foreground">© 2026 Pulse</p>
        </div>
      </div>
    </footer>
  );
}
