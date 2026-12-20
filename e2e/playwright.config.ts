import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);

// Dedicated ports: the dev servers (3000 / 5173, which use the dev database) can stay up while the suite
// runs, and `reuseExistingServer` can never latch onto them by accident.
const API_PORT = 3100;
const WEB_PORT = 5174;

export default defineConfig({
  testDir: "./tests",
  // One shared database: tests run one after another, in file order.
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  outputDir: "test-results",
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: isCI ? "on-first-retry" : "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      name: "api",
      // Creates and seeds the e2e database, then starts the API on it (see start-api.ts).
      command: "npx tsx ../../e2e/start-api.ts",
      cwd: "../apps/api",
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { PORT: String(API_PORT), HOST: "127.0.0.1", NODE_ENV: "production" },
      reuseExistingServer: !isCI,
      timeout: 120_000,
    },
    {
      name: "web",
      command: `npx vite --port ${WEB_PORT} --strictPort --bypass-lock`,
      cwd: "../apps/web",
      url: `http://localhost:${WEB_PORT}`,
      env: { VITE_API_PROXY_TARGET: `http://127.0.0.1:${API_PORT}` },
      reuseExistingServer: !isCI,
      timeout: 60_000,
    },
  ],
});
