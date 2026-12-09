import { defineConfig } from "@playwright/test";

// This opt-in check only connects to an already running local service.
export default defineConfig({
  testDir: ".",
  testMatch: "live-review.spec.ts",
  outputDir: "../test-results/live-review",
  workers: 1,
  timeout: 120_000,
  use: {
    headless: true,
    viewport: { width: 1440, height: 1000 },
    trace: "off",
    video: "off",
    screenshot: "off",
    serviceWorkers: "block",
  },
  reporter: "list",
});
