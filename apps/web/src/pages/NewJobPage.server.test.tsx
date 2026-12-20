import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { errorResponse, stubApi } from "@/test/api";
import { jsonResponse } from "@/test/http";
import { describedWith, field, fillForm, saveButton, setText, VALID_BODY } from "@/test/jobFormUi";
import { renderApp } from "@/test/render";

const GENERIC = "Couldn't save the job. Check your connection and try again.";

async function submitValid(api = stubApi()) {
  const user = userEvent.setup();
  renderApp(routes, "/jobs/new");
  await fillForm(user);
  await user.click(saveButton());
  return { api, user };
}

const unprocessable = (details: { field: string; message: string }[]) =>
  errorResponse(422, { code: "VALIDATION_ERROR", message: "Validation failed", details });

function expectInputKept() {
  expect(field("fieldName")).toHaveValue("North 40");
  expect(field("crop")).toHaveValue("Corn");
  expect(field("productName")).toHaveValue("Glyphosate");
  expect(field("applicationRate")).toHaveValue("2.5");
  expect(field("areaAcres")).toHaveValue("120");
  expect(field("droneModel")).toHaveValue("T50");
  expect(field("pilotName")).toHaveValue("Sam Rivera");
  expect(field("scheduledDate")).toHaveValue("2026-12-16");
  expect(screen.getByRole("textbox", { name: /Tank size/ })).toHaveValue("10.5 gal");
}

