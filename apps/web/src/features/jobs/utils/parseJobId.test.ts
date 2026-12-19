import { describe, expect, it } from "vitest";
import { parseJobId } from "./parseJobId";

describe("parseJobId", () => {
  it.each([
    ["1", 1],
    ["42", 42],
    ["9007199254740991", Number.MAX_SAFE_INTEGER],
  ])("accepts %s", (param, expected) => {
    expect(parseJobId(param)).toBe(expected);
  });

  it.each(["abc", "0", "-1", "1.5", "01", "+1", "1e3", " 1", "", "9007199254740993"])("rejects %j", (param) => {
    expect(parseJobId(param)).toBeNull();
  });

  it("rejects a missing param", () => {
    expect(parseJobId(undefined)).toBeNull();
  });
});
