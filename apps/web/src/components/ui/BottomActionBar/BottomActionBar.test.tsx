import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BottomActionBar } from "./BottomActionBar";

describe("BottomActionBar", () => {
  it("renders its children and adds no landmark of its own", () => {
    const { container } = render(
      <BottomActionBar>
        <button type="button">Action</button>
      </BottomActionBar>,
    );
    expect(screen.getByRole("button", { name: "Action" })).toBeInTheDocument();
    // It is a plain container: no navigation/toolbar/banner/complementary landmark is announced.
    for (const role of ["navigation", "toolbar", "banner", "complementary", "contentinfo", "region"]) {
      expect(screen.queryByRole(role)).not.toBeInTheDocument();
    }
    expect(container.firstElementChild?.tagName).toBe("DIV");
  });

  it("split lays out its children as a fixed first one and a filling second one", () => {
    const { container } = render(
      <BottomActionBar split>
        <a href="/edit">Edit</a>
        <button type="button">Start job</button>
      </BottomActionBar>,
    );
    expect(container.querySelector(".split")).toContainElement(screen.getByRole("link", { name: "Edit" }));
  });
});
