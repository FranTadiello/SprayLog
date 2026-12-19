import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureAxe } from "vitest-axe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "@/hooks";
import { routes } from "@/routes";
import { stubApi } from "@/test/api";
import { jsonResponse } from "@/test/http";
import { makeJob } from "@/test/jobFixtures";
import { mockViewportWidth } from "@/test/matchMedia";
import { renderApp } from "@/test/render";

// jsdom has no layout engine, so axe cannot compute color contrast: that rule is skipped here
// (contrast of both themes is guarded in tokens.test.ts and checked in a real browser).
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

const axe = configureAxe({ rules: { "color-contrast": { enabled: false } } });

describe.each([
  ["normal", undefined],
  ["contrast", "contrast"],
] as const)("JobDetailPage accessibility (axe) in the %s theme", (_label, theme) => {
  it("has no violations for a high-wind job in progress", async () => {
    if (theme) window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    mockViewportWidth(360);
    stubApi({
      getJob: () => jsonResponse(makeJob({ id: 5, status: "IN_PROGRESS", windMph: 12, highWind: true })),
    });
    const { container } = renderApp(routes, "/jobs/5");
    await screen.findByRole("status");
    if (theme) await waitFor(() => expect(document.documentElement.dataset.theme).toBe("contrast"));
    expect(await axe(container)).toHaveNoViolations();
    // The current status is exposed without color: aria-current plus the step text.
    const current = container.querySelector('[aria-current="step"]');
    expect(current).toHaveTextContent("In Progress, current step");
  });

  it("has no violations with the wind modal open on an in-progress job without wind", async () => {
    if (theme) window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    mockViewportWidth(1280);
    stubApi({ getJob: () => jsonResponse(makeJob({ id: 5, status: "IN_PROGRESS", windMph: null })) });
    const { container } = renderApp(routes, "/jobs/5");
    await userEvent.setup().click(await screen.findByRole("button", { name: "Mark as Completed" }));
    expect(await screen.findByRole("dialog", { name: "Mark as Completed?" })).toBeInTheDocument();
    if (theme) await waitFor(() => expect(document.documentElement.dataset.theme).toBe("contrast"));
    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no violations with the delete modal open", async () => {
    if (theme) window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    mockViewportWidth(360);
    stubApi({ getJob: () => jsonResponse(makeJob({ id: 5, status: "COMPLETED", windMph: 8 })) });
    const { container } = renderApp(routes, "/jobs/5");
    await userEvent.setup().click(await screen.findByRole("button", { name: "Delete job" }));
    expect(await screen.findByRole("dialog", { name: /^Delete .+\?$/ })).toBeInTheDocument();
    if (theme) await waitFor(() => expect(document.documentElement.dataset.theme).toBe("contrast"));
    expect(await axe(container)).toHaveNoViolations();
  });
});
