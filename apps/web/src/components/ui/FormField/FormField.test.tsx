import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { DateField, ReadOnlyField, SelectField, TextField } from "./index";

const options = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
];

describe("TextField", () => {
  it("associates its label with the input", () => {
    render(<TextField label="Pilot name" />);
    const input = screen.getByLabelText("Pilot name");
    expect(input).toBe(screen.getByRole("textbox", { name: "Pilot name" }));
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveAttribute("autocomplete", "off");
  });

  it("required: visible '*' is hidden from assistive tech, which hears '(required)'; input is required", () => {
    render(<TextField label="Pilot name" required />);
    const input = screen.getByRole<HTMLInputElement>("textbox");
    expect(input).toBeRequired();
    expect(input).toHaveAccessibleName(/^Pilot name\s*\(required\)$/);
    const label = input.labels![0]!;
    expect(label.querySelector('[aria-hidden="true"]')).toHaveTextContent("*");
  });

  it("hint is linked with aria-describedby", () => {
    render(<TextField label="Name" hint="As on the licence" />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAccessibleDescription("As on the licence");
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("error: aria-invalid, message linked, decorative icon + text; hint and error are both described", () => {
    render(<TextField label="Name" hint="Hint text" error="Name is required." />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Hint text Name is required.");
    const message = screen.getByText("Name is required.").closest("p")!;
    expect(message.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(input.getAttribute("aria-describedby")!.split(" ")).toHaveLength(2);
  });

  it("uses the given id (the Error Summary links to it) and derives hint/error ids from it", () => {
    render(<TextField label="Name" id="custom" hint="h" error="e" />);
    expect(screen.getByRole("textbox")).toHaveAttribute("id", "custom");
    expect(screen.getByRole("textbox")).toHaveAttribute("aria-describedby", "custom-hint custom-error");
    expect(document.getElementById("custom-error")).toHaveTextContent("e");
  });

  it("calls onChange and shows what is typed (controlled)", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    function Controlled() {
      const [value, setValue] = useState("");
      return (
        <TextField
          label="Name"
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setValue(event.target.value);
          }}
        />
      );
    }
    render(<Controlled />);
    await user.type(screen.getByRole("textbox"), "Hi");
    expect(onChange).toHaveBeenLastCalledWith("Hi");
    expect(screen.getByRole("textbox")).toHaveValue("Hi");
  });

  it("forwards inputMode, placeholder and name; forwards ref", () => {
    const ref = { current: null as HTMLInputElement | null };
    render(<TextField label="Rate" inputMode="decimal" placeholder="Optional" name="rate" ref={ref} />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("inputmode", "decimal");
    expect(input).toHaveAttribute("placeholder", "Optional");
    expect(input).toHaveAttribute("name", "rate");
    expect(ref.current).toBe(input);
  });
});

describe("SelectField", () => {
  it("renders the placeholder first and the options after, with label association", () => {
    render(<SelectField label="Crop" placeholder="Select crop" options={options} />);
    const select = screen.getByRole("combobox", { name: "Crop" });
    expect(Array.from(select.querySelectorAll("option")).map((o) => o.textContent)).toEqual([
      "Select crop",
      "Alpha",
      "Beta",
    ]);
    expect(select).toHaveValue("");
  });

  it("required marker + assistive 'required'", () => {
    render(<SelectField label="Crop" required placeholder="Select" options={options} />);
    const select = screen.getByRole("combobox");
    expect(select).toBeRequired();
    expect(select).toHaveAccessibleName(/^Crop\s*\(required\)$/);
  });

  it("onChange fires with the chosen value", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SelectField label="Crop" placeholder="Select" options={options} onChange={(e) => onChange(e.target.value)} />,
    );
    await user.selectOptions(screen.getByRole("combobox"), "Beta");
    expect(onChange).toHaveBeenCalledWith("b");
  });
  it("loading: disabled, busy, and the placeholder says 'Loading…'", () => {
    render(<SelectField label="Crop" placeholder="Select crop" options={[]} loading />);
    const select = screen.getByRole("combobox");
    expect(select).toBeDisabled();
    expect(select).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("option", { name: "Loading…" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Select crop" })).not.toBeInTheDocument();
  });
});

describe("DateField", () => {
  it("is a native date input labelled by its label, with a decorative calendar icon", () => {
    const { container } = render(<DateField label="Scheduled date" required />);
    const input = screen.getByLabelText<HTMLInputElement>(/^Scheduled date/);
    expect(input).toHaveAttribute("type", "date");
    expect(input).toBeRequired();
    expect(input).toHaveAccessibleName(/^Scheduled date\s*\(required\)$/);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("onChange gets the YYYY-MM-DD value; an impossible date is dropped by the input", async () => {
    const onChange = vi.fn();
    render(<DateField label="Date" onChange={(e) => onChange(e.target.value)} />);
    const input = screen.getByLabelText<HTMLInputElement>("Date");
    const { fireEvent } = await import("@testing-library/react");
    fireEvent.change(input, { target: { value: "2026-12-16" } });
    expect(onChange).toHaveBeenLastCalledWith("2026-12-16");
    fireEvent.change(input, { target: { value: "2026-02-30" } });
    expect(input).toHaveValue("");
  });

  it("disabled", () => {
    render(<DateField label="Date" disabled />);
    expect(screen.getByLabelText("Date")).toBeDisabled();
  });
});

describe("ReadOnlyField", () => {
  it("shows the value in a read-only, focusable (not disabled) input with a decorative lock", () => {
    const { container } = render(<ReadOnlyField label="Tank size" value="10.5 gal" />);
    const input = screen.getByRole("textbox", { name: "Tank size" });
    expect(input).toHaveValue("10.5 gal");
    expect(input).toHaveAttribute("readonly");
    expect(input).not.toBeDisabled();
    expect(input).not.toBeRequired();
    input.focus();
    expect(input).toHaveFocus();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("typing changes nothing", async () => {
    const user = userEvent.setup();
    render(<ReadOnlyField label="Tank size" value="10.5 gal" />);
    const input = screen.getByRole("textbox");
    await user.type(input, "abc");
    await user.keyboard("{Backspace}{Delete}");
    expect(input).toHaveValue("10.5 gal");
  });

  it("has no name unless one is given (so a form never submits it), and describes its hint", () => {
    const { rerender } = render(<ReadOnlyField label="Tank size" value="x" hint="Set by drone" />);
    const input = screen.getByRole("textbox");
    expect(input).not.toHaveAttribute("name");
    expect(input).toHaveAccessibleDescription("Set by drone");
    rerender(<ReadOnlyField label="Tank size" value="x" name="tank" />);
    expect(screen.getByRole("textbox")).toHaveAttribute("name", "tank");
  });
});
