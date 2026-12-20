import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildTestApp } from "./helpers/index.js";

/** "METHOD /path" for every route of the app's radix tree, read from `printRoutes()`. */
function registeredRoutes(app: FastifyInstance): string[] {
  const segments: string[] = [];
  const routes = new Set<string>();
  for (const line of app.printRoutes({ commonPrefix: false }).split("\n")) {
    const match = /^((?:(?:│|\s) {3})*)(?:├── |└── )(\S+) \(([^)]+)\)$/.exec(line);
    if (!match) continue;
    const depth = match[1].length / 4;
    segments.length = depth;
    segments[depth] = match[2];
    const path = (segments.join("").replace(/\/+$/, "") || "/").replace(/:(\w+)/g, "{$1}");
    for (const method of match[3].split(", ")) {
      if (method !== "HEAD" && method !== "OPTIONS") routes.add(`${method} ${path}`);
    }
  }
  return [...routes].filter((r) => !r.includes(" /api/docs"));
}

describe("OpenAPI docs", () => {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it("documents exactly the routes the app registers", async () => {
    const res = await app.inject({ method: "GET", url: "/api/docs/json" });
    expect(res.statusCode).toBe(200);
    const doc = res.json();
    expect(doc.openapi).toMatch(/^3\./);

    const documented = Object.entries(doc.paths).flatMap(([path, item]) =>
      Object.keys(item as object)
        .filter((key) => key !== "parameters")
        .map((method) => `${method.toUpperCase()} ${path}`),
    );
    const registered = registeredRoutes(app);
    expect(registered).toContain("POST /api/jobs/{id}/advance");
    expect(documented.sort()).toEqual(registered.sort());
  });

  it("lists 415 on every route that takes a JSON body", async () => {
    const { paths } = (await app.inject({ method: "GET", url: "/api/docs/json" })).json();
    expect(paths["/api/jobs"].post.responses).toHaveProperty("415");
    expect(paths["/api/jobs/{id}"].patch.responses).toHaveProperty("415");
    expect(paths["/api/jobs/{id}/advance"].post.responses).toHaveProperty("415");
    expect(paths["/api/jobs/{id}"].get.responses).not.toHaveProperty("415");
  });

  it("describes the job, error and create-body schemas", async () => {
    const { components } = (await app.inject({ method: "GET", url: "/api/docs/json" })).json();
    expect(Object.keys(components.schemas)).toEqual(
      expect.arrayContaining(["Job", "Error", "CreateJobRequest", "UpdateJobRequest", "AdvanceJobRequest"]),
    );
    expect(components.schemas.CreateJobRequest.required).toContain("fieldName");
    expect(components.schemas.CreateJobRequest.properties.crop.enum).toContain("Corn");
  });

  it("serves the Swagger UI page and keeps the JSON 404 for unknown routes", async () => {
    const ui = await app.inject({ method: "GET", url: "/api/docs" });
    expect(ui.statusCode).toBe(200);
    expect(ui.headers["content-type"]).toContain("text/html");

    const missing = await app.inject({ method: "GET", url: "/api/nope" });
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error.code).toBe("NOT_FOUND");
  });
});
