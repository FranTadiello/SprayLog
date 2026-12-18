import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { jsonResponse, stubFetch } from "@/test/http";
import { renderApp } from "@/test/render";

const paths = ["/", "/jobs/new", "/jobs/1", "/jobs/1/edit", "/nope"];

describe("basic accessibility", () => {
  beforeEach(() => {
    stubFetch(() => jsonResponse({ status: "ok", database: "up" }));
  });

  it.each(paths)("%s has unique ids, one h1, named controls and decorative images", async (path) => {
    const { container } = renderApp(routes, path);
    if (path === "/") await screen.findByText("API: online");

    const ids = [...container.querySelectorAll("[id]")].map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);

    for (const control of [
      ...screen.queryAllByRole("button"),
      ...screen.queryAllByRole("switch"),
      ...screen.queryAllByRole("link"),
    ]) {
      expect(control, control.outerHTML).toHaveAccessibleName();
    }

    for (const img of container.querySelectorAll("img")) expect(img).toHaveAttribute("alt", "");
    for (const svg of container.querySelectorAll("svg")) expect(svg).toHaveAttribute("aria-hidden", "true");
  });

  it("every switch exposes aria-checked", () => {
    renderApp(routes);
    for (const sw of screen.getAllByRole("switch")) expect(sw).toHaveAttribute("aria-checked");
  });

  it("has no positive tabindex and nothing but #main is programmatically-only focusable", () => {
    const { container } = renderApp(routes, "/jobs/new");
    for (const el of container.querySelectorAll("[tabindex]")) {
      expect(Number(el.getAttribute("tabindex"))).toBeLessThanOrEqual(0);
    }
    const negatives = [...container.querySelectorAll('[tabindex="-1"]')];
    expect(negatives.map((el) => el.id)).toEqual(["main"]);
  });

  it("the API status line is a polite live region (role=status)", async () => {
    renderApp(routes);
    expect(await screen.findByRole("status")).toBeInTheDocument();
  });
});
