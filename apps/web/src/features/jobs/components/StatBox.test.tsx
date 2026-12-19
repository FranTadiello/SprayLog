import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatBox } from "./StatBox";

describe("StatBox", () => {
  it("shows label, value and unit as given", () => {
    render(<StatBox label="Tank loads" value="29" unit="of 10.5 gal (T50)" />);
    expect(screen.getByText("Tank loads")).toBeInTheDocument();
    expect(screen.getByText("29")).toBeInTheDocument();
    expect(screen.getByText("of 10.5 gal (T50)")).toBeInTheDocument();
  });
});
