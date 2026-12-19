import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { configureAxe } from "vitest-axe";
import { IconButton } from "./IconButton";

// jsdom has no layout engine, so the color-contrast rule is skipped (contrast is guarded in tokens.test.ts).
const axe = configureAxe({ rules: { "color-contrast": { enabled: false } } });

describe("IconButton", () => {
  it("is named by its label (no visible text), is a button and calls onClick; disabled does nothing", async () => {
    const onClick = vi.fn();
    const { rerender } = render(<IconButton icon="trash" label="Delete job" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Delete job" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveTextContent("");
    await userEvent.setup().click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(<IconButton icon="trash" label="Delete job" onClick={onClick} disabled />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Delete job" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("has no axe violations, enabled or disabled", async () => {
    const { container, rerender } = render(<IconButton icon="trash" label="Delete job" />);
    expect(await axe(container)).toHaveNoViolations();
    rerender(<IconButton icon="trash" label="Delete job" disabled />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
