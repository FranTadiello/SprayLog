import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureAxe } from "vitest-axe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "@/hooks";
import { routes } from "@/routes";
import { deferred, errorResponse, stubApi, type ApiHandlers } from "@/test/api";
import { jsonResponse } from "@/test/http";
import {
  cancelLink,
  describedWith,
  field,
  saveButton,
  setText,
  tankSizeInput,
  waitForFormReady,
} from "@/test/jobFormUi";
import { makeJob } from "@/test/jobFixtures";
import { mockViewportWidth } from "@/test/matchMedia";
import { renderApp } from "@/test/render";

const JOB = makeJob({
  id: 10,
  fieldName: "North 40",
  crop: "Corn",
  productName: "Glyphosate",
  pilotName: "Sam Rivera",
  droneModel: { code: "T50", name: "Agras T50", tankGal: 10.5 },
  applicationRate: 2.5,
  areaAcres: 120,
  scheduledDate: "2026-12-16",
  windMph: null,
});

const GENERIC = "Couldn't save the job. Check your connection and try again.";

/** Opens /jobs/10/edit with the given job (default JOB) and waits for the filled form. */
async function openEdit(job = JOB, handlers: Partial<ApiHandlers> = {}) {
  const api = stubApi({ getJob: () => jsonResponse(job), ...handlers });
  const user = userEvent.setup();
  renderApp(routes, `/jobs/${job.id}/edit`);
  await waitForFormReady();
  await waitFor(() => expect(field("fieldName")).toHaveValue(job.fieldName));
  return { api, user };
}

