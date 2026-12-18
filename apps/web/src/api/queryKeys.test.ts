import { describe, expect, it } from "vitest";
import { queryKeys } from "@/api/queryKeys";

describe("queryKeys", () => {
  it("returns equal keys for the same arguments", () => {
    expect(queryKeys.jobs.list("PLANNED")).toEqual(queryKeys.jobs.list("PLANNED"));
    expect(queryKeys.jobs.detail(1)).toEqual(queryKeys.jobs.detail(1));
    expect(queryKeys.jobs.list()).toEqual(queryKeys.jobs.list(undefined));
  });

  it("returns different keys for different arguments", () => {
    expect(queryKeys.jobs.list("PLANNED")).not.toEqual(queryKeys.jobs.list("COMPLETED"));
    expect(queryKeys.jobs.list("PLANNED")).not.toEqual(queryKeys.jobs.list());
    expect(queryKeys.jobs.detail(1)).not.toEqual(queryKeys.jobs.detail(2));
  });

  it("keeps resource keys distinct from each other", () => {
    const keys = [
      queryKeys.health,
      queryKeys.droneModels,
      queryKeys.crops,
      queryKeys.jobs.all,
      queryKeys.jobs.list(),
      queryKeys.jobs.detail(1),
    ].map((k) => JSON.stringify(k));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("nests list and detail keys under jobs.all so invalidating jobs hits both", () => {
    const [root] = queryKeys.jobs.all;
    expect(queryKeys.jobs.list("PLANNED")[0]).toBe(root);
    expect(queryKeys.jobs.detail(5)[0]).toBe(root);
  });

  it("is JSON-serializable and stable across calls", () => {
    expect(JSON.stringify(queryKeys.jobs.list("PLANNED"))).toBe(JSON.stringify(queryKeys.jobs.list("PLANNED")));
  });
});
