import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeJob } from "@/test/jobFixtures";
import { renderWithProviders } from "@/test/render";
import { JobList } from "./JobList";

describe("JobList", () => {
  it("is a named list with one item per job, in the given order", () => {
    renderWithProviders(<JobList jobs={[makeJob({ id: 2, fieldName: "B" }), makeJob({ id: 1, fieldName: "A" })]} />);
    const list = screen.getByRole("list", { name: "Jobs" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("B");
    expect(items[1]).toHaveTextContent("A");
  });
});