describe("EditJobPage", () => {
  it("fills the form from the job and keeps the create-flow chrome", async () => {
    await openEdit(makeJob({ ...JOB, windMph: 8 }));

    expect(screen.getByRole("heading", { level: 1, name: "Edit job" })).toBeInTheDocument();
    expect(document.title).toContain("Edit job");
    expect(field("fieldName")).toHaveValue("North 40");
    expect(field("crop")).toHaveValue("Corn");
    expect(field("productName")).toHaveValue("Glyphosate");
    expect(field("applicationRate")).toHaveValue("2.5");
    expect(field("areaAcres")).toHaveValue("120");
    expect(field("droneModel")).toHaveValue("T50");
    expect(tankSizeInput()).toHaveValue("10.5 gal");
    expect(field("pilotName")).toHaveValue("Sam Rivera");
    expect(field("scheduledDate")).toHaveValue("2026-12-16");
    expect(field("windMph")).toHaveValue("8");
    expect(saveButton()).toHaveTextContent("Save changes");
    expect(cancelLink()).toHaveAttribute("href", "/jobs/10");
  });

  it("sends only the changed field (never status), then shows the job with a toast", async () => {
    const { api, user } = await openEdit();
    await setText(user, "fieldName", "North 41");
    await user.click(saveButton());

    // The detail shows the saved job straight from the cache (the stub's GET would still answer "North 40").
    expect(await screen.findByRole("heading", { level: 1, name: "North 41" })).toBeInTheDocument();
    expect(api.patches()).toHaveLength(1);
    expect(api.patches()[0]?.url).toBe("/api/jobs/10");
    expect(api.patches()[0]?.body).toEqual({ fieldName: "North 41" });
    expect(screen.getByText("Job updated")).toBeInTheDocument();
  });

  it("clears the wind with null when the field is emptied", async () => {
    const { api, user } = await openEdit(makeJob({ ...JOB, windMph: 8 }));
    await setText(user, "windMph", "");
    await user.click(saveButton());

    await screen.findByText("Job updated");
    expect(api.patches().map((patch) => patch.body)).toEqual([{ windMph: null }]);
  });

  it("goes back to the job without a request or toast when nothing changed", async () => {
    const { api, user } = await openEdit();
    await user.click(saveButton());

    expect(await screen.findByRole("heading", { level: 1, name: "North 40" })).toBeInTheDocument();
    expect(api.patches()).toHaveLength(0);
    expect(screen.queryByText("Job updated")).not.toBeInTheDocument();
  });

  it("Cancel returns to the job without a request", async () => {
    const { api, user } = await openEdit();
    await setText(user, "pilotName", "Alex Kim");
    await user.click(cancelLink());

    expect(await screen.findByRole("heading", { level: 1, name: "North 40" })).toBeInTheDocument();
    expect(api.patches()).toHaveLength(0);
  });

  it("shows a 422 under its field and in the summary, and keeps what was typed", async () => {
    const { user } = await openEdit(JOB, {
      updateJob: () =>
        errorResponse(422, {
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          details: [{ field: "pilotName", message: "Pilot name is not allowed." }],
        }),
    });
    await setText(user, "pilotName", "Alex Kim");
    await user.click(saveButton());

    await screen.findByRole("region", { name: "1 field needs attention. Fix it and save again." });
    expect(field("pilotName")).toHaveAccessibleDescription(describedWith("pilotName", "Pilot name is not allowed."));
    expect(field("pilotName")).toHaveValue("Alex Kim");
    expect(saveButton()).toBeEnabled();
  });

  it("keeps the input and shows the API message when the job was completed meanwhile (409)", async () => {
    const { user } = await openEdit(JOB, {
      updateJob: () => errorResponse(409, { code: "JOB_NOT_EDITABLE", message: "Completed jobs cannot be edited." }),
    });
    await setText(user, "pilotName", "Alex Kim");
    await user.click(saveButton());

    expect(await screen.findByRole("region", { name: "Completed jobs cannot be edited." })).toBeInTheDocument();
    expect(field("pilotName")).toHaveValue("Alex Kim");
  });

  it("shows a generic message on a network failure and lets the user retry", async () => {
    const { api, user } = await openEdit(JOB, { updateJob: () => Promise.reject(new TypeError("Failed to fetch")) });
    await setText(user, "pilotName", "Alex Kim");
    await user.click(saveButton());

    expect(await screen.findByRole("region", { name: GENERIC })).toBeInTheDocument();
    expect(field("pilotName")).toHaveValue("Alex Kim");

    api.handlers.updateJob = () => jsonResponse({ ...JOB, pilotName: "Alex Kim" });
    await user.click(saveButton());
    expect(await screen.findByText("Job updated")).toBeInTheDocument();
  });

  it("sends one request when Save is pressed twice before the first answer", async () => {
    const pending = deferred<Response>();
    const { api, user } = await openEdit(JOB, { updateJob: () => pending.promise });
    await setText(user, "pilotName", "Alex Kim");
    await user.dblClick(saveButton());

    expect(saveButton()).toHaveTextContent("Saving…");
    expect(api.patches()).toHaveLength(1);
    pending.resolve(jsonResponse({ ...JOB, pilotName: "Alex Kim" }));
    await screen.findByText("Job updated");
  });

  it("makes no request for a malformed id and shows not found", async () => {
    const api = stubApi();
    renderApp(routes, "/jobs/abc/edit");

    expect(await screen.findByText("Job not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to jobs" })).toHaveAttribute("href", "/");
    expect(api.fetchMock).not.toHaveBeenCalled();
  });

  it("shows not found for a missing job", async () => {
    stubApi({ getJob: () => errorResponse(404, { code: "NOT_FOUND", message: "Job not found" }) });
    renderApp(routes, "/jobs/999/edit");

    expect(await screen.findByText("Job not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to jobs" })).toBeInTheDocument();
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("shows an error with Try again when the job cannot be loaded, then recovers", async () => {
    const api = stubApi({ getJob: () => errorResponse(500, { code: "INTERNAL_ERROR", message: "Boom" }) });
    const user = userEvent.setup();
    renderApp(routes, "/jobs/10/edit");

    // One automatic retry (about a second) happens before the error is shown.
    expect(await screen.findByText("Couldn’t load this job", {}, { timeout: 3000 })).toBeInTheDocument();
    api.handlers.getJob = () => jsonResponse(JOB);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(field("fieldName")).toHaveValue("North 40"));
  });

  it("does not offer the form for a COMPLETED job and links back to it", async () => {
    stubApi({ getJob: () => jsonResponse(makeJob({ id: 11, status: "COMPLETED" })) });
    renderApp(routes, "/jobs/11/edit");

    expect(await screen.findByText("Completed jobs can't be edited.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to job" })).toHaveAttribute("href", "/jobs/11");
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("shows a form-shaped loading state while the job loads", async () => {
    const pending = deferred<Response>();
    stubApi({ getJob: () => pending.promise });
    renderApp(routes, "/jobs/10/edit");

    expect(await screen.findByRole("status")).toHaveTextContent("Loading job…");
    expect(screen.getByRole("heading", { level: 1, name: "Edit job" })).toBeInTheDocument();
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    pending.resolve(jsonResponse(JOB));
    await waitFor(() => expect(field("fieldName")).toHaveValue("North 40"));
  });
});

// jsdom has no layout engine, so axe cannot compute color contrast: that rule is skipped here
// (contrast of both themes is guarded in tokens.test.ts and checked in a real browser).
describe.each([
  ["normal", undefined],
  ["contrast", "contrast"],
] as const)("EditJobPage accessibility (axe) in the %s theme", (_label, theme) => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  });
  const axe = configureAxe({ rules: { "color-contrast": { enabled: false } } });

  it("has no violations", async () => {
    if (theme) window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    mockViewportWidth(360);
    stubApi({ getJob: () => jsonResponse(JOB) });
    const { container } = renderApp(routes, "/jobs/10/edit");
    await waitForFormReady();
    await waitFor(() => expect(field("fieldName")).toHaveValue("North 40"));
    if (theme) await waitFor(() => expect(document.documentElement.dataset.theme).toBe("contrast"));
    expect(await axe(container)).toHaveNoViolations();
  });
});
