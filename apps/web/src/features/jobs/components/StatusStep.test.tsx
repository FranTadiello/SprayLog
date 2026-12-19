import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusSteps } from "./StatusStep";

const steps = () => within(screen.getByRole("list", { name: "Job progress" })).getAllByRole("listitem");

describe("StatusSteps", () => {
  it("PLANNED: first step current, the others not reached", () => {
    render(<StatusSteps status="PLANNED" />);
    expect(steps().map((step) => step.textContent)).toEqual([
      "Planned, current step",
      "In Progress, not reached yet",
      "Completed, not reached yet",
    ]);
    expect(steps().map((step) => step.getAttribute("aria-current"))).toEqual(["step", null, null]);
  });

  it("IN_PROGRESS: Planned done, In Progress current", () => {
    render(<StatusSteps status="IN_PROGRESS" />);
    expect(steps().map((step) => step.textContent)).toEqual([
      "Planned, done",
      "In Progress, current step",
      "Completed, not reached yet",
    ]);
  });

  it("COMPLETED: every step is done and none is current", () => {
    render(<StatusSteps status="COMPLETED" />);
    expect(steps().every((step) => step.textContent?.endsWith(", done"))).toBe(true);
    expect(steps().some((step) => step.hasAttribute("aria-current"))).toBe(false);
  });
});
