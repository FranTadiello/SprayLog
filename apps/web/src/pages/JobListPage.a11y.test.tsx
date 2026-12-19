import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureAxe } from "vitest-axe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "@/hooks";
import { routes } from "@/routes";
import { jsonResponse, stubFetch } from "@/test/http";
import { sampleJobs } from "@/test/jobFixtures";
import { mockViewportWidth } from "@/test/matchMedia";
import { renderApp } from "@/test/render";

// jsdom has no layout engine, so axe cannot compute color contrast: that rule is skipped here.
// Contrast of both themes is guarded at the token level (tokens.test.ts) and must be checked in a real browser.
beforeEach(() => {
  // axe probes <canvas>; jsdom has none and would log "not implemented" noise.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

const axe = configureAxe({ rules: { "color-contrast": { enabled: false } } });

type Scenario = {
  name: string;
  route: string;
  respond: () => Response | Promise<Response>;
  ready: () => Promise<unknown>;
};

const scenarios: Scenario[] = [
  {
    name: "loading",
    route: "/",
    respond: () => new Promise<Response>(() => {}),
    ready: async () => screen.getByRole("status"),
  },
  {
    name: "loaded",
    route: "/",
    respond: () => jsonResponse(sampleJobs()),
    ready: () => screen.findByRole("list", { name: "Jobs" }),
  },
  {
    name: "filtered (status + search + sort)",
    route: "/?status=COMPLETED&q=north&sort=date-desc",
    respond: () => jsonResponse(sampleJobs()),
    ready: () => screen.findByRole("list", { name: "Jobs" }),
  },
  {
    name: "no matches",
    route: "/?q=zzz",
    respond: () => jsonResponse(sampleJobs()),
    ready: () => screen.findByText("No jobs match your filters"),
  },
  {
    name: "empty",
    route: "/",
    respond: () => jsonResponse([]),
    ready: () => screen.findByText("No jobs yet"),
  },
  {
    name: "error",
    route: "/",
    respond: () => jsonResponse({}, 500),
    ready: () => screen.findByRole("alert"),
  },
];

describe.each([
  ["normal", undefined],
  ["contrast", "contrast"],
] as const)("JobListPage accessibility (axe) in the %s theme", (_label, theme) => {
  describe.each([
    ["mobile", 500],
    ["desktop", 1280],
  ])("%s viewport", (_viewport, width) => {
    it.each(scenarios)("has no violations: $name", async ({ route, respond, ready }) => {
      if (theme) window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      mockViewportWidth(width);
      stubFetch(respond);
      const { container } = renderApp(routes, route);
      await ready();
      if (theme) await waitFor(() => expect(document.documentElement.dataset.theme).toBe("contrast"));
      expect(await axe(container)).toHaveNoViolations();
    });
  });
});

describe("JobListPage accessibility: keyboard and names", () => {
  async function renderLoaded(route = "/") {
    stubFetch(() => jsonResponse(sampleJobs()));
    const view = renderApp(routes, route);
    await screen.findByRole("list", { name: "Jobs" });
    return view;
  }

  it("tab order (mobile): skip link, contrast toggle, search, status, sort, each card in order, '+ New job'", async () => {
    mockViewportWidth(500);
    const user = userEvent.setup();
    await renderLoaded();
    const stops: HTMLElement[] = [];
    for (let i = 0; i < 10; i++) {
      await user.tab();
      stops.push(document.activeElement as HTMLElement);
    }
    const [skip, toggle, search, status, sort, ...rest] = stops;
    expect(skip).toHaveAccessibleName("Skip to content");
    expect(toggle?.closest("header")).not.toBeNull();
    expect(search).toBe(screen.getByRole("searchbox", { name: "Search jobs" }));
    expect(status).toBe(screen.getByRole("combobox", { name: "Status" }));
    expect(sort).toBe(screen.getByRole("combobox", { name: "Sort" }));
    expect(rest.slice(0, 4).map((el) => el.getAttribute("aria-label")?.split(",")[0])).toEqual([
      "East Pasture",
      "North Ridge",
      "Várzea Grande",
      "North 40",
    ]);
    expect(rest[4]).toHaveAccessibleName("+ New job");
  });

  it("on desktop '+ New job' comes right after Sort, before the cards", async () => {
    mockViewportWidth(1280);
    const user = userEvent.setup();
    await renderLoaded();
    await user.click(screen.getByRole("combobox", { name: "Sort" }));
    await user.tab();
    expect(document.activeElement).toHaveTextContent("+ New job");
    await user.tab();
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^East Pasture,/);
  });

  it("every control has an accessible name", async () => {
    await renderLoaded("/?q=north");
    const controls = [
      ...screen.getAllByRole("link"),
      ...screen.getAllByRole("button"),
      ...screen.getAllByRole("combobox"),
      ...screen.getAllByRole("searchbox"),
    ];
    expect(controls.length).toBeGreaterThanOrEqual(7);
    for (const control of controls) expect(control, control.outerHTML).toHaveAccessibleName();
  });

  it("the filters are in a labelled search landmark with a labelled list", async () => {
    await renderLoaded();
    expect(screen.getByRole("search", { name: "Filter jobs" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toContainElement(screen.getByRole("list", { name: "Jobs" }));
    expect(screen.getByRole("heading", { level: 1, name: "Jobs" })).toBeInTheDocument();
  });

  it("the result count is a polite, atomic live region", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    const count = screen.getByText("4 jobs");
    expect(count).toHaveAttribute("aria-live", "polite");
    expect(count).toHaveAttribute("aria-atomic", "true");
    // The same element is updated in place (so screen readers announce the change), not replaced.
    await user.type(screen.getByRole("searchbox", { name: "Search jobs" }), "east");
    expect(screen.getByText("1 job")).toBe(count);
  });

  it("the loading status is polite (role=status) and the skeletons are hidden from AT", async () => {
    stubFetch(() => new Promise<Response>(() => {}));
    const { container } = renderApp(routes);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Loading jobs…");
    expect(within(container).queryAllByRole("link", { name: /scheduled/ })).toHaveLength(0);
  });

  it("the error state is announced as an alert", async () => {
    stubFetch(() => jsonResponse({}, 500));
    renderApp(routes);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t load jobs");
  });

  it("the search and the selects can be driven by keyboard only", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    await user.click(screen.getByRole("searchbox", { name: "Search jobs" }));
    await user.keyboard("north");
    expect(screen.getByText("2 jobs")).toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveFocus();
    await user.selectOptions(screen.getByRole("combobox", { name: "Status" }), "COMPLETED");
    expect(screen.getByText("1 job")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveFocus();
  });
});
