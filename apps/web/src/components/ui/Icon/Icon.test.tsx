import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Icon } from "./Icon";

describe("Icon", () => {
  it("is decorative (aria-hidden, no role, not focusable) without a title", () => {
    const { container } = render(<Icon name="check" />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).not.toHaveAttribute("role");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("is exposed as an image with an accessible name when a title is given", () => {
    render(<Icon name="warning" title="Warning" />);
    expect(screen.getByRole("img", { name: "Warning" })).not.toHaveAttribute("aria-hidden");
  });

  it("applies the size to width and height", () => {
    const { container } = render(<Icon name="back" size={32} />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("width", "32");
    expect(svg).toHaveAttribute("height", "32");
  });

  it("renders drawable content for every icon name", () => {
    for (const name of [
      "back",
      "calendar",
      "check",
      "chevron",
      "close",
      "contrast",
      "error",
      "lock",
      "search",
      "trash",
      "warning",
    ] as const) {
      const { container, unmount } = render(<Icon name={name} />);
      expect(container.querySelector("svg path")).not.toBeNull();
      unmount();
    }
  });
});
