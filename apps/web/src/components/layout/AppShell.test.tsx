import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { routes } from "@/routes";
import { jsonResponse, stubFetch } from "@/test/http";
import { renderApp, renderAppWithHistory, renderWithProviders } from "@/test/render";
import { AppHeader } from "./AppHeader";

describe("AppShell", () => {
  beforeEach(() => {
    stubFetch(() => jsonResponse({ status: "ok", database: "up" }));
  });

  it("exposes banner and main landmarks (one each) with main#main", () => {
    renderApp(routes);
    expect(screen.getAllByRole("banner")).toHaveLength(1);
    const main = screen.getByRole("main");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(main).toHaveAttribute("id", "main");
    expect(within(screen.getByRole("banner")).getByText("Spraylog")).toBeInTheDocument();
  });

  it("puts the skip link first in tab order, targeting #main", async () => {
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    const skip = screen.getByRole("link", { name: "Skip to content" });
    expect(skip).toHaveAttribute("href", "#main");
    await user.tab();
    expect(skip).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Back" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("switch", { name: "High contrast" })).toHaveFocus();
  });

  it("the skip link target exists and is programmatically focusable", () => {
    renderApp(routes);
    const target = document.querySelector("#main") as HTMLElement;
    expect(target).toBe(screen.getByRole("main"));
    target.focus();
    expect(target).toHaveFocus();
  });

  it("hides the Back button on / and shows it on every other route", () => {
    for (const [path, shown] of [
      ["/", false],
      ["/jobs/new", true],
      ["/jobs/12", true],
      ["/jobs/12/edit", true],
      ["/anything-else", true],
    ] as const) {
      const { unmount } = renderApp(routes, path);
      expect(screen.queryByRole("button", { name: "Back" }) !== null, path).toBe(shown);
      unmount();
    }
  });

  it("Back navigates one step back in history", async () => {
    const user = userEvent.setup();
    const { router } = renderAppWithHistory(routes, ["/", "/jobs/new"]);
    expect(screen.getByRole("heading", { name: "New job" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(router.state.location.pathname).toBe("/");
    expect(await screen.findByRole("heading", { name: "Jobs" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
  });

  it("Back is activatable by keyboard", async () => {
    const user = userEvent.setup();
    const { router } = renderAppWithHistory(routes, ["/", "/jobs/3"]);
    screen.getByRole("button", { name: "Back" }).focus();
    await user.keyboard("{Enter}");
    expect(router.state.location.pathname).toBe("/");
  });

  it("renders the Back button as a named button whose icon is decorative", () => {
    renderApp(routes, "/jobs/new");
    const back = screen.getByRole("button", { name: "Back" });
    expect(back).toHaveAttribute("type", "button");
    expect(back.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("AppHeader", () => {
  it("calls onBack instead of navigating when provided", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    renderWithProviders(<AppHeader showBack onBack={onBack} />);
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("shows no Back button by default", () => {
    renderWithProviders(<AppHeader />);
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "High contrast" })).toBeInTheDocument();
  });

  it("marks the brand mark image as decorative", () => {
    const { container } = renderWithProviders(<AppHeader />);
    const img = container.querySelector("img")!;
    expect(img).toHaveAttribute("alt", "");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
