import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { canAdvanceWithWind, nextStatus } from "@spraylog/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { deferred, errorResponse, stubApi } from "@/test/api";
import { jsonResponse } from "@/test/http";
import { makeJob } from "@/test/jobFixtures";
import { mockViewportWidth } from "@/test/matchMedia";
import { renderApp } from "@/test/render";

const ID = 31;
const job = (overrides = {}) => makeJob({ id: ID, fieldName: "North 40", status: "PLANNED", windMph: 6, ...overrides });

beforeEach(() => mockViewportWidth(360));

/** The advance handler moves the job forward like the API does (and saves the wind it was sent). */
async function openJob(initial: ReturnType<typeof job>) {
  const api = stubApi({
    getJob: () => jsonResponse(initial),
    advanceJob: (_id, body) => {
      const windMph = typeof body.windMph === "number" ? body.windMph : initial.windMph;
      const status = nextStatus(initial.status) ?? initial.status;
      return jsonResponse({ ...initial, status, windMph, canAdvance: canAdvanceWithWind(windMph) });
    },
  });
  renderApp(routes, `/jobs/${ID}`);
  await screen.findByRole("heading", { level: 1, name: "North 40" });
  return { api, user: userEvent.setup() };
}

const currentStep = () => document.querySelector('[aria-current="step"]');
const dialog = (name: string) => screen.findByRole("dialog", { name });

