import { describe, expect, it } from "vitest";
import { makeJob } from "@/test/jobFixtures";
import { countByStatus, filterJobs, formatScheduledDate, normalizeText, pluralizeJobs, sortJobs } from ".";

const ids = (list: { id: number }[]) => list.map((j) => j.id);

describe("filterJobs (edge cases)", () => {
  const jobs = [
    makeJob({ id: 1, fieldName: "Fazenda Ação", productName: "Fungicide", status: "PLANNED" }),
    makeJob({ id: 2, fieldName: "North 40", productName: "Glyphosate (generic)", status: "IN_PROGRESS" }),
    makeJob({ id: 3, fieldName: "East", productName: "North Blend", status: "COMPLETED" }),
    makeJob({ id: 4, fieldName: "Lot *5", productName: "A+B [mix]", status: "PLANNED" }),
  ];

  it("filters by status only", () => {
    expect(ids(filterJobs(jobs, { status: "PLANNED" }))).toEqual([1, 4]);
    expect(ids(filterJobs(jobs, { status: "COMPLETED" }))).toEqual([3]);
  });

  it("filters by text only", () => {
    expect(ids(filterJobs(jobs, { q: "fungi" }))).toEqual([1]);
  });

  it("combines status and text (both must hold)", () => {
    expect(ids(filterJobs(jobs, { status: "PLANNED", q: "fungi" }))).toEqual([1]);
    expect(ids(filterJobs(jobs, { status: "COMPLETED", q: "fungi" }))).toEqual([]);
  });

  it("matches accents in both directions", () => {
    expect(ids(filterJobs(jobs, { q: "acao" }))).toEqual([1]);
    expect(ids(filterJobs(jobs, { q: "ação" }))).toEqual([1]);
    expect(ids(filterJobs([makeJob({ id: 9, fieldName: "Acao" })], { q: "ação" }))).toEqual([9]);
  });

  it("ignores case", () => {
    expect(ids(filterJobs(jobs, { q: "GLYPHOSATE" }))).toEqual([2]);
    expect(ids(filterJobs(jobs, { q: "gLyPhOsAtE" }))).toEqual([2]);
  });

  it("requires all words, in any order, ignoring extra whitespace", () => {
    expect(ids(filterJobs(jobs, { q: "north glyphosate" }))).toEqual([2]);
    expect(ids(filterJobs(jobs, { q: "glyphosate   north" }))).toEqual([2]);
    expect(ids(filterJobs(jobs, { q: "\t north \n 40 " }))).toEqual([2]);
    expect(ids(filterJobs(jobs, { q: "north fungicide" }))).toEqual([]);
  });

  it("treats empty, whitespace-only and undefined q as no text filter", () => {
    expect(filterJobs(jobs, { q: "" })).toHaveLength(4);
    expect(filterJobs(jobs, { q: "   \t " })).toHaveLength(4);
    expect(filterJobs(jobs, { q: undefined })).toHaveLength(4);
    expect(filterJobs(jobs, {})).toHaveLength(4);
  });

  it("returns an empty array when nothing matches", () => {
    expect(filterJobs(jobs, { q: "zzz" })).toEqual([]);
    expect(filterJobs([], { q: "a", status: "PLANNED" })).toEqual([]);
  });

  it("matches the product even when the field does not match (and vice versa)", () => {
    expect(ids(filterJobs(jobs, { q: "blend" }))).toEqual([3]);
    expect(ids(filterJobs(jobs, { q: "east" }))).toEqual([3]);
    // "north" is in a field (2) and in a product (3)
    expect(ids(filterJobs(jobs, { q: "north" }))).toEqual([2, 3]);
  });

  it("does not search other properties (crop, pilot, drone)", () => {
    expect(filterJobs(jobs, { q: "corn" })).toEqual([]);
    expect(filterJobs(jobs, { q: "pat" })).toEqual([]);
    expect(filterJobs(jobs, { q: "t40" })).toEqual([]);
  });

  it.each(["(", ")", "*", "[", "\\", "+", "?", ".*", "^$", "(?<", "{1,2}", "|"])(
    "treats %j literally and never throws",
    (q) => {
      expect(() => filterJobs(jobs, { q })).not.toThrow();
    },
  );

  it("finds special characters literally", () => {
    expect(ids(filterJobs(jobs, { q: "(generic)" }))).toEqual([2]);
    expect(ids(filterJobs(jobs, { q: "*5" }))).toEqual([4]);
    expect(ids(filterJobs(jobs, { q: "a+b" }))).toEqual([4]);
    expect(ids(filterJobs(jobs, { q: "[mix]" }))).toEqual([4]);
    expect(filterJobs(jobs, { q: ".*" })).toEqual([]);
  });

  it("does not mutate the input and returns a new array", () => {
    const snapshot = structuredClone(jobs);
    const result = filterJobs(jobs, {});
    expect(result).not.toBe(jobs);
    expect(jobs).toEqual(snapshot);
  });
});

