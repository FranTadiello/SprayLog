import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { stubApi } from "@/test/api";
import { cancelLink, saveButton, setText, waitForFormReady } from "@/test/jobFormUi";
import { renderAppWithHistory } from "@/test/render";

const back = () => screen.getByRole("button", { name: "Back" });

describe("header Back follows the screen hierarchy, not history", () => {
  it("list (filtered) -> job -> Edit -> Cancel -> Back -> Back ends at the same filtered list", async () => {
    stubApi();
    const user = userEvent.setup();
    const { router } = renderAppWithHistory(routes, ["/?status=PLANNED"]);

    await user.click(await screen.findByRole("link", { name: /Várzea Grande/ }));
    await user.click(await screen.findByRole("link", { name: "Edit" }));
    await waitForFormReady();
    await user.click(cancelLink());

    expect(await screen.findByRole("heading", { level: 1, name: "Várzea Grande" })).toBeInTheDocument();
    // Cancel replaced the form: the entry before the job is the list, not the edit screen.
    expect(router.state.location.pathname).toMatch(/^\/jobs\/\d+$/);
    await user.click(back());

    expect(await screen.findByRole("list", { name: "Jobs" })).toBeInTheDocument();
    expect(router.state.location.pathname + router.state.location.search).toBe("/?status=PLANNED");
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveValue("PLANNED");
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
  });

  it("Back from Edit goes to the job, and saving replaces the form so history keeps no copy of it", async () => {
    stubApi();
    const user = userEvent.setup();
    const { router } = renderAppWithHistory(routes, ["/?q=north"]);

    await user.click(await screen.findByRole("link", { name: /North 40/ }));
    await user.click(await screen.findByRole("link", { name: "Edit" }));
    await waitForFormReady();
    await user.click(back());
    expect(await screen.findByRole("heading", { level: 1, name: "North 40" })).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Edit" }));
    await waitForFormReady();
    await setText(user, "pilotName", "Alex Kim");
    await user.click(saveButton());
    expect(await screen.findByText("Job updated")).toBeInTheDocument();
    // Wait for the job screen itself: the toast can show a moment before the route has changed.
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/jobs\/\d+$/));
    expect(await screen.findByRole("heading", { level: 1, name: "North 40" })).toBeInTheDocument();

    await user.click(back());
    await waitFor(() => expect(router.state.location.pathname + router.state.location.search).toBe("/?q=north"));
  });

  it("New job: Back and Cancel return to the filtered list", async () => {
    stubApi();
    const user = userEvent.setup();
    const { router } = renderAppWithHistory(routes, ["/?status=COMPLETED"]);

    await user.click(await screen.findByRole("link", { name: "+ New job" }));
    await waitForFormReady();
    await user.click(back());
    await screen.findByRole("list", { name: "Jobs" });
    expect(router.state.location.search).toBe("?status=COMPLETED");

    await user.click(screen.getByRole("link", { name: "+ New job" }));
    await waitForFormReady();
    await user.click(cancelLink());
    await screen.findByRole("list", { name: "Jobs" });
    expect(router.state.location.search).toBe("?status=COMPLETED");
  });

  it("opened directly (no list in history), the job's Back goes to '/'", async () => {
    stubApi();
    const user = userEvent.setup();
    const { router } = renderAppWithHistory(routes, ["/jobs/1"]);
    await screen.findByRole("heading", { level: 1 });
    await user.click(back());
    expect(await screen.findByRole("list", { name: "Jobs" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
  });
});
