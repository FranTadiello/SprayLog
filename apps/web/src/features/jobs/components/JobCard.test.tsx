import { HIGH_WIND_ALERT } from "@spraylog/shared";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeJob } from "@/test/jobFixtures";
import { renderWithProviders } from "@/test/render";
import { JobCard } from "./JobCard";
import { WindBadge } from "./WindBadge";

describe("JobCard", () => {
  it.each([
    ["PLANNED", "Planned"],
    ["IN_PROGRESS", "In Progress"],
    ["COMPLETED", "Completed"],
  ] as const)("a %s job has a single descriptive link", (status, label) => {
    renderWithProviders(
      <JobCard
        job={makeJob({ id: 7, fieldName: "North 40", productName: "Fungicide", status, scheduledDate: "2026-12-16" })}
      />,
    );
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/jobs/7");
    expect(link).toHaveAccessibleName(`North 40, ${label}, Fungicide, scheduled Dec 16, 2026`);
  });

  it("shows field, status text, product and formatted date as visible text", () => {
    renderWithProviders(
      <JobCard
        job={makeJob({
          fieldName: "East Pasture",
          productName: "2,4-D",
          status: "COMPLETED",
          scheduledDate: "2027-01-05",
        })}
      />,
    );
    const link = screen.getByRole("link");
    expect(link).toHaveTextContent("East Pasture");
    expect(link).toHaveTextContent("Completed");
    expect(link).toHaveTextContent("2,4-D");
    expect(link).toHaveTextContent("Jan 5, 2027");
  });

  it("has no wind badge and no aria-label suffix without high wind", () => {
    renderWithProviders(<JobCard job={makeJob({ highWind: false })} />);
    expect(screen.queryByText("High wind, drift risk")).not.toBeInTheDocument();
    expect(screen.getByRole("link").getAttribute("aria-label")).not.toMatch(/wind/i);
  });

  it("adds the wind badge and the aria-label suffix for high wind", () => {
    renderWithProviders(<JobCard job={makeJob({ highWind: true, windMph: 15 })} />);
    expect(screen.getByText("High wind, drift risk")).toBeInTheDocument();
    expect(screen.getByRole("link").getAttribute("aria-label")).toMatch(/, High wind, drift risk$/);
  });

  it("nests no other interactive element inside the link", () => {
    renderWithProviders(<JobCard job={makeJob({ highWind: true })} />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("WindBadge", () => {
  it("is text plus a decorative icon (not color alone)", () => {
    const { container } = renderWithProviders(<WindBadge alert={HIGH_WIND_ALERT} />);
    expect(screen.getByText(HIGH_WIND_ALERT)).toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("renders nothing without an alert", () => {
    const { container } = renderWithProviders(<WindBadge alert={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
