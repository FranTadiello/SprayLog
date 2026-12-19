import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { jsonResponse, stubFetch } from "@/test/http";
import { renderApp, renderAppWithHistory } from "@/test/render";

describe("routing and pages", () => {
  beforeEach(() => {
    stubFetch(() => jsonResponse([]));
    document.title = "";
  });

  it.each([
    ["/", "Jobs", "Jobs · SprayLog"],
    ["/jobs/new", "New job", "New job · SprayLog"],
    ["/jobs/42", "Job details", "Job details · SprayLog"],
    ["/jobs/42/edit", "Edit job", "Edit job · SprayLog"],
    ["/nope", "Page not found", "Page not found · SprayLog"],
    ["/jobs/42/unknown", "Page not found", "Page not found · SprayLog"],
  ])("%s renders heading %j and title %j", async (path, heading, title) => {
    renderApp(routes, path);
    expect(screen.getByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    await waitFor(() => expect(document.title).toBe(title));
  });

  it.each(["/jobs/new", "/jobs/42", "/jobs/42/edit"])("%s placeholder says coming soon", (path) => {
    renderApp(routes, path);
    expect(screen.getByText("Coming soon")).toBeInTheDocument();
  });

  it("/jobs/new is not captured by /jobs/:id", () => {
    renderApp(routes, "/jobs/new");
    expect(screen.queryByRole("heading", { name: "Job details" })).not.toBeInTheDocument();
  });

  it("not found offers a link back to / that goes to the list", async () => {
    const user = userEvent.setup();
    renderApp(routes, "/nope");
    await user.click(screen.getByRole("link", { name: "Back to jobs" }));
    expect(await screen.findByRole("heading", { name: "Jobs" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Jobs · SprayLog"));
  });

  it("updates document.title when navigating between pages", async () => {
    const { router } = renderAppWithHistory(routes, ["/"]);
    await waitFor(() => expect(document.title).toBe("Jobs · SprayLog"));
    await router.navigate("/jobs/new");
    expect(await screen.findByRole("heading", { name: "New job" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("New job · SprayLog"));
  });

  it("matches the id param for numeric and non-numeric ids (no validation yet)", () => {
    renderApp(routes, "/jobs/abc");
    expect(screen.getByRole("heading", { name: "Job details" })).toBeInTheDocument();
  });
});
