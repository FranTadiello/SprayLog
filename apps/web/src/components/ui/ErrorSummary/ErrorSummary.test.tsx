import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { ErrorSummary, type ErrorSummaryItem } from "./index";

const items: ErrorSummaryItem[] = [
  { name: "fieldName", targetId: "f-name", label: "Field name", message: "Field name is required." },
  { name: "crop", targetId: "f-crop", label: "Crop", message: "Select a crop." },
];

describe("ErrorSummary", () => {
  it("is a region named by its heading (h2) and has a decorative icon", () => {
    render(<ErrorSummary heading="2 fields need attention. Fix them and save again." items={items} />);
    const region = screen.getByRole("region", { name: "2 fields need attention. Fix them and save again." });
    expect(within(region).getByRole("heading", { level: 2 })).toHaveTextContent("2 fields need attention.");
    expect(region.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("lists one link per item, in the given order, with the message next to it", () => {
    render(<ErrorSummary heading="h" items={items} />);
    const listItems = screen.getAllByRole("listitem");
    expect(listItems.map((li) => li.textContent)).toEqual([
      "Field name: Field name is required.",
      "Crop: Select a crop.",
    ]);
    expect(screen.getByRole("link", { name: "Field name" })).toHaveAttribute("href", "#f-name");
    expect(screen.getByRole("link", { name: "Crop" })).toHaveAttribute("href", "#f-crop");
  });

  it("without items it is a message only (no list)", () => {
    render(<ErrorSummary heading="Couldn't save the job." />);
    expect(screen.getByRole("region", { name: "Couldn't save the job." })).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("clicking a link calls onSelect with the field name and keeps the URL untouched", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<ErrorSummary heading="h" items={items} onSelect={onSelect} />);
    const before = window.location.href;
    await user.click(screen.getByRole("link", { name: "Crop" }));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("crop");
    expect(window.location.href).toBe(before);
  });

  it("the link click is default-prevented only when onSelect handles it", () => {
    const { rerender } = render(<ErrorSummary heading="h" items={items} onSelect={() => {}} />);
    const handled = new MouseEvent("click", { bubbles: true, cancelable: true });
    screen.getByRole("link", { name: "Crop" }).dispatchEvent(handled);
    expect(handled.defaultPrevented).toBe(true);

    rerender(<ErrorSummary heading="h" items={items} />);
    const native = new MouseEvent("click", { bubbles: true, cancelable: true });
    screen.getByRole("link", { name: "Crop" }).dispatchEvent(native);
    expect(native.defaultPrevented).toBe(false);
  });

  it("is focusable programmatically through its ref (tabindex -1) but does not steal focus on mount", () => {
    const ref = createRef<HTMLElement>();
    render(<ErrorSummary ref={ref} heading="h" items={items} />);
    const region = screen.getByRole("region");
    expect(region).toHaveAttribute("tabindex", "-1");
    expect(region).not.toHaveFocus();
    ref.current!.focus();
    expect(region).toHaveFocus();
  });
});
