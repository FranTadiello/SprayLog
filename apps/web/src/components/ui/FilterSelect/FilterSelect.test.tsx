import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FilterSelect } from "./FilterSelect";

const options = [
  { value: "ALL", label: "All (3)" },
  { value: "PLANNED", label: "Planned (1)" },
  { value: "DONE", label: "Done (2)" },
];

describe("FilterSelect", () => {
  it("is a native combobox named by its visible label", () => {
    render(<FilterSelect label="Status" value="ALL" options={options} onChange={() => {}} />);
    const select = screen.getByRole("combobox", { name: "Status" });
    expect(select.tagName).toBe("SELECT");
    expect(screen.getByText("Status").tagName).toBe("LABEL");
  });

  it("shows every option and the current value", () => {
    render(<FilterSelect label="Status" value="PLANNED" options={options} onChange={() => {}} />);
    const select = screen.getByRole("combobox", { name: "Status" });
    expect(select).toHaveValue("PLANNED");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["All (3)", "Planned (1)", "Done (2)"]);
    expect(screen.getByRole("option", { name: "Planned (1)" })).toHaveProperty("selected", true);
  });

  it("calls onChange with the chosen option value", async () => {
    const onChange = vi.fn();
    render(<FilterSelect label="Status" value="ALL" options={options} onChange={onChange} />);
    await userEvent.selectOptions(screen.getByRole("combobox"), "DONE");
    expect(onChange).toHaveBeenCalledExactlyOnceWith("DONE");
  });

  it("selecting by visible label works too", async () => {
    const onChange = vi.fn();
    render(<FilterSelect label="Status" value="ALL" options={options} onChange={onChange} />);
    await userEvent.selectOptions(screen.getByRole("combobox"), "Planned (1)");
    expect(onChange).toHaveBeenCalledWith("PLANNED");
  });

  it("reflects the `active` flag only through styling (no extra semantics)", () => {
    const { container, rerender } = render(
      <FilterSelect label="S" value="ALL" options={options} onChange={() => {}} />,
    );
    const before = container.firstElementChild?.className;
    rerender(<FilterSelect label="S" value="ALL" options={options} onChange={() => {}} active />);
    expect(container.firstElementChild?.className).not.toBe(before);
    expect(container.firstElementChild?.className).toContain("active");
  });

  it("has a decorative chevron and is reachable by keyboard", async () => {
    const user = userEvent.setup();
    const { container } = render(<FilterSelect label="Status" value="ALL" options={options} onChange={() => {}} />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    await user.tab();
    expect(screen.getByRole("combobox")).toHaveFocus();
  });
});
