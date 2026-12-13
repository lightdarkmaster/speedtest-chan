import type { TestEndpoints } from "@/types/speed-test";

/**
 * Public testing endpoints used for real browser-based network measurements.
 *
 * Default provider: Cloudflare's speed test endpoints.
 * - `__down?bytes=N` returns N bytes (CORS-enabled).
 * - `__up` accepts POST request bodies and returns a JSON response (CORS-enabled).
 * - `__down?bytes=0` is used for low-overhead latency probes.
 *
 * Notes:
 * - Results are estimates influenced by browser, device, routing, and endpoint proximity.
 * - A browser-only test cannot match the precision of native socket-based speed tests.
 * - If these endpoints are unreachable or blocked, the test will report an error.
 */
export const DEFAULT_TEST_ENDPOINTS: TestEndpoints = {
  latency: "https://speed.cloudflare.com/__down?bytes=0",
  download: "https://speed.cloudflare.com/__down",
  upload: "https://speed.cloudflare.com/__up",
  label: "Cloudflare Edge",
};

export const ENDPOINT_PRESETS: TestEndpoints[] = [DEFAULT_TEST_ENDPOINTS];
