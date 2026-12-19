import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { routes } from "@/routes";
import { jsonResponse, stubFetch } from "@/test/http";
import { sampleJobs } from "@/test/jobFixtures";
import { mockViewportWidth } from "@/test/matchMedia";
import { renderApp, renderAppWithHistory } from "@/test/render";

/** Field names as rendered, in on-screen order. */
function listedFields(): string[] {
  const list = screen.getByRole("list", { name: "Jobs" });
  return within(list)
    .getAllByRole("link")
    .map((link) => link.getAttribute("aria-label")!.split(",")[0]!);
}

const countText = () => screen.getByText(/^\d+ jobs?$/).textContent;
const statusSelect = () => screen.getByRole("combobox", { name: "Status" });
const sortSelect = () => screen.getByRole("combobox", { name: "Sort" });
const searchBox = () => screen.getByRole("searchbox", { name: "Search jobs" });

async function renderLoaded(route = "/") {
  const fetchMock = stubFetch(() => jsonResponse(sampleJobs()));
  const view = renderAppWithHistory(routes, [route]);
  await screen.findByRole("list", { name: "Jobs" });
  return { ...view, fetchMock };
}

describe("JobListPage: loading and data", () => {
  it("shows skeletons and a status first, then the cards", async () => {
    stubFetch(() => jsonResponse(sampleJobs()));
    const { container } = renderApp(routes);
    expect(screen.getByRole("status")).toHaveTextContent("Loading jobs…");
    expect(container.querySelectorAll('[aria-hidden="true"]:not(svg)').length).toBeGreaterThanOrEqual(4);
    expect(screen.queryByRole("list", { name: "Jobs" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    expect(await screen.findByRole("list", { name: "Jobs" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("lists jobs by date ascending (soonest first), ties by id", async () => {
    await renderLoaded();
    expect(listedFields()).toEqual(["East Pasture", "North Ridge", "Várzea Grande", "North 40"]);
    expect(countText()).toBe("4 jobs");
  });

  it("each card shows field, status text, product and formatted date; wind badge only for high wind", async () => {
    await renderLoaded();
    const north40 = screen.getByRole("link", { name: /^North 40,/ });
    expect(north40).toHaveTextContent("North 40");
    expect(north40).toHaveTextContent("In Progress");
    expect(north40).toHaveTextContent("Fungicide");
    expect(north40).toHaveTextContent("Dec 16, 2026");
    expect(within(north40).getByText("High wind, drift risk")).toBeInTheDocument();

    const east = screen.getByRole("link", { name: /^East Pasture,/ });
    expect(east).toHaveTextContent("Completed");
    expect(east).toHaveTextContent("Dec 10, 2026");
    expect(within(east).queryByText("High wind, drift risk")).not.toBeInTheDocument();
    expect(screen.getAllByText("High wind, drift risk")).toHaveLength(1);
  });

  it("requests GET /api/jobs exactly once with no status query", async () => {
    const { fetchMock } = await renderLoaded();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/jobs");
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe("GET");
  });

  it("filtering, sorting and searching never refetch", async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderLoaded();
    await user.selectOptions(statusSelect(), "COMPLETED");
    await user.type(searchBox(), "north");
    await user.selectOptions(sortSelect(), "date-desc");
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("JobListPage: status filter and counts", () => {
  it("shows the count per status in the select options", async () => {
    await renderLoaded();
    expect(
      within(statusSelect())
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["All (4)", "Planned (1)", "In Progress (1)", "Completed (2)"]);
  });

  it("choosing a status filters the list, updates the URL and the result count", async () => {
    const user = userEvent.setup();
    const { router } = await renderLoaded();
    await user.selectOptions(statusSelect(), "COMPLETED");
    expect(listedFields()).toEqual(["East Pasture", "North Ridge"]);
    expect(countText()).toBe("2 jobs");
    await waitFor(() => expect(router.state.location.search).toBe("?status=COMPLETED"));

    await user.selectOptions(statusSelect(), "PLANNED");
    expect(listedFields()).toEqual(["Várzea Grande"]);
    expect(countText()).toBe("1 job");
    await waitFor(() => expect(router.state.location.search).toBe("?status=PLANNED"));

    await user.selectOptions(statusSelect(), "ALL");
    expect(countText()).toBe("4 jobs");
    await waitFor(() => expect(router.state.location.search).toBe(""));
  });

  it("the option counts do not change when a status or a search is applied", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    const labels = () =>
      within(statusSelect())
        .getAllByRole("option")
        .map((o) => o.textContent);
    const before = labels();
    await user.selectOptions(statusSelect(), "IN_PROGRESS");
    expect(labels()).toEqual(before);
    await user.type(searchBox(), "zzz");
    expect(labels()).toEqual(before);
    expect(countText()).toBe("0 jobs");
  });

  it("Back after a status change restores the previous filter", async () => {
    const user = userEvent.setup();
    const { router } = await renderLoaded();
    await user.selectOptions(statusSelect(), "COMPLETED");
    await router.navigate(-1);
    await waitFor(() => expect(countText()).toBe("4 jobs"));
    await waitFor(() => expect(statusSelect()).toHaveValue("ALL"));
  });
});

describe("JobListPage: search", () => {
  it("filters live as the user types and updates the count", async () => {
    const user = userEvent.setup();
    const { router } = await renderLoaded();
    await user.type(searchBox(), "nor");
    expect(listedFields().sort()).toEqual(["North 40", "North Ridge"]);
    expect(countText()).toBe("2 jobs");
    await user.type(searchBox(), "th 4");
    expect(listedFields()).toEqual(["North 40"]);
    expect(countText()).toBe("1 job");
    await waitFor(() => expect(new URLSearchParams(router.state.location.search).get("q")).toBe("nor" + "th 4"));
  });

  it("is accent- and case-insensitive and matches product names", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    await user.type(searchBox(), "VARZEA");
    expect(listedFields()).toEqual(["Várzea Grande"]);
    await user.clear(searchBox());
    await user.type(searchBox(), "fungicide");
    expect(listedFields()).toEqual(["North 40"]);
  });

  it("does not crash on regex characters", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    await user.type(searchBox(), "(*[[");
    expect(countText()).toBe("0 jobs");
    expect(screen.getByText("No jobs match your filters")).toBeInTheDocument();
  });

  it("clearing the text restores the list and removes q from the URL", async () => {
    const user = userEvent.setup();
    const { router } = await renderLoaded();
    await user.type(searchBox(), "east");
    await user.clear(searchBox());
    expect(countText()).toBe("4 jobs");
    await waitFor(() => expect(router.state.location.search).toBe(""));
  });

  it("typing does not add history entries", async () => {
    const user = userEvent.setup();
    const { router } = await renderLoaded();
    await user.type(searchBox(), "north");
    await waitFor(() => expect(router.state.historyAction).toBe("REPLACE"));
  });
});

describe("JobListPage: sort", () => {
  it("Date ↓ reverses the order and is kept in the URL", async () => {
    const user = userEvent.setup();
    const { router } = await renderLoaded();
    expect(sortSelect()).toHaveValue("date-asc");
    await user.selectOptions(sortSelect(), "date-desc");
    expect(listedFields()).toEqual(["North 40", "Várzea Grande", "North Ridge", "East Pasture"]);
    await waitFor(() => expect(router.state.location.search).toBe("?sort=date-desc"));
    await user.selectOptions(sortSelect(), "date-asc");
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(listedFields()[0]).toBe("East Pasture");
  });

  it("offers exactly Date ↑ and Date ↓", async () => {
    await renderLoaded();
    expect(
      within(sortSelect())
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Date ↑", "Date ↓"]);
  });
});

describe("JobListPage: clear filters", () => {
  it("is absent without an active filter, and a sort change alone does not show it", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
    await user.selectOptions(sortSelect(), "date-desc");
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });

  it("appears with a status or with text", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    await user.selectOptions(statusSelect(), "PLANNED");
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeInTheDocument();
    await user.selectOptions(statusSelect(), "ALL");
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
    await user.type(searchBox(), "a");
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeInTheDocument();
  });

  it("clears status, text and sort and moves focus to the search field", async () => {
    const user = userEvent.setup();
    const { router } = await renderLoaded("/?status=COMPLETED&q=north&sort=date-desc");
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(statusSelect()).toHaveValue("ALL");
    expect(searchBox()).toHaveValue("");
    expect(sortSelect()).toHaveValue("date-asc");
    expect(countText()).toBe("4 jobs");
    expect(searchBox()).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });

  it("no-matches state has its own Clear filters that recovers the list", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    await user.type(searchBox(), "nothing-like-this");
    expect(screen.getByRole("heading", { name: "No jobs match your filters" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Jobs" })).not.toBeInTheDocument();
    expect(countText()).toBe("0 jobs");
    // One in the result row, one inside the empty state.
    const buttons = screen.getAllByRole("button", { name: "Clear filters" });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[1]!);
    expect(screen.getByRole("list", { name: "Jobs" })).toBeInTheDocument();
    expect(countText()).toBe("4 jobs");
    expect(searchBox()).toHaveFocus();
  });
});

describe("JobListPage: deep links", () => {
  it("restores the controls and the list from the URL", async () => {
    await renderLoaded("/?status=COMPLETED&q=north&sort=date-desc");
    expect(statusSelect()).toHaveValue("COMPLETED");
    expect(searchBox()).toHaveValue("north");
    expect(sortSelect()).toHaveValue("date-desc");
    expect(listedFields()).toEqual(["North Ridge"]);
    expect(countText()).toBe("1 job");
  });

  it("ignores an invalid status and sort", async () => {
    await renderLoaded("/?status=BOGUS&sort=name");
    expect(statusSelect()).toHaveValue("ALL");
    expect(sortSelect()).toHaveValue("date-asc");
    expect(countText()).toBe("4 jobs");
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });
});

describe("JobListPage: navigation", () => {
  it("every card links to /jobs/:id and clicking navigates there", async () => {
    const user = userEvent.setup();
    const { router } = await renderLoaded();
    const list = screen.getByRole("list", { name: "Jobs" });
    const hrefs = within(list)
      .getAllByRole("link")
      .map((l) => l.getAttribute("href"));
    expect(hrefs).toEqual(["/jobs/11", "/jobs/12", "/jobs/10", "/jobs/13"]);

    await user.click(screen.getByRole("link", { name: /^Várzea Grande,/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/jobs/10"));
  });

  it("'+ New job' links to /jobs/new", async () => {
    const user = userEvent.setup();
    const { router } = await renderLoaded();
    const link = screen.getByRole("link", { name: "+ New job" });
    expect(link).toHaveAttribute("href", "/jobs/new");
    await user.click(link);
    await waitFor(() => expect(router.state.location.pathname).toBe("/jobs/new"));
  });
});

describe("JobListPage: empty and error states", () => {
  it("shows 'No jobs yet' when the API returns []", async () => {
    stubFetch(() => jsonResponse([]));
    renderApp(routes);
    expect(await screen.findByRole("heading", { name: "No jobs yet" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByText(/^\d+ jobs?$/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+ New job" })).toHaveAttribute("href", "/jobs/new");
  });

  it("shows the error state for a 500 and recovers with Try again", async () => {
    const user = userEvent.setup();
    let fail = true;
    const fetchMock = stubFetch(() => (fail ? jsonResponse({}, 500) : jsonResponse(sampleJobs())));
    renderApp(routes);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t load jobs");
    expect(screen.queryByRole("list", { name: "Jobs" })).not.toBeInTheDocument();

    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("list", { name: "Jobs" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows the error state when the network fails and recovers with Try again", async () => {
    const user = userEvent.setup();
    let fail = true;
    const fetchMock = stubFetch(() => {
      if (fail) throw new TypeError("Failed to fetch");
      return jsonResponse(sampleJobs());
    });
    renderApp(routes);
    expect(await screen.findByRole("alert")).toHaveTextContent("Check your connection and try again.");
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("list", { name: "Jobs" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps the filters from the URL across a retry", async () => {
    const user = userEvent.setup();
    let fail = true;
    stubFetch(() => (fail ? jsonResponse({}, 500) : jsonResponse(sampleJobs())));
    renderApp(routes, "/?status=COMPLETED");
    await screen.findByRole("alert");
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("list", { name: "Jobs" });
    expect(statusSelect()).toHaveValue("COMPLETED");
    expect(countText()).toBe("2 jobs");
  });
});

describe("JobListPage: cancellation", () => {
  it("aborts the request on unmount without surfacing an error", async () => {
    let signal: AbortSignal | undefined;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    try {
      const { unmount } = renderApp(routes);
      expect(screen.getByRole("status")).toHaveTextContent("Loading jobs…");
      expect(signal).toBeDefined();
      unmount();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(signal?.aborted).toBe(true);
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });
});

describe("JobListPage: '+ New job' placement", () => {
  const newJobLinks = () => screen.getAllByRole("link", { name: "+ New job" });

  it("below 1024px renders one '+ New job', in the bottom bar and not in the toolbar", async () => {
    mockViewportWidth(500);
    await renderLoaded();
    expect(newJobLinks()).toHaveLength(1);
    expect(within(screen.getByRole("search", { name: "Filter jobs" })).queryByRole("link")).not.toBeInTheDocument();
  });

  it("at 1023px is still mobile; at 1024px it is desktop", async () => {
    mockViewportWidth(1023);
    const { unmount } = await renderLoaded();
    expect(within(screen.getByRole("search")).queryByRole("link", { name: "+ New job" })).not.toBeInTheDocument();
    unmount();
    mockViewportWidth(1024);
    await renderLoaded();
    expect(within(screen.getByRole("search")).getByRole("link", { name: "+ New job" })).toBeInTheDocument();
  });

  it("from 1024px renders one '+ New job', in the toolbar row and no bottom bar", async () => {
    mockViewportWidth(1280);
    await renderLoaded();
    expect(newJobLinks()).toHaveLength(1);
    expect(within(screen.getByRole("search", { name: "Filter jobs" })).getByRole("link", { name: "+ New job" })).toBe(
      newJobLinks()[0],
    );
  });

  it.each([
    ["mobile", 500],
    ["desktop", 1280],
  ])("%s: exactly one '+ New job' in the loading, error and empty states too", async (_name, width) => {
    mockViewportWidth(width);
    stubFetch(() => new Promise<Response>(() => {}));
    const loading = renderApp(routes);
    expect(newJobLinks()).toHaveLength(1);
    loading.unmount();

    stubFetch(() => jsonResponse({}, 500));
    const failed = renderApp(routes);
    await screen.findByRole("alert");
    expect(newJobLinks()).toHaveLength(1);
    failed.unmount();

    stubFetch(() => jsonResponse([]));
    renderApp(routes);
    await screen.findByText("No jobs yet");
    expect(newJobLinks()).toHaveLength(1);
  });
});
