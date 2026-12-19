import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TankSizeField } from "./TankSizeField";

describe("TankSizeField", () => {
  it.each([
    [10.5, "10.5 gal"],
    [5.3, "5.3 gal"],
    [undefined, "—"],
  ])("tank %s → %j", (tankGal, text) => {
    render(<TankSizeField tankGal={tankGal} />);
    expect(screen.getByRole("textbox", { name: "Tank size (set by drone model)" })).toHaveValue(text);
  });

  it("is read-only, focusable, not required, and has a decorative lock", () => {
    const { container } = render(<TankSizeField tankGal={10.5} />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("readonly");
    expect(input).not.toBeDisabled();
    expect(input).not.toBeRequired();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
