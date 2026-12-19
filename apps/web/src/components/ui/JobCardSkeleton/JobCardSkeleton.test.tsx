import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { JobCardSkeleton } from "./JobCardSkeleton";

describe("JobCardSkeleton", () => {
  it("is purely decorative: hidden from assistive technology, no text, nothing focusable", () => {
    const { container } = render(<JobCardSkeleton />);
    const card = container.firstElementChild;
    expect(card).toHaveAttribute("aria-hidden", "true");
    expect(card?.textContent).toBe("");
    expect(card?.querySelectorAll("a, button, input, select, [tabindex]")).toHaveLength(0);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