describe("NewJobPage server errors: 422 with details", () => {
  const details = [
    { field: "fieldName", message: "Field name must be at most 80 characters." },
    { field: "areaAcres", message: "Area must be at most 2000 acres." },
    { field: "scheduledDate", message: "Scheduled date must be a valid calendar date." },
  ];

  it("shows the server text under each field and in the Error Summary, keeps the input, re-enables Save", async () => {
    const api = stubApi({ createJob: () => unprocessable(details) });
    await submitValid(api);

    const summary = await screen.findByRole("region", { name: "3 fields need attention. Fix them and save again." });
    for (const { field: key, message } of details) {
      const control = field(key as "fieldName");
      expect(control).toHaveAttribute("aria-invalid", "true");
      expect(control).toHaveAccessibleDescription(describedWith(key as "fieldName", message));
    }
    expect(
      within(summary)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([
      "Field name: Field name must be at most 80 characters.",
      "Area: Area must be at most 2000 acres.",
      "Scheduled date: Scheduled date must be a valid calendar date.",
    ]);
    await waitFor(() => expect(summary).toHaveFocus());
    expectInputKept();
    expect(saveButton()).toBeEnabled();
    expect(saveButton()).toHaveTextContent("Save job");
    expect(screen.queryByText("Job saved")).not.toBeInTheDocument();
    expect(api.posts()).toHaveLength(1);
  });

  it("the user fixes the flagged fields and resubmits successfully", async () => {
    const api = stubApi({ createJob: () => unprocessable(details) });
    const { user } = await submitValid(api);
    await screen.findByRole("region", { name: /3 fields need attention/ });

    api.handlers.createJob = (body) => jsonResponse({ id: 5, ...body }, 201);
    await setText(user, "fieldName", "North 40 Fixed");
    await setText(user, "areaAcres", "100");
    await user.click(saveButton());

    await waitFor(() => expect(api.posts()).toHaveLength(2));
    expect(api.posts()[1]!.body).toMatchObject({ fieldName: "North 40 Fixed", areaAcres: 100 });
    expect(await screen.findByText("Job saved")).toBeInTheDocument();
  });

  it("editing a flagged field clears its server error and updates the summary count", async () => {
    const api = stubApi({ createJob: () => unprocessable(details) });
    const { user } = await submitValid(api);
    await screen.findByRole("region", { name: /3 fields need attention/ });
    await setText(user, "areaAcres", "100");
    await waitFor(() => expect(field("areaAcres")).not.toHaveAttribute("aria-invalid"));
    expect(await screen.findByRole("region", { name: /2 fields need attention/ })).toBeInTheDocument();
    // The others are untouched.
    expect(field("fieldName")).toHaveAccessibleDescription(describedWith("fieldName", details[0]!.message));
  });

  it("an unknown field is not attached to any control; the summary still tells the user something is wrong", async () => {
    const api = stubApi({ createJob: () => unprocessable([{ field: "mystery", message: "Mystery is not allowed." }]) });
    await submitValid(api);
    const summary = await screen.findByRole("region", { name: "Mystery is not allowed." });
    await waitFor(() => expect(summary).toHaveFocus());
    expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
    expect(within(summary).queryByRole("list")).not.toBeInTheDocument();
    expectInputKept();
    expect(saveButton()).toBeEnabled();
  });

  it("mixed 422 (mapped + unknown field): the mapped field's error is shown (the unknown one's text is not surfaced: see report)", async () => {
    const api = stubApi({
      createJob: () =>
        unprocessable([
          { field: "pilotName", message: "Pilot is not licensed." },
          { field: "mystery", message: "Mystery is not allowed." },
        ]),
    });
    await submitValid(api);
    await screen.findByRole("region", { name: /attention|Mystery/ });
    expect(field("pilotName")).toHaveAccessibleDescription(describedWith("pilotName", "Pilot is not licensed."));
  });
});

describe("NewJobPage server errors: other failures", () => {
  it.each([
    ["500 without a body", () => new Response("", { status: 500 })],
    ["502 with an HTML (non-JSON) body", () => new Response("<html>Bad gateway</html>", { status: 502 })],
  ])("%s → the generic message, input kept, Save enabled", async (_name, make) => {
    const api = stubApi({ createJob: make });
    await submitValid(api);
    const summary = await screen.findByRole("region", { name: GENERIC });
    await waitFor(() => expect(summary).toHaveFocus());
    expect(within(summary).queryByRole("list")).not.toBeInTheDocument();
    expectInputKept();
    expect(saveButton()).toBeEnabled();
    expect(saveButton()).toHaveTextContent("Save job");
    expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
    expect(screen.queryByText("Job saved")).not.toBeInTheDocument();
    expect(api.posts()).toHaveLength(1);
  });

  it("a network failure shows the generic message, never the raw error", async () => {
    const api = stubApi({
      createJob: () => {
        throw new TypeError("Failed to fetch");
      },
    });
    await submitValid(api);
    expect(await screen.findByRole("region", { name: GENERIC })).toBeInTheDocument();
    expect(screen.queryByText(/Failed to fetch/)).not.toBeInTheDocument();
    expectInputKept();
    expect(saveButton()).toBeEnabled();
  });

  it("an error with a real API code shows the API's own message", async () => {
    const api = stubApi({
      createJob: () => errorResponse(409, { code: "CONFLICT", message: "A job for this field already exists." }),
    });
    await submitValid(api);
    expect(await screen.findByRole("region", { name: "A job for this field already exists." })).toBeInTheDocument();
    expect(screen.queryByText(GENERIC)).not.toBeInTheDocument();
  });

  it("the user can retry after a failure and it succeeds (same body, second POST)", async () => {
    const api = stubApi({ createJob: () => new Response("", { status: 500 }) });
    const { user } = await submitValid(api);
    await screen.findByRole("region", { name: GENERIC });

    api.handlers.createJob = (body) => {
      return jsonResponse({ id: 77, ...body }, 201);
    };
    await user.click(saveButton());
    expect(await screen.findByText("Job saved")).toBeInTheDocument();
    expect(api.posts()).toHaveLength(2);
    expect(api.posts()[1]!.body).toEqual(VALID_BODY);
    expect(screen.queryByRole("region", { name: GENERIC })).not.toBeInTheDocument();
  });

  it("the generic message goes away when the next attempt is invalid on the client (it is replaced by the field summary)", async () => {
    const api = stubApi({ createJob: () => new Response("", { status: 500 }) });
    const { user } = await submitValid(api);
    await screen.findByRole("region", { name: GENERIC });
    await setText(user, "pilotName", "");
    await user.click(saveButton());
    expect(await screen.findByRole("region", { name: /1 field needs attention/ })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: GENERIC })).not.toBeInTheDocument();
    expect(api.posts()).toHaveLength(1);
  });
});
