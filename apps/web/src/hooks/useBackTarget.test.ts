import { describe, expect, it } from "vitest";
import { resolveBackTarget } from "./useBackTarget";

describe("resolveBackTarget", () => {
  it("the list has no Back", () => {
    expect(resolveBackTarget("/", { from: "/?q=x" })).toBeNull();
  });

  it("Edit goes to its job and keeps the list address for the next Back", () => {
    expect(resolveBackTarget("/jobs/7/edit", { from: "/?status=PLANNED" })).toEqual({
      to: "/jobs/7",
      state: { from: "/?status=PLANNED" },
    });
    expect(resolveBackTarget("/jobs/7/edit", null)).toEqual({ to: "/jobs/7" });
  });

  it("a job and New job go to the list address they were opened from, else '/'", () => {
    expect(resolveBackTarget("/jobs/7", { from: "/?status=PLANNED&q=n" })).toEqual({ to: "/?status=PLANNED&q=n" });
    expect(resolveBackTarget("/jobs/new", { from: "/?sort=date-desc" })).toEqual({ to: "/?sort=date-desc" });
    expect(resolveBackTarget("/jobs/7", null)).toEqual({ to: "/" });
    expect(resolveBackTarget("/jobs/new", undefined)).toEqual({ to: "/" });
  });

  it("ignores a `from` that is not an app path", () => {
    expect(resolveBackTarget("/jobs/7", { from: "https://evil.example" })).toEqual({ to: "/" });
    expect(resolveBackTarget("/jobs/7", { from: "//evil.example" })).toEqual({ to: "/" });
    expect(resolveBackTarget("/jobs/7", { from: 42 })).toEqual({ to: "/" });
  });

  it("any other path (not found) goes to '/'", () => {
    expect(resolveBackTarget("/nope", { from: "/?q=x" })).toEqual({ to: "/" });
    expect(resolveBackTarget("/jobs/7/unknown", null)).toEqual({ to: "/" });
  });
});