describe("advancing a job", () => {
  it("PLANNED with wind below 15: Start job opens a plain confirmation, then POSTs {} and shows the new status and a toast", async () => {
    const { api, user } = await openJob(job());
    expect(screen.queryByText("Wind speed missing")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start job" }));

    const modal = await dialog("Start job?");
    expect(modal).toHaveTextContent("The job status will change from Planned to In Progress.");
    expect(within(modal).queryByRole("textbox")).not.toBeInTheDocument();
    expect(within(modal).getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(api.advances()).toHaveLength(0);

    await user.click(within(modal).getByRole("button", { name: "Start job" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    const [post] = api.advances();
    expect(post?.url).toBe(`/api/jobs/${ID}/advance`);
    expect(post?.body).toEqual({});
    expect(screen.getByText("Job started")).toBeInTheDocument();
    expect(currentStep()).toHaveTextContent("In Progress");
    expect(screen.getByRole("button", { name: "Mark as Completed" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Mark as Completed" })).toHaveFocus();
  });

  it("PLANNED without wind: Start job asks for it first and sends { windMph }", async () => {
    const { api, user } = await openJob(job({ windMph: null }));
    expect(screen.getByText("Wind speed missing")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start job" }));

    const modal = await dialog("Start job?");
    const field = within(modal).getByRole("textbox", { name: /Wind speed \(mph\)/ });
    expect(field).toHaveFocus();
    expect(modal).toHaveTextContent("Add the wind speed to start this job.");

    await user.type(field, "15");
    expect(field).toHaveAccessibleDescription("Wind must be below 15 mph.");
    expect(within(modal).getByRole("button", { name: "Start job" })).toBeDisabled();

    await user.clear(field);
    await user.type(field, "14.9");
    await user.click(within(modal).getByRole("button", { name: "Start job" }));

    await screen.findByText("Job started");
    expect(api.advances().map((call) => call.body)).toEqual([{ windMph: 14.9 }]);
    expect(currentStep()).toHaveTextContent("In Progress");
    expect(screen.getByText("14.9 mph")).toBeInTheDocument();
  });

  it("IN_PROGRESS with wind below 15: a plain confirmation completes the job and removes the actions", async () => {
    const { api, user } = await openJob(job({ status: "IN_PROGRESS", windMph: 9, canAdvance: true }));
    expect(screen.queryByText("Wind speed missing")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mark as Completed" }));

    const modal = await dialog("Mark as Completed?");
    expect(within(modal).queryByRole("textbox")).not.toBeInTheDocument();
    await user.click(within(modal).getByRole("button", { name: "Mark as Completed" }));

    await screen.findByText("Job completed");
    expect(api.advances().map((call) => call.body)).toEqual([{}]);
    expect(currentStep()).toBeNull(); // COMPLETED: every step is done
    expect(screen.queryByRole("button", { name: "Mark as Completed" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("IN_PROGRESS without wind: asks for it, blocks 15 and above, and sends { windMph }", async () => {
    const { api, user } = await openJob(job({ status: "IN_PROGRESS", windMph: null }));
    expect(screen.getByText("Wind speed missing")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mark as Completed" }));

    const modal = await dialog("Mark as Completed?");
    const field = within(modal).getByRole("textbox", { name: /Wind speed \(mph\)/ });
    expect(field).toHaveFocus();
    expect(modal).toHaveTextContent("Add the wind speed to complete this job.");

    // Empty: the error shows on Confirm, nothing is sent.
    await user.click(within(modal).getByRole("button", { name: "Mark as Completed" }));
    expect(field).toHaveAccessibleDescription("Wind speed is required.");
    expect(api.advances()).toHaveLength(0);

    // 15 mph blocks at once and Confirm is disabled.
    await user.type(field, "15");
    expect(field).toHaveAccessibleDescription("Wind must be below 15 mph.");
    expect(within(modal).getByRole("button", { name: "Mark as Completed" })).toBeDisabled();
    await user.keyboard("{Enter}");
    expect(api.advances()).toHaveLength(0);

    await user.clear(field);
    await user.type(field, "9");
    expect(field).not.toHaveAttribute("aria-invalid");
    await user.click(within(modal).getByRole("button", { name: "Mark as Completed" }));

    await screen.findByText("Job completed");
    expect(api.advances().map((call) => call.body)).toEqual([{ windMph: 9 }]);
    expect(screen.getByText("9 mph")).toBeInTheDocument();
  });

  it.each([
    ["PLANNED", "Start job"],
    ["IN_PROGRESS", "Mark as Completed"],
  ] as const)(
    "%s with saved wind of 15 or more: the button is disabled and the alert explains it",
    async (status, label) => {
      const { api, user } = await openJob(job({ status, windMph: 16, highWind: true, canAdvance: false }));
      const button = screen.getByRole("button", { name: label });
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription("Wind is 15 mph or more. Edit the wind speed to continue.");
      expect(screen.getByText("Advance blocked")).toBeInTheDocument();
      expect(screen.queryByText("Wind speed missing")).not.toBeInTheDocument();
      await user.click(button);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(api.advances()).toHaveLength(0);
    },
  );

  it("COMPLETED: no advance button, no Edit and no action bar", async () => {
    await openJob(job({ status: "COMPLETED", windMph: 8, canAdvance: true }));
    expect(screen.queryByRole("button", { name: /Start job|Mark as Completed/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("Cancel and Escape close the modal without a request and give focus back to the button", async () => {
    const { api, user } = await openJob(job());
    const trigger = screen.getByRole("button", { name: "Start job" });

    await user.click(trigger);
    await user.click(within(await dialog("Start job?")).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    await dialog("Start job?");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(api.advances()).toHaveLength(0);
  });

  it("shows the API's message in the modal, keeps it open and lets the user retry", async () => {
    const { api, user } = await openJob(job({ status: "IN_PROGRESS", windMph: 9, canAdvance: true }));
    api.handlers.advanceJob = () =>
      errorResponse(422, {
        code: "WIND_TOO_HIGH",
        message: "Cannot advance job: wind is 16 mph (limit is below 15 mph).",
      });
    await user.click(screen.getByRole("button", { name: "Mark as Completed" }));
    const modal = await dialog("Mark as Completed?");
    await user.click(within(modal).getByRole("button", { name: "Mark as Completed" }));

    expect(await within(modal).findByRole("alert")).toHaveTextContent("Cannot advance job: wind is 16 mph");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(within(modal).getByRole("button", { name: "Mark as Completed" })).toBeEnabled();
    expect(within(modal).getByRole("button", { name: "Cancel" })).toBeEnabled();

    api.handlers.advanceJob = () => jsonResponse(job({ status: "COMPLETED", windMph: 9 }));
    await user.click(within(modal).getByRole("button", { name: "Mark as Completed" }));
    await screen.findByText("Job completed");
    expect(api.advances()).toHaveLength(2);
  });

  it("409 (someone else advanced it): explains, refreshes the job and keeps the modal open", async () => {
    const { api, user } = await openJob(job());
    api.handlers.advanceJob = () =>
      errorResponse(409, {
        code: "INVALID_STATUS_TRANSITION",
        message: "Invalid status transition: PLANNED -> IN_PROGRESS.",
      });
    api.handlers.getJob = () => jsonResponse(job({ status: "IN_PROGRESS", windMph: 9, canAdvance: true }));
    await user.click(screen.getByRole("button", { name: "Start job" }));
    await user.click(within(await dialog("Start job?")).getByRole("button", { name: "Start job" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This job changed while you were working.");
    await waitFor(() => expect(currentStep()).toHaveTextContent("In Progress"));
    expect(api.count("GET", `/api/jobs/${ID}`)).toBe(2);
    expect(screen.getByRole("dialog", { name: "Start job?" })).toBeInTheDocument();
  });

  it("404 (the job is gone): the page switches to 'Job not found'", async () => {
    const { api, user } = await openJob(job());
    api.handlers.advanceJob = () => errorResponse(404, { code: "NOT_FOUND", message: "Job 31 not found." });
    api.handlers.getJob = () => errorResponse(404, { code: "NOT_FOUND", message: "Job not found" });
    await user.click(screen.getByRole("button", { name: "Start job" }));
    await user.click(within(await dialog("Start job?")).getByRole("button", { name: "Start job" }));
    expect(await screen.findByRole("heading", { name: "Job not found" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("a double click sends one request and shows the pending text", async () => {
    const { api, user } = await openJob(job());
    const pending = deferred<Response>();
    api.handlers.advanceJob = () => pending.promise;
    await user.click(screen.getByRole("button", { name: "Start job" }));
    const confirm = within(await dialog("Start job?")).getByRole("button", { name: "Start job" });
    await user.dblClick(confirm);

    expect(await screen.findByRole("button", { name: "Saving…" })).toBeDisabled();
    expect(api.advances()).toHaveLength(1);
    pending.resolve(jsonResponse(job({ status: "IN_PROGRESS" })));
    await screen.findByText("Job started");
  });
});

describe("where the actions are", () => {
  it("below 1024px advance and Edit are in the bottom bar (Edit first), not in the title row", async () => {
    mockViewportWidth(768);
    await openJob(job());
    const titleRow = screen.getByRole("heading", { level: 1 }).parentElement as HTMLElement;
    expect(within(titleRow).queryByRole("button", { name: "Start job" })).not.toBeInTheDocument();
    expect(within(titleRow).queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Start job" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "Edit" })).toHaveLength(1);
    const edit = screen.getByRole("link", { name: "Edit" });
    const start = screen.getByRole("button", { name: "Start job" });
    expect(edit.parentElement).toBe(start.parentElement);
    expect(edit.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("from 1024px they are one block in the title row (and there is no bottom bar)", async () => {
    mockViewportWidth(1280);
    await openJob(job());
    const titleRow = screen.getByRole("heading", { level: 1 }).parentElement as HTMLElement;
    expect(within(titleRow).getByRole("button", { name: "Start job" })).toBeInTheDocument();
    expect(within(titleRow).getByRole("link", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Start job" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "Edit" })).toHaveLength(1);
  });
});
