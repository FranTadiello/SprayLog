import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { deferred, errorResponse, stubApi } from "@/test/api";
import { mockViewportWidth } from "@/test/matchMedia";
import { renderAppWithHistory } from "@/test/render";

// Fixture ids: 13 North 40 (IN_PROGRESS), 10 Várzea Grande (PLANNED), 11 East Pasture (COMPLETED).
const NORTH_40 = 13;

beforeEach(() => mockViewportWidth(360));

async function openJob(id: number, name: string) {
  const api = stubApi();
  const view = renderAppWithHistory(routes, ["/", `/jobs/${id}`]);
  await screen.findByRole("heading", { level: 1, name });
  return { api, user: userEvent.setup(), ...view };
}

// The trash icon button; while the modal is open its confirm button shares the name, so use it before opening.
const deleteButton = () => screen.getByRole("button", { name: "Delete job" });
const dialog = (name: string) => screen.findByRole("dialog", { name });

describe("deleting a job", () => {
  it.each([
    [10, "Várzea Grande"],
    [13, "North 40"],
    [11, "East Pasture"],
  ])("job %i (%s): Delete is offered whatever the status", async (id, name) => {
    await openJob(id, name);
    expect(screen.getAllByRole("button", { name: "Delete job" })).toHaveLength(1);
  });

  it("opens the danger modal with the job summary, then deletes, returns to the list and says so", async () => {
    const { api, user, router } = await openJob(NORTH_40, "North 40");
    await user.click(deleteButton());

    const modal = await dialog("Delete North 40?");
    expect(modal).toHaveTextContent("This job will be removed permanently. This cannot be undone.");
    expect(modal).toHaveTextContent("North 40");
    expect(modal).toHaveTextContent("Fungicide · Dec 16, 2026");
    expect(within(modal).getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(api.deletes()).toHaveLength(0);

    await user.click(within(modal).getByRole("button", { name: "Delete job" }));

    const list = await screen.findByRole("list", { name: "Jobs" });
    expect(api.deletes()).toEqual([NORTH_40]);
    expect(router.state.location.pathname).toBe("/");
    expect(screen.getByText("Job deleted")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // The list was refetched without the deleted job, and Back did not keep a copy of the detail.
    expect(within(list).queryByRole("link", { name: /North 40/ })).not.toBeInTheDocument();
    expect(within(list).getAllByRole("link")).toHaveLength(3);
    await router.navigate(-1);
    expect(router.state.location.pathname).toBe("/");
  });

  it("Cancel and Escape close the modal without a request and give focus back to Delete", async () => {
    const { api, user } = await openJob(NORTH_40, "North 40");
    const trigger = deleteButton();

    await user.click(trigger);
    await user.click(within(await dialog("Delete North 40?")).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    await dialog("Delete North 40?");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(api.deletes()).toHaveLength(0);
  });

  it("while the request runs both buttons are disabled, and a double click sends one request", async () => {
    const { api, user } = await openJob(NORTH_40, "North 40");
    const pending = deferred<Response>();
    api.handlers.deleteJob = () => pending.promise;
    await user.click(deleteButton());
    const modal = await dialog("Delete North 40?");
    await user.dblClick(within(modal).getByRole("button", { name: "Delete job" }));

    expect(await within(modal).findByRole("button", { name: "Deleting…" })).toBeDisabled();
    expect(within(modal).getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(api.deletes()).toHaveLength(1);
    pending.resolve(new Response(null, { status: 204 }));
    await screen.findByText("Job deleted");
  });

  it("404 (already deleted elsewhere): closes, goes to the list and says it was already deleted", async () => {
    const { api, user, router } = await openJob(NORTH_40, "North 40");
    api.handlers.deleteJob = () => errorResponse(404, { code: "NOT_FOUND", message: "Job 13 not found." });
    await user.click(deleteButton());
    await user.click(within(await dialog("Delete North 40?")).getByRole("button", { name: "Delete job" }));

    await screen.findByRole("list", { name: "Jobs" });
    expect(router.state.location.pathname).toBe("/");
    expect(screen.getByText("Job already deleted")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each([
    ["a 500", () => errorResponse(500, { code: "INTERNAL_ERROR", message: "Something broke." })],
    ["a network failure", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("%s: the message shows in the modal, which stays open and can retry", async (_label, failure) => {
    const { api, user, router } = await openJob(NORTH_40, "North 40");
    api.handlers.deleteJob = failure;
    await user.click(deleteButton());
    const modal = await dialog("Delete North 40?");
    await user.click(within(modal).getByRole("button", { name: "Delete job" }));

    expect(await within(modal).findByRole("alert")).toHaveTextContent(
      "Couldn’t delete the job. Check your connection and try again.",
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/jobs/${NORTH_40}`);
    expect(within(modal).getByRole("button", { name: "Delete job" })).toBeEnabled();
    expect(within(modal).getByRole("button", { name: "Cancel" })).toBeEnabled();

    api.handlers.deleteJob = () => new Response(null, { status: 204 });
    await user.click(within(modal).getByRole("button", { name: "Delete job" }));
    await screen.findByText("Job deleted");
    expect(api.deletes()).toHaveLength(2);
  });
});

describe("where Delete is", () => {
  it.each([360, 1280])("at %ipx it is a trash icon button in the title row, once", async (width) => {
    mockViewportWidth(width);
    await openJob(NORTH_40, "North 40");
    const titleRow = screen.getByRole("heading", { level: 1 }).parentElement as HTMLElement;
    expect(within(titleRow).getByRole("button", { name: "Delete job" })).toHaveTextContent("");
    expect(screen.getAllByRole("button", { name: "Delete job" })).toHaveLength(1);
  });

  it("a COMPLETED job has no bar and no Edit: only the trash in the title row", async () => {
    await openJob(11, "East Pasture");
    expect(screen.getAllByRole("button", { name: "Delete job" })).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Start job|Mark as Completed/ })).not.toBeInTheDocument();
    const titleRow = screen.getByRole("heading", { level: 1 }).parentElement as HTMLElement;
    expect(titleRow.contains(screen.getByRole("button", { name: "Delete job" }))).toBe(true);
  });
});
