import { defineConfig, devices } from "@playwright/test";
import { resolveE2eDatabaseUrl } from "./env";

const isCI = Boolean(process.env.CI);
const databaseUrl = resolveE2eDatabaseUrl();

// Dedicated ports: the dev servers (3000 / 5173, which use the dev database) can stay up while the suite
// runs, and `reuseExistingServer` can never latch onto them by accident.
const API_PORT = 3100;
const WEB_PORT = 5174;

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./global-setup.ts",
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
      command: "npx tsx src/server.ts",
      cwd: "../apps/api",
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { DATABASE_URL: databaseUrl, PORT: String(API_PORT), HOST: "127.0.0.1", NODE_ENV: "production" },
      reuseExistingServer: !isCI,
      timeout: 60_000,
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
