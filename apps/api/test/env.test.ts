import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";

const DB = "postgresql://u:p@localhost:5432/db";

describe("loadEnv", () => {
  it("applies defaults for PORT, HOST and NODE_ENV", () => {
    const env = loadEnv({ DATABASE_URL: DB });
    expect(env.PORT).toBe(3000);
    expect(env.HOST).toBe("127.0.0.1");
    expect(env.NODE_ENV).toBe("development");
    expect(env.DATABASE_URL).toBe(DB);
  });

  it("coerces PORT from a string", () => {
    expect(loadEnv({ DATABASE_URL: DB, PORT: "8080" }).PORT).toBe(8080);
  });

  it("throws when DATABASE_URL is missing", () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
  });

  it("throws when DATABASE_URL is empty", () => {
    expect(() => loadEnv({ DATABASE_URL: "" })).toThrow(/DATABASE_URL/);
  });

  it.each(["abc", "-1", "70000", "3000.5"])("throws on invalid PORT %s", (port) => {
    expect(() => loadEnv({ DATABASE_URL: DB, PORT: port })).toThrow(/PORT/);
  });

  it("throws on an unknown NODE_ENV", () => {
    expect(() => loadEnv({ DATABASE_URL: DB, NODE_ENV: "staging" })).toThrow(/NODE_ENV/);
  });
});
