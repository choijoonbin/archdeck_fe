import { defineConfig } from "@playwright/test";
const port = Number(process.env.ARCHDECK_E2E_PORT || 5174);
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "./tests",
  outputDir: `test-results/${port}`,
  use: { baseURL, headless: true },
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
  },
  reporter: "list",
});
