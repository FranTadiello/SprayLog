import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureAxe } from "vitest-axe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "@/hooks";
import { routes } from "@/routes";
import { stubApi, type ApiHandlers } from "@/test/api";
import { jsonResponse } from "@/test/http";
import { cancelLink, FORM_CONTROL_NAMES, saveButton, waitForFormReady } from "@/test/jobFormUi";
import { mockViewportWidth } from "@/test/matchMedia";
import { renderApp } from "@/test/render";

// jsdom has no layout engine, so axe cannot compute color contrast: that rule is skipped here.
// Contrast of both themes is guarded at the token level (tokens.test.ts) and must be checked in a real browser.
beforeEach(() => {
  // axe probes <canvas>; jsdom has none and would log "not implemented" noise.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

const axe = configureAxe({ rules: { "color-contrast": { enabled: false } } });

interface Scenario {
  name: string;
  handlers?: Partial<ApiHandlers>;
  ready: () => Promise<unknown>;
}

const scenarios: Scenario[] = [
  { name: "initial", ready: waitForFormReady },
  {
    name: "client errors (summary visible)",
    ready: async () => {
      await waitForFormReady();
      await userEvent.setup().click(saveButton());
      await screen.findByRole("region", { name: /8 fields need attention/ });
    },
  },
  {
    name: "lookup failure",
    handlers: { crops: () => jsonResponse({}, 500) },
    ready: () => screen.findByRole("alert"),
  },
];

describe.each([
  ["normal", undefined],
  ["contrast", "contrast"],
] as const)("NewJobPage accessibility (axe) in the %s theme", (_label, theme) => {
  describe("mobile viewport (360px)", () => {
    it.each(scenarios)("has no violations: $name", async ({ handlers, ready }) => {
      if (theme) window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      mockViewportWidth(360);
      stubApi(handlers);
      const { container } = renderApp(routes, "/jobs/new");
      await ready();
      if (theme) await waitFor(() => expect(document.documentElement.dataset.theme).toBe("contrast"));
      expect(await axe(container)).toHaveNoViolations();
    });
  });
});

describe("NewJobPage accessibility: keyboard, names and ids", () => {
  it("tab order: skip link, header, every field in visual order incl. Tank size, Cancel, Save", async () => {
    mockViewportWidth(360);
    stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();

    const stops: HTMLElement[] = [];
    for (let i = 0; i < 16; i++) {
      await user.tab();
      stops.push(document.activeElement as HTMLElement);
    }
    const [skip, back, toggle, ...rest] = stops;
    expect(skip).toHaveAccessibleName("Skip to content");
    expect(back).toHaveAccessibleName("Back");
    expect(toggle?.closest("header")).not.toBeNull();
    FORM_CONTROL_NAMES.forEach((name, index) => expect(rest[index]).toHaveAccessibleName(name));
    expect(rest[FORM_CONTROL_NAMES.length]).toBe(cancelLink());
    expect(rest[FORM_CONTROL_NAMES.length + 1]).toBe(saveButton());
  });

  it("every control has a name and one <label>; ids are unique and aria references resolve, also with errors", async () => {
    stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();
    const check = () => {
      for (const control of document.querySelectorAll<HTMLElement>("main input, main select, main button, main a")) {
        expect(control, control.outerHTML).toHaveAccessibleName();
      }
      for (const input of document.querySelectorAll<HTMLInputElement | HTMLSelectElement>("main input, main select")) {
        expect(input.labels?.length, input.outerHTML).toBe(1);
      }
      const ids = Array.from(document.querySelectorAll("[id]")).map((el) => el.id);
      expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
      for (const el of document.querySelectorAll("[aria-describedby], [aria-labelledby]")) {
        const refs = `${el.getAttribute("aria-describedby") ?? ""} ${el.getAttribute("aria-labelledby") ?? ""}`;
        for (const id of refs.trim().split(/\s+/)) expect(document.getElementById(id), `#${id}`).not.toBeNull();
      }
    };
    check();
    await user.click(saveButton());
    await screen.findByRole("region", { name: /8 fields need attention/ });
    check();
  });
});
