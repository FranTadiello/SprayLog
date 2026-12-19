import { describe, expect, it } from "vitest";
import { ApiError, request } from "@/api";
import { fetchCall, jsonResponse, stubFetch } from "@/test/http";

describe("ApiError", () => {
  it("is an Error with status, code, message, details and name", () => {
    const err = new ApiError({
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Bad",
      details: [{ field: "a", message: "b" }],
    });
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe("ApiError");
    expect(err.message).toBe("Bad");
    expect(err.details).toEqual([{ field: "a", message: "b" }]);
    expect(err.isNetworkError).toBe(false);
  });

  it("has no details when none are given, and flags network errors", () => {
    const err = new ApiError({ status: 0, code: "NETWORK_ERROR", message: "x" });
    expect(err.details).toBeUndefined();
    expect(err.isNetworkError).toBe(true);
  });
});

describe("request error mapping", () => {
  it("maps an error body without details (no details key)", async () => {
    stubFetch(() => jsonResponse({ error: { code: "CONFLICT", message: "Nope" } }, 409));
    const err = await request("/jobs").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 409, code: "CONFLICT", message: "Nope" });
    expect((err as ApiError).details).toBeUndefined();
  });

  it("maps a non-JSON 502 (HTML) to a generic ApiError with the status", async () => {
    stubFetch(
      () =>
        new Response("<html><body>Bad Gateway</body></html>", {
          status: 502,
          headers: { "Content-Type": "text/html" },
        }),
    );
    const err = await request("/jobs").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 502, code: "UNKNOWN_ERROR", message: "Request failed (502)" });
    expect((err as ApiError).isNetworkError).toBe(false);
  });

  it("maps an empty error body to a generic ApiError", async () => {
    stubFetch(() => new Response(null, { status: 500 }));
    await expect(request("/jobs")).rejects.toMatchObject({
      status: 500,
      code: "UNKNOWN_ERROR",
      message: "Request failed (500)",
    });
  });

  it("maps a JSON error body of an unexpected shape to a generic ApiError", async () => {
    stubFetch(() => jsonResponse({ oops: true }, 400));
    await expect(request("/jobs")).rejects.toMatchObject({
      status: 400,
      code: "UNKNOWN_ERROR",
      message: "Request failed (400)",
    });
  });

  it("falls back per field when the error body is partial", async () => {
    stubFetch(() => jsonResponse({ error: { code: "TEAPOT" } }, 418));
    await expect(request("/jobs")).rejects.toMatchObject({
      status: 418,
      code: "TEAPOT",
      message: "Request failed (418)",
    });
  });

  it("maps a rejected fetch to a friendly NETWORK_ERROR with status 0", async () => {
    stubFetch(() => {
      throw new TypeError("Failed to fetch");
    });
    const err = await request("/jobs").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 0, code: "NETWORK_ERROR" });
    expect((err as ApiError).isNetworkError).toBe(true);
    expect((err as ApiError).message).not.toMatch(/Failed to fetch/);
  });

  it("passes the AbortSignal to fetch, and omits it otherwise", async () => {
    const fetchMock = stubFetch(() => jsonResponse([]));
    const controller = new AbortController();
    await request("/jobs", { signal: controller.signal });
    await request("/jobs");
    expect(fetchCall(fetchMock, 0).init.signal).toBe(controller.signal);
    expect(fetchCall(fetchMock, 1).init.signal).toBeUndefined();
  });

  it("rethrows an aborted request as the original AbortError (not a NETWORK_ERROR)", async () => {
    stubFetch(() => {
      throw new DOMException("Aborted", "AbortError");
    });
    const err = await request("/jobs").catch((e: unknown) => e);
    expect(err).not.toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ name: "AbortError" });
  });

  it("ignores empty and undefined query values and encodes the rest", async () => {
    const fetchMock = stubFetch(() => jsonResponse([]));
    await request("/jobs", { query: { a: undefined, b: "", c: "x y" } });
    expect(fetchCall(fetchMock).url).toBe("/api/jobs?c=x+y");
  });

  it("returns undefined for a 200 with an unparsable body", async () => {
    stubFetch(() => new Response("not json", { status: 200 }));
    await expect(request("/jobs")).resolves.toBeUndefined();
  });
});