describe("normalizeText", () => {
  it("lower-cases and strips diacritics", () => {
    expect(normalizeText("ÁGUA São João Çã")).toBe("agua sao joao ca");
    expect(normalizeText("")).toBe("");
  });
});

describe("sortJobs (edge cases)", () => {
  const list = [
    makeJob({ id: 5, scheduledDate: "2026-12-16" }),
    makeJob({ id: 2, scheduledDate: "2026-12-16" }),
    makeJob({ id: 9, scheduledDate: "2025-01-01" }),
    makeJob({ id: 1, scheduledDate: "2027-01-01" }),
  ];

  it("orders ascending with id ties ascending", () => {
    expect(ids(sortJobs(list, "date-asc"))).toEqual([9, 2, 5, 1]);
  });

  it("orders descending with id ties descending", () => {
    expect(ids(sortJobs(list, "date-desc"))).toEqual([1, 5, 2, 9]);
  });

  it("handles empty and single-item lists", () => {
    expect(sortJobs([], "date-asc")).toEqual([]);
    expect(ids(sortJobs([list[0]!], "date-desc"))).toEqual([5]);
  });

  it("does not mutate the input", () => {
    const before = ids(list);
    sortJobs(list, "date-asc");
    sortJobs(list, "date-desc");
    expect(ids(list)).toEqual(before);
  });

  it("is deterministic regardless of the input order", () => {
    expect(ids(sortJobs([...list].reverse(), "date-asc"))).toEqual(ids(sortJobs(list, "date-asc")));
  });
});

describe("countByStatus (edge cases)", () => {
  it("is all zero for an empty list", () => {
    expect(countByStatus([])).toEqual({ ALL: 0, PLANNED: 0, IN_PROGRESS: 0, COMPLETED: 0 });
  });

  it("counts a single status leaving the others at zero", () => {
    const jobs = [makeJob({ status: "COMPLETED" }), makeJob({ status: "COMPLETED" })];
    expect(countByStatus(jobs)).toEqual({ ALL: 2, PLANNED: 0, IN_PROGRESS: 0, COMPLETED: 2 });
  });

  it("counts a mix, and ALL equals the sum", () => {
    const jobs = [
      makeJob({ status: "PLANNED" }),
      makeJob({ status: "IN_PROGRESS" }),
      makeJob({ status: "PLANNED" }),
      makeJob({ status: "COMPLETED" }),
      makeJob({ status: "PLANNED" }),
    ];
    const counts = countByStatus(jobs);
    expect(counts).toEqual({ ALL: 5, PLANNED: 3, IN_PROGRESS: 1, COMPLETED: 1 });
    expect(counts.PLANNED + counts.IN_PROGRESS + counts.COMPLETED).toBe(counts.ALL);
  });
});

describe("formatScheduledDate (edge cases)", () => {
  it.each([
    ["2026-01-01", "Jan 1, 2026"],
    ["2026-12-31", "Dec 31, 2026"],
    ["2027-01-01", "Jan 1, 2027"],
    ["2024-02-29", "Feb 29, 2024"],
    ["2026-07-09", "Jul 9, 2026"],
    ["2026-10-10", "Oct 10, 2026"],
    ["0999-03-05", "Mar 5, 0999"],
  ])("formats %s as %s", (input, expected) => {
    expect(formatScheduledDate(input)).toBe(expected);
  });

  it("never shifts the day with the local timezone (no Date involved)", () => {
    const original = process.env.TZ;
    try {
      for (const tz of ["Pacific/Honolulu", "Pacific/Kiritimati"]) {
        process.env.TZ = tz;
        expect(formatScheduledDate("2026-12-16")).toBe("Dec 16, 2026");
      }
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });

  it("returns the input unchanged when it is not a valid ISO date", () => {
    expect(formatScheduledDate("")).toBe("");
    expect(formatScheduledDate("soon")).toBe("soon");
    expect(formatScheduledDate("16/12/2026")).toBe("16/12/2026");
    expect(formatScheduledDate("2026-13-01")).toBe("2026-13-01");
    expect(formatScheduledDate("2026-00-10")).toBe("2026-00-10");
  });

  it("documents lenient behavior: calendar-impossible days and timestamps are not rejected", () => {
    // Only the shape and month are checked: Feb 31 is rendered as is, and a time suffix is dropped.
    expect(formatScheduledDate("2026-02-31")).toBe("Feb 31, 2026");
    expect(formatScheduledDate("2026-12-16T23:59:00Z")).toBe("Dec 16, 2026");
  });
});

describe("pluralizeJobs (edge cases)", () => {
  it.each([
    [0, "0 jobs"],
    [1, "1 job"],
    [2, "2 jobs"],
    [100, "100 jobs"],
  ])("%i -> %s", (count, text) => {
    expect(pluralizeJobs(count)).toBe(text);
  });
});
