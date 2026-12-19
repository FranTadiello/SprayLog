import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ClearFilters } from "./ClearFilters";

describe("ClearFilters", () => {
  it("is a button named 'Clear filters' by default", () => {
    render(<ClearFilters />);
    const button = screen.getByRole("button", { name: "Clear filters" });
    expect(button).toHaveAttribute("type", "button");
  });

  it("accepts custom text", () => {
    render(<ClearFilters>Reset</ClearFilters>);
    expect(screen.getByRole("button", { name: "Reset" })).toBeInTheDocument();
  });

  it("calls onClick by click and by keyboard", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<ClearFilters onClick={onClick} />);
    await user.click(screen.getByRole("button"));
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it("has a decorative icon that does not add to the name", () => {
    const { container } = render(<ClearFilters />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button")).toHaveAccessibleName("Clear filters");
  });
});
