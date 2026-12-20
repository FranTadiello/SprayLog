import path from "node:path";
import { config as loadDotenv } from "dotenv";
import { configDefaults, defineConfig } from "vitest/config";

// Load the root .env so DATABASE_URL_TEST is available (workers inherit process.env).
loadDotenv({ path: path.resolve(import.meta.dirname, "../../.env"), quiet: true });

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // The unit tests (test/unit) have their own config and need no database: see vitest.unit.config.ts.
    exclude: [...configDefaults.exclude, "test/unit/**"],
    environment: "node",
    globalSetup: ["./test/global-setup.ts"],
    // All integration tests share one database: run files one at a time.
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
