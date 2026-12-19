import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EmptyState } from "./EmptyState";

describe("EmptyState", () => {
  it.each([
    ["no-jobs", "No jobs yet", "Create your first job to get started."],
    ["no-matches", "No jobs match your filters", "Try a different status or search term."],
    ["error", "Couldn’t load jobs", "Check your connection and try again."],
    ["not-found", "Job not found", "This job may have been deleted or the link is wrong."],
  ] as const)("%s has its default copy under an h2", (kind, title, description) => {
    render(<EmptyState kind={kind} />);
    expect(screen.getByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    expect(screen.getByText(description)).toBeInTheDocument();
  });

  it("only the error kind is an alert, and it has an icon", () => {
    const { container, rerender } = render(<EmptyState kind="error" />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    for (const kind of ["no-jobs", "no-matches", "not-found"] as const) {
      rerender(<EmptyState kind={kind} />);
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(container.querySelector("svg")).toBeNull();
    }
  });

  it("overrides title and description", () => {
    render(<EmptyState kind="error" title="Custom" description="Server said no." />);
    expect(screen.getByRole("heading", { name: "Custom" })).toBeInTheDocument();
    expect(screen.getByText("Server said no.")).toBeInTheDocument();
    expect(screen.queryByText("Check your connection and try again.")).not.toBeInTheDocument();
  });

  it("renders the action only when provided", () => {
    const { rerender } = render(<EmptyState kind="no-jobs" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(<EmptyState kind="no-jobs" action={<button type="button">Do it</button>} />);
    expect(screen.getByRole("button", { name: "Do it" })).toBeInTheDocument();
  });
});
