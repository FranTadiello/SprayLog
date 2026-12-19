import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { jsonResponse, stubFetch } from "@/test/http";
import { renderApp } from "@/test/render";

describe("JobListPage", () => {
  it("shows a loading status while jobs are being fetched", () => {
    stubFetch(() => new Promise<Response>(() => {}));
    renderApp(routes);
    expect(screen.getByRole("status")).toHaveTextContent("Loading jobs…");
  });

  it("requests all jobs once, without a status filter", async () => {
    const fetchMock = stubFetch(() => jsonResponse([]));
    renderApp(routes);
    expect(await screen.findByText("No jobs yet")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/jobs");
  });

  it("does not call the API on pages other than the list", () => {
    const fetchMock = stubFetch(() => jsonResponse({}));
    renderApp(routes, "/jobs/new");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
