import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "./StatusBadge";

describe("StatusBadge", () => {
  it.each([
    ["PLANNED", "Planned"],
    ["IN_PROGRESS", "In Progress"],
    ["COMPLETED", "Completed"],
  ] as const)("shows the word for %s", (status, text) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it.each(["PLANNED", "IN_PROGRESS", "COMPLETED"] as const)(
    "%s: text plus a decorative icon (not color alone)",
    (status) => {
      const { container } = render(<StatusBadge status={status} />);
      const svg = container.querySelector("svg");
      expect(svg).toHaveAttribute("aria-hidden", "true");
      expect(svg?.querySelector("circle, path")).not.toBeNull();
      expect(container.textContent?.trim()).not.toBe("");
    },
  );

  it("uses a different mark for each status", () => {
    const markup = (status: "PLANNED" | "IN_PROGRESS" | "COMPLETED") =>
      render(<StatusBadge status={status} />).container.querySelector("svg")?.innerHTML;
    const marks = new Set([markup("PLANNED"), markup("IN_PROGRESS"), markup("COMPLETED")]);
    expect(marks.size).toBe(3);
  });

  it("has no interactive semantics", () => {
    render(<StatusBadge status="PLANNED" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
