import { describe, expect, it, vi } from "vitest";
import { ApiError, listJobs, request } from "@/api";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("api client", () => {
  it("maps the standard error body to ApiError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "Invalid input",
              details: [{ field: "areaAcres", message: "Required" }],
            },
          },
          422,
        ),
      ),
    );

    const err = await request("/jobs").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Invalid input",
      details: [{ field: "areaAcres", message: "Required" }],
    });
  });

  it("maps a thrown fetch to NETWORK_ERROR", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(request("/jobs")).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });

  it("sends a body and Content-Type only when there is a body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
    vi.stubGlobal("fetch", fetchMock);

    await listJobs("PLANNED");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/jobs?status=PLANNED");
    expect(init.body).toBeUndefined();
    expect(init.headers).not.toHaveProperty("Content-Type");
  });

  it("returns undefined for an empty 204 response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(request("/jobs/1", { method: "DELETE" })).resolves.toBeUndefined();
  });
});
