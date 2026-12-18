import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { jsonResponse, stubFetch } from "@/test/http";
import { renderApp } from "@/test/render";

describe("JobListPage API status", () => {
  it("shows a loading state while the health call is pending", () => {
    stubFetch(() => new Promise<Response>(() => {}));
    renderApp(routes);
    expect(screen.getByRole("status")).toHaveTextContent("API: checking…");
  });

  it("shows 'API: online' when the health call resolves, calling GET /api/health", async () => {
    const fetchMock = stubFetch(() => jsonResponse({ status: "ok", database: "up" }));
    renderApp(routes);
    expect(await screen.findByText("API: online")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("API: online");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/health");
  });

  it("shows 'API: offline' when fetch rejects (no retry in the UI)", async () => {
    stubFetch(() => {
      throw new TypeError("Failed to fetch");
    });
    renderApp(routes);
    expect(await screen.findByText("API: offline")).toBeInTheDocument();
  });

  it("shows 'API: offline' on a 503 error response", async () => {
    stubFetch(() => jsonResponse({ error: { code: "UNAVAILABLE", message: "down" } }, 503));
    renderApp(routes);
    expect(await screen.findByText("API: offline")).toBeInTheDocument();
  });

  it("shows 'API: offline' on a non-JSON 502", async () => {
    stubFetch(() => new Response("<html>Bad Gateway</html>", { status: 502 }));
    renderApp(routes);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("API: offline"));
  });

  it("does not call the API on pages other than the list", async () => {
    const fetchMock = stubFetch(() => jsonResponse({}));
    renderApp(routes, "/jobs/new");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
