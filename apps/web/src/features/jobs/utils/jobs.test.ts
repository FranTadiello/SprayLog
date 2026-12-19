import { describe, expect, it } from "vitest";
import type { JobDto } from "@/api";
import { countByStatus, filterJobs, formatScheduledDate, isJobStatus, pluralizeJobs, sortJobs, STATUS_LABELS } from ".";

function job(overrides: Partial<JobDto>): JobDto {
  return {
    id: 1,
    fieldName: "North 40",
    crop: "Corn",
    productName: "Glyphosate",
    pilotName: "Pat",
    droneModel: { code: "T40", name: "T40", tankGal: 10 },
    applicationRate: 2,
    areaAcres: 10,
    scheduledDate: "2026-12-16",
    windMph: null,
    status: "PLANNED",
    totalGal: 20,
    tankLoads: 2,
    highWind: false,
    canComplete: false,
    alert: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

const jobs = [
  job({ id: 1, fieldName: "North 40", productName: "Fungicide (generic)", status: "IN_PROGRESS" }),
  job({ id: 2, fieldName: "Várzea Grande", productName: "Glyphosate", status: "PLANNED" }),
  job({ id: 3, fieldName: "East Pasture", productName: "2,4-D", status: "COMPLETED" }),
];

describe("filterJobs", () => {
  it("returns everything without filters", () => {
    expect(filterJobs(jobs, {})).toHaveLength(3);
    expect(filterJobs(jobs, { status: undefined, q: "   " })).toHaveLength(3);
  });

  it("filters by status", () => {
    expect(filterJobs(jobs, { status: "COMPLETED" }).map((j) => j.id)).toEqual([3]);
  });

  it("matches field or product, ignoring case and accents", () => {
    expect(filterJobs(jobs, { q: "NORTH" }).map((j) => j.id)).toEqual([1]);
    expect(filterJobs(jobs, { q: "varzea" }).map((j) => j.id)).toEqual([2]);
    expect(filterJobs(jobs, { q: "glyph" }).map((j) => j.id)).toEqual([2]);
  });

  it("requires every word to match, in any order, across field and product", () => {
    expect(filterJobs(jobs, { q: "  fungicide   north " }).map((j) => j.id)).toEqual([1]);
    expect(filterJobs(jobs, { q: "north glyphosate" })).toEqual([]);
  });

  it("combines status and text", () => {
    expect(filterJobs(jobs, { status: "PLANNED", q: "north" })).toEqual([]);
    expect(filterJobs(jobs, { status: "IN_PROGRESS", q: "north" })).toHaveLength(1);
  });

  it("does not mutate the input", () => {
    const copy = [...jobs];
    filterJobs(jobs, { q: "x" });
    expect(jobs).toEqual(copy);
  });
});

describe("sortJobs", () => {
  const dated = [
    job({ id: 3, scheduledDate: "2026-12-18" }),
    job({ id: 2, scheduledDate: "2026-12-16" }),
    job({ id: 1, scheduledDate: "2026-12-16" }),
    job({ id: 4, scheduledDate: "2026-11-30" }),
  ];

  it("sorts ascending by date, ties by id ascending", () => {
    expect(sortJobs(dated, "date-asc").map((j) => j.id)).toEqual([4, 1, 2, 3]);
  });

  it("sorts descending by date, ties by id descending", () => {
    expect(sortJobs(dated, "date-desc").map((j) => j.id)).toEqual([3, 2, 1, 4]);
  });

  it("returns a new array", () => {
    const sorted = sortJobs(dated, "date-asc");
    expect(sorted).not.toBe(dated);
    expect(dated.map((j) => j.id)).toEqual([3, 2, 1, 4]);
  });
});

describe("countByStatus", () => {
  it("counts all and each status", () => {
    expect(countByStatus(jobs)).toEqual({ ALL: 3, PLANNED: 1, IN_PROGRESS: 1, COMPLETED: 1 });
    expect(countByStatus([])).toEqual({ ALL: 0, PLANNED: 0, IN_PROGRESS: 0, COMPLETED: 0 });
  });
});

describe("formatScheduledDate", () => {
  it("formats from the string parts", () => {
    expect(formatScheduledDate("2026-12-16")).toBe("Dec 16, 2026");
    expect(formatScheduledDate("2027-01-05")).toBe("Jan 5, 2027");
  });

  it("returns the input when it is not an ISO date", () => {
    expect(formatScheduledDate("soon")).toBe("soon");
  });
});

describe("pluralizeJobs", () => {
  it("handles 0, 1 and many", () => {
    expect(pluralizeJobs(0)).toBe("0 jobs");
    expect(pluralizeJobs(1)).toBe("1 job");
    expect(pluralizeJobs(12)).toBe("12 jobs");
  });
});

describe("status helpers", () => {
  it("labels every status and validates values", () => {
    expect(STATUS_LABELS).toEqual({ PLANNED: "Planned", IN_PROGRESS: "In Progress", COMPLETED: "Completed" });
    expect(isJobStatus("IN_PROGRESS")).toBe(true);
    expect(isJobStatus("ALL")).toBe(false);
    expect(isJobStatus(null)).toBe(false);
  });
});
