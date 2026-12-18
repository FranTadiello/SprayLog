import { screen } from "@testing-library/react";
import { vi } from "vitest";
import { routes } from "./routes";
import { renderApp } from "@/test/render";

describe("App", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: "ok", database: "up" }))));
  });

  it("renders the header, skip link and main landmark", async () => {
    renderApp(routes);
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
    expect(screen.getByRole("banner")).toHaveTextContent("Spraylog");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
    expect(screen.getByRole("switch", { name: "High contrast" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    expect(await screen.findByText("API: online")).toBeInTheDocument();
  });

  it("shows the Back button and a not-found page with a link home", () => {
    renderApp(routes, "/nope");
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to jobs" })).toHaveAttribute("href", "/");
  });
});
