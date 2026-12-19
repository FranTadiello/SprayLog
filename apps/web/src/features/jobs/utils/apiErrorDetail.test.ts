import { describe, expect, it } from "vitest";
import { ApiError, NETWORK_ERROR } from "@/api";
import { apiErrorDetail } from "./apiErrorDetail";

const apiError = (code: string, message: string, status = 500) => new ApiError({ status, code, message });

describe("apiErrorDetail", () => {
  it("returns the message the API sent", () => {
    expect(apiErrorDetail(apiError("DATABASE_UNAVAILABLE", "Database is down"))).toBe("Database is down");
  });

  it("returns nothing for network failures and generic fallbacks, so the default copy shows", () => {
    expect(apiErrorDetail(apiError(NETWORK_ERROR, "Could not reach the server", 0))).toBeUndefined();
    expect(apiErrorDetail(apiError("UNKNOWN_ERROR", "Request failed (502)", 502))).toBeUndefined();
  });

  it("returns nothing for errors that are not ApiErrors", () => {
    expect(apiErrorDetail(new Error("boom"))).toBeUndefined();
    expect(apiErrorDetail(undefined)).toBeUndefined();
  });
});
