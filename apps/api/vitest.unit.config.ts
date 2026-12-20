import { defineConfig } from "vitest/config";

// Unit tests only: nothing here touches a database, so there is no global setup and no DATABASE_URL_TEST.
// The integration tests (everything else under test/) use vitest.config.ts.
export default defineConfig({
  test: {
    include: ["test/unit/**/*.test.ts"],
    environment: "node",
    testTimeout: 15_000,
  },
});
