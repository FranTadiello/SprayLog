import { JobNotEditableError } from "@spraylog/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildTestApp } from "./helpers/index.js";

describe("error handling: JOB_NOT_EDITABLE", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp((a) => {
      a.get("/__test/not-editable", async () => {
        throw new JobNotEditableError();
      });
    });
  });
  afterAll(async () => {
    await app.close();
  });

  it("maps JobNotEditableError to 409 JOB_NOT_EDITABLE with its message", async () => {
    const res = await app.inject({ method: "GET", url: "/__test/not-editable" });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({
      error: { code: "JOB_NOT_EDITABLE", message: "Completed jobs cannot be edited." },
    });
  });
});
