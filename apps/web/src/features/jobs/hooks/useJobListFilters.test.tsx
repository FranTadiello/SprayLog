import { act, render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { useJobListFilters, type JobListFilterState } from "./useJobListFilters";

/** Renders the hook inside a memory router; `result.current` is always the latest hook value. */
function setup(entries: string[] = ["/"], index = entries.length - 1) {
  const result = { current: undefined as unknown as JobListFilterState };
  function Probe() {
    result.current = useJobListFilters();
    return null;
  }
  const router = createMemoryRouter([{ path: "*", element: <Probe /> }], {
    initialEntries: entries,
    initialIndex: index,
  });
  render(<RouterProvider router={router} />);
  const search = () => router.state.location.search;
  const path = () => router.state.location.pathname + router.state.location.search;
  return { result, router, search, path };
}

describe("useJobListFilters: reading the URL", () => {
  it("has defaults without params", () => {
    const { result } = setup();
    expect(result.current).toMatchObject({ status: undefined, q: "", sort: "date-asc", hasActiveFilters: false });
  });

  it.each(["PLANNED", "IN_PROGRESS", "COMPLETED"] as const)("parses status=%s", (status) => {
    const { result } = setup([`/?status=${status}`]);
    expect(result.current.status).toBe(status);
    expect(result.current.hasActiveFilters).toBe(true);
  });

  it.each(["planned", "ALL", "DELETED", "", "PLANNED,COMPLETED"])("ignores invalid status %j", (status) => {
    const { result } = setup([`/?status=${encodeURIComponent(status)}`]);
    expect(result.current.status).toBeUndefined();
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("parses q, decoding it", () => {
    const { result } = setup(["/?q=v%C3%A1rzea%20grande"]);
    expect(result.current.q).toBe("várzea grande");
  });

  it("parses sort=date-desc and date-asc", () => {
    expect(setup(["/?sort=date-desc"]).result.current.sort).toBe("date-desc");
    expect(setup(["/?sort=date-asc"]).result.current.sort).toBe("date-asc");
  });

  it.each(["name", "DATE-DESC", "", "desc"])("falls back to the default sort for invalid %j", (sort) => {
    expect(setup([`/?sort=${sort}`]).result.current.sort).toBe("date-asc");
  });

  it("reads all params together", () => {
    const { result } = setup(["/?status=COMPLETED&q=north&sort=date-desc"]);
    expect(result.current).toMatchObject({ status: "COMPLETED", q: "north", sort: "date-desc" });
  });
});

describe("useJobListFilters: hasActiveFilters", () => {
  it("is true for a status or a text, not for sort", () => {
    expect(setup(["/?status=PLANNED"]).result.current.hasActiveFilters).toBe(true);
    expect(setup(["/?q=north"]).result.current.hasActiveFilters).toBe(true);
    expect(setup(["/?sort=date-desc"]).result.current.hasActiveFilters).toBe(false);
  });

  it("ignores a whitespace-only q", () => {
    expect(setup(["/?q=%20%20"]).result.current.hasActiveFilters).toBe(false);
  });
});

describe("useJobListFilters: setters write the URL", () => {
  it("setStatus sets the param and removes it for All (undefined)", () => {
    const { result, search } = setup();
    act(() => result.current.setStatus("IN_PROGRESS"));
    expect(search()).toBe("?status=IN_PROGRESS");
    expect(result.current.status).toBe("IN_PROGRESS");
    act(() => result.current.setStatus(undefined));
    expect(search()).toBe("");
    expect(result.current.status).toBeUndefined();
  });

  it("setQ sets the param and removes it when empty", () => {
    const { result, search } = setup();
    act(() => result.current.setQ("north 40"));
    expect(new URLSearchParams(search()).get("q")).toBe("north 40");
    expect(result.current.q).toBe("north 40");
    act(() => result.current.setQ(""));
    expect(search()).toBe("");
  });

  it("setSort omits the default and writes date-desc", () => {
    const { result, search } = setup();
    act(() => result.current.setSort("date-desc"));
    expect(search()).toBe("?sort=date-desc");
    act(() => result.current.setSort("date-asc"));
    expect(search()).toBe("");
    expect(result.current.sort).toBe("date-asc");
  });

  it("keeps unrelated params and the path", () => {
    const { result, search, path } = setup(["/?foo=bar&status=PLANNED"]);
    act(() => result.current.setQ("x"));
    act(() => result.current.setSort("date-desc"));
    act(() => result.current.setStatus("COMPLETED"));
    const params = new URLSearchParams(search());
    expect(params.get("foo")).toBe("bar");
    expect(params.get("status")).toBe("COMPLETED");
    expect(path().startsWith("/?")).toBe(true);
    act(() => result.current.clearFilters());
    expect(new URLSearchParams(search()).get("foo")).toBe("bar");
  });

  it("encodes special characters in q and round-trips them", () => {
    const { result } = setup();
    act(() => result.current.setQ("a&b=c #1%"));
    expect(result.current.q).toBe("a&b=c #1%");
  });
});

describe("useJobListFilters: clearFilters", () => {
  it("removes status, q and sort (back to the default order)", () => {
    const { result, search } = setup(["/?status=COMPLETED&q=north&sort=date-desc"]);
    act(() => result.current.clearFilters());
    expect(search()).toBe("");
    expect(result.current).toMatchObject({ status: undefined, q: "", sort: "date-asc", hasActiveFilters: false });
  });

  it("is harmless when nothing is active", () => {
    const { result, search } = setup();
    act(() => result.current.clearFilters());
    expect(search()).toBe("");
  });
});

describe("useJobListFilters: history", () => {
  it("q and sort replace the current entry (Back skips them)", () => {
    const { result, router, path } = setup(["/other", "/"]);
    act(() => result.current.setQ("n"));
    act(() => result.current.setQ("no"));
    act(() => result.current.setSort("date-desc"));
    expect(router.state.historyAction).toBe("REPLACE");
    act(() => void router.navigate(-1));
    expect(path()).toBe("/other");
  });

  it("status pushes a new entry (Back restores the previous filters)", () => {
    const { result, router, path, search } = setup(["/"]);
    act(() => result.current.setStatus("PLANNED"));
    expect(router.state.historyAction).toBe("PUSH");
    act(() => result.current.setStatus("COMPLETED"));
    act(() => void router.navigate(-1));
    expect(search()).toBe("?status=PLANNED");
    act(() => void router.navigate(-1));
    expect(path()).toBe("/");
  });

  it("clearFilters replaces the current entry", () => {
    const { result, router } = setup(["/?status=PLANNED"]);
    act(() => result.current.clearFilters());
    expect(router.state.historyAction).toBe("REPLACE");
  });
});
