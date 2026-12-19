import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LoadingRegion } from "./LoadingRegion";

describe("LoadingRegion", () => {
  it("is busy, announces the label once as a status, and hides the placeholder body", () => {
    const { container } = render(
      <LoadingRegion label="Loading jobs…" className="outer" bodyClassName="inner">
        <span data-testid="shape" />
      </LoadingRegion>,
    );
    const region = container.firstElementChild;
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(region).toHaveClass("outer");
    expect(screen.getByRole("status")).toHaveTextContent("Loading jobs…");
    const body = screen.getByTestId("shape").parentElement;
    expect(body).toHaveAttribute("aria-hidden", "true");
    expect(body).toHaveClass("inner");
  });
});
