import { describe, expect, it } from "vitest";
import { jobIdParamSchema } from "../../src/modules/jobs/jobs.schemas.js";

const MESSAGE = "id must be a positive integer between 1 and 2147483647.";

describe("jobIdParamSchema", () => {
  it.each([
    ["1", 1],
    ["9", 9],
    ["10", 10],
    ["42", 42],
    ["999999", 999999],
    ["2147483646", 2147483646],
    ["2147483647", 2147483647],
  ])("accepts %j and returns the number %s", (input, expected) => {
    const result = jobIdParamSchema.parse({ id: input });
    expect(result).toEqual({ id: expected });
    expect(typeof result.id).toBe("number");
  });

  it.each([
    "abc",
    "",
    "0",
    "00",
    "01",
    "-1",
    "+1",
    "1.5",
    "1e3",
    "0x10",
    " 1",
    "1 ",
    "1\n",
    "2147483648",
    "99999999999",
    "99999999999999999999999",
    "١٢٣",
  ])("rejects %j with a detail on field id", (input) => {
    const result = jobIdParamSchema.safeParse({ id: input });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues.length).toBeGreaterThan(0);
    for (const issue of result.error.issues) {
      expect(issue.path).toEqual(["id"]);
      expect(issue.message).toBe(MESSAGE);
    }
  });

  it("2147483647 passes and 2147483648 fails (Int boundary)", () => {
    expect(jobIdParamSchema.safeParse({ id: "2147483647" }).success).toBe(true);
    expect(jobIdParamSchema.safeParse({ id: "2147483648" }).success).toBe(false);
  });

  it.each([[{}], [{ id: undefined }], [{ id: null }], [{ id: 1 }]])(
    "rejects non-string or missing id %j",
    (input) => {
      const result = jobIdParamSchema.safeParse(input);
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.issues[0]?.path).toEqual(["id"]);
    },
  );
});
