import type { Metadata } from "next";
import Link from "next/link";
import { Activity, Gauge, Shield, Zap, Globe, Server, ArrowRight } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "About — Pulse Speed Test",
  description: "Learn how Pulse measures your internet connection and how your data is handled.",
};

const techItems = [
  {
    icon: Zap,
    title: "Real network requests",
    description:
      "Pulse measures latency with repeated HTTP probes and estimates throughput by transferring real data over HTTP using your browser.",
  },
  {
    icon: Gauge,
    title: "Live measurement",
    description:
      "Download speed is measured by reading response streams in real time. Upload speed is measured by sending payloads and tracking transfer progress.",
  },
  {
    icon: Globe,
    title: "Browser-based",
    description:
      "The test runs entirely in your browser. There is no backend application server, no account system, and no database.",
  },
  {
    icon: Server,
    title: "Configurable endpoint",
    description:
      "Tests use a configurable public testing endpoint. Results can vary based on endpoint location, routing, and network conditions.",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-full flex flex-col app-bg">
      <div className="pointer-events-none fixed inset-0 grid-overlay opacity-60" aria-hidden="true" />
      <Navbar />
      <main className="relative flex-1">
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-accent-2">About Pulse</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              A modern speed test, built for clarity.
            </h1>
            <p className="mt-5 text-base leading-7 text-muted-foreground sm:text-lg">
              Pulse is a browser-based internet speed test that measures download speed, upload speed, ping, and jitter
              using real network requests. It is designed to be fast, readable, and honest about what browser-based
              measurements can and cannot tell you.
            </p>
            <div className="mt-6">
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent/90"
              >
                Go to speed test
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-2" id="technology">
            {techItems.map((item) => (
              <Card key={item.title} className="bg-card/60">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent-2">
                      <item.icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="text-lg">{item.title}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-6 text-muted-foreground">{item.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            <Card className="bg-card/60" id="privacy">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-400">
                    <Shield className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-lg">Privacy</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p>
                  Pulse does not require an account and does not store your test history on a server. Test results are
                  kept only in your browser&apos;s memory for the current page session.
                </p>
                <p>
                  When you run a test, your browser sends network requests to the configured testing endpoint to measure
                  performance. Those requests are necessary to perform the measurement.
                </p>
                <p>
                  Refreshing the page clears the current session&apos;s results and history.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/60">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-400/10 text-violet-400">
                    <Activity className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-lg">Understanding results</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p>
                  <span className="text-foreground/90 font-medium">Download</span> measures how quickly your connection
                  can receive data. It affects streaming, loading websites, and downloads.
                </p>
                <p>
                  <span className="text-foreground/90 font-medium">Upload</span> measures how quickly you can send data.
                  It matters for video calls, file uploads, and sharing content.
                </p>
                <p>
                  <span className="text-foreground/90 font-medium">Ping</span> is the round-trip time for a request.
                  Lower values usually feel more responsive. <span className="text-foreground/90 font-medium">Jitter</span>{" "}
                  measures how much that latency varies.
                </p>
                <p className="text-xs text-muted-foreground">
                  Results are estimates and may differ from other speed tests due to endpoint location, network routing,
                  browser limitations, device performance, and local network conditions.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
