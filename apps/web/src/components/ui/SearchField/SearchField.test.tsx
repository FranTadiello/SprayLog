import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { SearchField } from "./SearchField";

describe("SearchField", () => {
  it("is a search input named by its (visually hidden) label", () => {
    render(<SearchField label="Search jobs" placeholder="Search field or product" />);
    const input = screen.getByRole("searchbox", { name: "Search jobs" });
    expect(input).toHaveAttribute("type", "search");
    expect(input).toHaveAttribute("placeholder", "Search field or product");
    expect(screen.getByLabelText("Search jobs")).toBe(input);
  });

  it("disables browser autocomplete", () => {
    render(<SearchField label="Search" />);
    expect(screen.getByRole("searchbox")).toHaveAttribute("autocomplete", "off");
  });

  it("calls onChange for each typed character", async () => {
    const onChange = vi.fn();
    render(<SearchField label="Search" onChange={onChange} />);
    await userEvent.type(screen.getByRole("searchbox"), "abc");
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it("works controlled", async () => {
    function Controlled() {
      const [value, setValue] = useState("");
      return <SearchField label="Search" value={value} onChange={(e) => setValue(e.target.value)} />;
    }
    render(<Controlled />);
    await userEvent.type(screen.getByRole("searchbox"), "north");
    expect(screen.getByRole("searchbox")).toHaveValue("north");
  });

  it("forwards the ref to the input", () => {
    const ref = createRef<HTMLInputElement>();
    render(<SearchField label="Search" ref={ref} />);
    expect(ref.current).toBe(screen.getByRole("searchbox"));
  });

  it("has a decorative icon", () => {
    const { container } = render(<SearchField label="Search" />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("gives two fields distinct ids", () => {
    render(
      <>
        <SearchField label="One" />
        <SearchField label="Two" />
      </>,
    );
    expect(screen.getByLabelText("One").id).not.toBe(screen.getByLabelText("Two").id);
  });
});
