import type { CreateJobInput, UpdateJobInput } from "@spraylog/shared";
import { describe, expect, it } from "vitest";
import {
  advanceJob,
  createJob,
  deleteJob,
  getHealth,
  getJob,
  listCrops,
  listDroneModels,
  listJobs,
  updateJob,
} from "@/api";
import { fetchCall, headersOf, jsonResponse, stubFetch } from "@/test/http";

describe("endpoints", () => {
  it("getHealth: GET /api/health, parses JSON, no body/Content-Type", async () => {
    const fetchMock = stubFetch(() => jsonResponse({ status: "ok", database: "up" }));
    await expect(getHealth()).resolves.toEqual({ status: "ok", database: "up" });
    const { url, init } = fetchCall(fetchMock);
    expect(url).toBe("/api/health");
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect(headersOf(init)).not.toHaveProperty("Content-Type");
    expect(headersOf(init)).toHaveProperty("Accept", "application/json");
  });

  it("listDroneModels and listCrops: GET the collection", async () => {
    const models = [{ id: 1, code: "T40", name: "T40", tankGal: 10 }];
    const crops = [{ id: 1, name: "Corn" }];
    const fetchMock = stubFetch(() => jsonResponse(models));
    await expect(listDroneModels()).resolves.toEqual(models);
    expect(fetchCall(fetchMock).url).toBe("/api/drone-models");

    const fetchMock2 = stubFetch(() => jsonResponse(crops));
    await expect(listCrops()).resolves.toEqual(crops);
    expect(fetchCall(fetchMock2).url).toBe("/api/crops");
  });

  it("listJobs: adds the query string only when a status is given", async () => {
    const fetchMock = stubFetch(() => jsonResponse([]));
    await listJobs();
    await listJobs("COMPLETED");
    expect(fetchCall(fetchMock, 0).url).toBe("/api/jobs");
    expect(fetchCall(fetchMock, 1).url).toBe("/api/jobs?status=COMPLETED");
    expect(fetchCall(fetchMock, 1).init.method).toBe("GET");
  });

  it("getJob: GET /api/jobs/:id", async () => {
    const fetchMock = stubFetch(() => jsonResponse({ id: 7 }));
    await expect(getJob(7)).resolves.toEqual({ id: 7 });
    expect(fetchCall(fetchMock).url).toBe("/api/jobs/7");
  });

  it("createJob: POST with a JSON body and Content-Type", async () => {
    const input = { fieldName: "North 40" } as unknown as CreateJobInput;
    const fetchMock = stubFetch(() => jsonResponse({ id: 1 }, 201));
    await expect(createJob(input)).resolves.toEqual({ id: 1 });
    const { url, init } = fetchCall(fetchMock);
    expect(url).toBe("/api/jobs");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual(input);
    expect(headersOf(init)["Content-Type"]).toBe("application/json");
  });

  it("updateJob: PATCH /api/jobs/:id with a JSON body", async () => {
    const input = { areaAcres: 12 } as unknown as UpdateJobInput;
    const fetchMock = stubFetch(() => jsonResponse({ id: 3 }));
    await updateJob(3, input);
    const { url, init } = fetchCall(fetchMock);
    expect(url).toBe("/api/jobs/3");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string)).toEqual(input);
    expect(headersOf(init)["Content-Type"]).toBe("application/json");
  });

  it("advanceJob: POST /advance with no body and no Content-Type when no input is passed", async () => {
    const fetchMock = stubFetch(() => jsonResponse({ id: 3 }));
    await advanceJob(3);
    const { url, init } = fetchCall(fetchMock);
    expect(url).toBe("/api/jobs/3/advance");
    expect(init.method).toBe("POST");
    expect(init.body).toBeUndefined();
    expect(headersOf(init)).not.toHaveProperty("Content-Type");
  });

  it("advanceJob: sends the JSON body and Content-Type when an input is passed", async () => {
    const fetchMock = stubFetch(() => jsonResponse({ id: 3 }));
    await advanceJob(3, { windMph: 8 } as never);
    const { init } = fetchCall(fetchMock);
    expect(JSON.parse(init.body as string)).toEqual({ windMph: 8 });
    expect(headersOf(init)["Content-Type"]).toBe("application/json");
  });

  it("deleteJob: DELETE /api/jobs/:id and resolves to undefined on 204", async () => {
    const fetchMock = stubFetch(() => new Response(null, { status: 204 }));
    await expect(deleteJob(9)).resolves.toBeUndefined();
    const { url, init } = fetchCall(fetchMock);
    expect(url).toBe("/api/jobs/9");
    expect(init.method).toBe("DELETE");
    expect(init.body).toBeUndefined();
    expect(headersOf(init)).not.toHaveProperty("Content-Type");
  });

  it("propagates API errors from endpoint functions", async () => {
    stubFetch(() => jsonResponse({ error: { code: "NOT_FOUND", message: "Job not found" } }, 404));
    await expect(getJob(1)).rejects.toMatchObject({ status: 404, code: "NOT_FOUND", message: "Job not found" });
  });
});
