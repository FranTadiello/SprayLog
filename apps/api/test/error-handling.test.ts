import { InvalidStatusTransitionError, WindRequiredError, WindTooHighError, createJobSchema } from "@spraylog/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "../src/errors/app-error.js";
import { buildTestApp } from "./helpers/index.js";

describe("error handling", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    // Throwaway routes must be registered before ready().
    app = await buildTestApp((a) => {
      a.get("/__test/not-found", async () => {
        throw new NotFoundError("Job 42 not found.");
      });
      a.get("/__test/conflict", async () => {
        throw new ConflictError("Already exists.");
      });
      a.get("/__test/validation", async () => {
        throw new ValidationError("Bad input.", [{ field: "fieldName", message: "Too short." }]);
      });
      a.post("/__test/zod", async (req) => createJobSchema.parse(req.body));
      a.get("/__test/transition", async () => {
        throw new InvalidStatusTransitionError("PLANNED", "COMPLETED");
      });
      a.get("/__test/wind-required", async () => {
        throw new WindRequiredError();
      });
      a.get("/__test/wind-high", async () => {
        throw new WindTooHighError(16);
      });
      a.get("/__test/boom", async () => {
        throw new Error("secret");
      });
    });
  });
  afterAll(async () => {
    await app.close();
  });

  describe("routing errors", () => {
    it("returns 404 NOT_FOUND in the standard shape for an unknown route", async () => {
      const res = await app.inject({ method: "GET", url: "/api/nope?x=1" });
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({
        error: { code: "NOT_FOUND", message: "Route GET /api/nope not found." },
      });
    });

    it.each([
      ["DELETE", "/api/health", "GET, HEAD"],
      ["POST", "/api/health", "GET, HEAD"],
      ["PUT", "/api/jobs/1", "DELETE, GET, HEAD, PATCH"],
      ["POST", "/api/jobs/1", "DELETE, GET, HEAD, PATCH"],
      ["DELETE", "/api/jobs", "GET, HEAD, POST"],
      ["PATCH", "/api/jobs", "GET, HEAD, POST"],
      ["GET", "/api/jobs/1/advance", "POST"],
      ["PUT", "/api/jobs/1/advance", "POST"],
      ["POST", "/api/crops", "GET, HEAD"],
      ["PUT", "/api/drone-models", "GET, HEAD"],
    ])("returns 405 with Allow for %s %s", async (method, url, allow) => {
      const res = await app.inject({ method: method as "GET", url });
      expect(res.statusCode).toBe(405);
      expect(res.headers.allow).toBe(allow);
      expect(res.json()).toEqual({
        error: { code: "METHOD_NOT_ALLOWED", message: `Method ${method} is not allowed on ${url}.` },
      });
    });

    it("405 ignores the query string", async () => {
      const res = await app.inject({ method: "PUT", url: "/api/jobs?status=PLANNED" });
      expect(res.statusCode).toBe(405);
      expect(res.headers.allow).toBe("GET, HEAD, POST");
    });

    it.each([
      ["GET", "/api/jobs/1/other"],
      ["DELETE", "/api/jobs/1/advance/extra"],
      ["PUT", "/api/nope"],
    ])("still returns 404 for %s %s (no such route, whatever the method)", async (method, url) => {
      const res = await app.inject({ method: method as "GET", url });
      expect(res.statusCode).toBe(404);
      expect(res.headers.allow).toBeUndefined();
      expect(res.json().error.code).toBe("NOT_FOUND");
    });

    describe.each([
      ["text/plain", "hello"],
      ["application/xml", "<a/>"],
      ["application/x-www-form-urlencoded", "a=1"],
      ["multipart/form-data; boundary=x", "--x--"],
    ])("a %s body", (contentType, payload) => {
      it("returns 415 UNSUPPORTED_MEDIA_TYPE", async () => {
        const res = await app.inject({
          method: "POST",
          url: "/__test/zod",
          headers: { "content-type": contentType },
          payload,
        });
        expect(res.statusCode).toBe(415);
        expect(res.json()).toEqual({
          error: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Send the request body as application/json." },
        });
      });
    });

    it("returns 415 for a body sent with no Content-Type", async () => {
      const res = await app.inject({ method: "POST", url: "/__test/zod", payload: "{}" });
      expect(res.statusCode).toBe(415);
      expect(res.json().error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
    });

    it("keeps accepting JSON, and a request with no body and no Content-Type", async () => {
      const json = await app.inject({
        method: "POST",
        url: "/__test/zod",
        headers: { "content-type": "application/json; charset=utf-8" },
        payload: "{}",
      });
      expect(json.statusCode).toBe(422);
      const none = await app.inject({ method: "GET", url: "/api/health" });
      expect(none.statusCode).toBe(200);
    });

    it("returns 400 BAD_REQUEST for a malformed JSON body", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/__test/zod",
        headers: { "content-type": "application/json" },
        payload: '{"fieldName": ',
      });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe("BAD_REQUEST");
    });
  });

  describe("AppError subclasses", () => {
    it("maps NotFoundError to 404", async () => {
      const res = await app.inject({ method: "GET", url: "/__test/not-found" });
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({ error: { code: "NOT_FOUND", message: "Job 42 not found." } });
    });

    it("maps ConflictError to 409", async () => {
      const res = await app.inject({ method: "GET", url: "/__test/conflict" });
      expect(res.statusCode).toBe(409);
      expect(res.json()).toEqual({ error: { code: "CONFLICT", message: "Already exists." } });
    });

    it("maps ValidationError to 422 with details", async () => {
      const res = await app.inject({ method: "GET", url: "/__test/validation" });
      expect(res.statusCode).toBe(422);
      expect(res.json()).toEqual({
        error: {
          code: "VALIDATION_ERROR",
          message: "Bad input.",
          details: [{ field: "fieldName", message: "Too short." }],
        },
      });
    });
  });

  describe("zod errors", () => {
    it("maps a shared schema failure to 422 VALIDATION_ERROR with dotted field paths", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/__test/zod",
        payload: { fieldName: "x", crop: "Rice", areaAcres: -1 },
      });
      expect(res.statusCode).toBe(422);
      const { error } = res.json();
      expect(error.code).toBe("VALIDATION_ERROR");
      const fields = error.details.map((d: { field: string }) => d.field);
      expect(fields).toEqual(expect.arrayContaining(["fieldName", "crop", "areaAcres", "droneModel"]));
      for (const d of error.details) {
        expect(typeof d.message).toBe("string");
        expect(d.message.length).toBeGreaterThan(0);
      }
    });

    it("joins nested paths with dots", async () => {
      const { z } = await import("zod");
      const nested = await buildTestApp((a) => {
        a.post("/__test/nested", async (req) => z.object({ a: z.object({ b: z.array(z.number()) }) }).parse(req.body));
      });
      try {
        const res = await nested.inject({
          method: "POST",
          url: "/__test/nested",
          payload: { a: { b: [1, "x"] } },
        });
        expect(res.statusCode).toBe(422);
        expect(res.json().error.details[0].field).toBe("a.b.1");
      } finally {
        await nested.close();
      }
    });
  });

  describe("shared domain errors", () => {
    it("maps INVALID_STATUS_TRANSITION to 409", async () => {
      const res = await app.inject({ method: "GET", url: "/__test/transition" });
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("INVALID_STATUS_TRANSITION");
    });

    it("maps WIND_REQUIRED to 422", async () => {
      const res = await app.inject({ method: "GET", url: "/__test/wind-required" });
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("WIND_REQUIRED");
    });

    it("maps WIND_TOO_HIGH to 422", async () => {
      const res = await app.inject({ method: "GET", url: "/__test/wind-high" });
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("WIND_TOO_HIGH");
    });
  });

  describe("unexpected errors", () => {
    it("returns a generic 500 without leaking the message or a stack trace", async () => {
      const res = await app.inject({ method: "GET", url: "/__test/boom" });
      expect(res.statusCode).toBe(500);
      expect(res.json()).toEqual({
        error: { code: "INTERNAL_ERROR", message: "Internal server error." },
      });
      expect(res.body).not.toContain("secret");
      expect(res.body).not.toMatch(/\bat\s.+\(.+:\d+:\d+\)/);
      expect(res.body).not.toContain("stack");
    });
  });
});
