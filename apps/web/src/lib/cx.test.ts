import { describe, expect, it } from "vitest";
import { cx } from "./cx";

describe("cx", () => {
  it("joins the names that are set, with single spaces", () => {
    expect(cx("a", undefined, false, null, "", "b")).toBe("a b");
  });

  it("returns an empty string when nothing is set", () => {
    expect(cx(undefined, false)).toBe("");
  });
});
