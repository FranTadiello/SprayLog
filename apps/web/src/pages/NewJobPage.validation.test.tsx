import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { stubApi } from "@/test/api";
import {
  describedWith,
  field,
  fillForm,
  saveButton,
  setDate,
  setText,
  VALID_BODY,
  waitForFormReady,
  type FormFieldKey,
} from "@/test/jobFormUi";
import { renderApp } from "@/test/render";

const ALL_ERRORS: Record<Exclude<FormFieldKey, "windMph">, string> = {
  fieldName: "Field name is required.",
  crop: "Select a crop.",
  productName: "Product name is required.",
  applicationRate: "Enter a number greater than 0, up to 10.",
  areaAcres: "Enter a number greater than 0, up to 2,000.",
  droneModel: "Select a drone model.",
  pilotName: "Pilot name is required.",
  scheduledDate: "Select a date.",
};
const ORDER = Object.keys(ALL_ERRORS) as (keyof typeof ALL_ERRORS)[];
const LABELS: Record<keyof typeof ALL_ERRORS, string> = {
  fieldName: "Field name",
  crop: "Crop",
  productName: "Product name",
  applicationRate: "Application rate",
  areaAcres: "Area",
  droneModel: "Drone model",
  pilotName: "Pilot name",
  scheduledDate: "Scheduled date",
};

async function submitEmpty() {
  const api = stubApi();
  const user = userEvent.setup();
  renderApp(routes, "/jobs/new");
  await waitForFormReady();
  await user.click(saveButton());
  const summary = await screen.findByRole("region", { name: /need attention/ });
  return { api, user, summary };
}

describe("NewJobPage validation: empty submit and the Error Summary", () => {
  it("shows '8 fields need attention…' (plural), takes focus, and sends nothing", async () => {
    const { api, summary } = await submitEmpty();
    expect(summary).toHaveAccessibleName("8 fields need attention. Fix them and save again.");
    expect(within(summary).getByRole("heading", { level: 2 })).toHaveTextContent(
      "8 fields need attention. Fix them and save again.",
    );
    await waitFor(() => expect(summary).toHaveFocus());
    expect(api.posts()).toHaveLength(0);
    expect(api.fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });

  it("lists the invalid fields as links in form order, each with its message; wind (optional) is not listed", async () => {
    const { summary } = await submitEmpty();
    const items = within(summary).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual(ORDER.map((key) => `${LABELS[key]}: ${ALL_ERRORS[key]}`));
    const links = within(summary).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(ORDER.map((key) => LABELS[key]));
    expect(links.map((a) => a.getAttribute("href"))).toEqual(ORDER.map((key) => `#job-form-${key}`));
  });

  it.each(["fieldName", "scheduledDate"] as const)("the '%s' link moves focus to that field", async (key) => {
    const { user, summary } = await submitEmpty();
    await user.click(within(summary).getByRole("link", { name: LABELS[key] }));
    await waitFor(() => expect(field(key)).toHaveFocus());
  });

  it("each field shows its own message, aria-invalid and an aria-describedby pointing at it", async () => {
    await submitEmpty();
    for (const key of ORDER) {
      const control = field(key);
      expect(control).toHaveAttribute("aria-invalid", "true");
      expect(control).toHaveAccessibleDescription(describedWith(key, ALL_ERRORS[key]));
      const errorId = control.getAttribute("aria-describedby")!.split(" ").at(-1)!;
      const message = document.getElementById(errorId)!;
      expect(message).toHaveTextContent(ALL_ERRORS[key]);
      // Icon + text: the icon is decorative, the words carry the meaning.
      const icon = message.querySelector("svg")!;
      expect(icon).toHaveAttribute("aria-hidden", "true");
      expect(message.textContent?.trim()).toBe(ALL_ERRORS[key]);
    }
    expect(field("windMph")).not.toHaveAttribute("aria-invalid");
    expect(field("windMph")).toHaveAccessibleDescription(describedWith("windMph"));
  });

  it("uses the singular heading when exactly one field is invalid", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await fillForm(user, { pilotName: "" });
    await user.click(saveButton());
    const summary = await screen.findByRole("region", { name: "1 field needs attention. Fix it and save again." });
    expect(within(summary).getAllByRole("listitem")).toHaveLength(1);
    expect(field("pilotName")).toHaveAccessibleDescription(describedWith("pilotName", "Pilot name is required."));
    expect(api.posts()).toHaveLength(0);
  });
});

describe("NewJobPage validation: re-validation on change", () => {
  it("clears a field's error as soon as it is fixed and the summary count drops", async () => {
    const { user, summary } = await submitEmpty();
    await setText(user, "fieldName", "North 40");
    await waitFor(() => expect(field("fieldName")).not.toHaveAttribute("aria-invalid"));
    expect(field("fieldName")).toHaveAccessibleDescription(describedWith("fieldName"));
    expect(await screen.findByRole("region", { name: /7 fields need attention/ })).toBe(summary);
    expect(within(summary).queryByRole("link", { name: "Field name" })).not.toBeInTheDocument();

    await user.selectOptions(field("crop"), "Corn");
    expect(await screen.findByRole("region", { name: /6 fields need attention/ })).toBeInTheDocument();
    expect(field("crop")).not.toHaveAttribute("aria-invalid");
  });

  it("shows the singular heading when one is left, and removes the summary when everything is valid", async () => {
    const { user } = await submitEmpty();
    await fillForm(user, { pilotName: "" });
    // Re-validation happens per changed field; pilot name is still empty.
    expect(
      await screen.findByRole("region", { name: "1 field needs attention. Fix it and save again." }),
    ).toBeVisible();
    await setText(user, "pilotName", "Sam Rivera");
    await waitFor(() => expect(screen.queryByRole("region", { name: /attention/ })).not.toBeInTheDocument());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
  });

  it("does not show errors before the first submit, even for odd input", async () => {
    stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();
    await setText(user, "applicationRate", "abc");
    await user.tab();
    expect(field("applicationRate")).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByRole("region", { name: /attention/ })).not.toBeInTheDocument();
  });

  it("fixing everything after a failed submit lets the next submit succeed with the right body", async () => {
    const { api, user } = await submitEmpty();
    await fillForm(user);
    await user.click(saveButton());
    await waitFor(() => expect(api.posts()).toHaveLength(1));
    expect(api.posts()[0]!.body).toEqual(VALID_BODY);
    expect(await screen.findByText("Job saved")).toBeInTheDocument();
  });
});

interface Case {
  key: FormFieldKey;
  value: string;
  /** undefined → valid */
  error?: string;
  /** Expected JSON value when valid. */
  sent?: unknown;
}

const RATE_ERROR = "Enter a number greater than 0, up to 10.";
const AREA_ERROR = "Enter a number greater than 0, up to 2,000.";
const WIND_ERROR = "Enter a number, 0 or greater.";

// One boundary pair per distinct message; the numeric/length limits themselves are @spraylog/shared's job.
const cases: Case[] = [
  { key: "fieldName", value: "   ", error: "Field name is required." },
  { key: "fieldName", value: "A", error: "Field name must be 2–80 characters." },
  { key: "fieldName", value: "AB", sent: "AB" },
  { key: "productName", value: "p".repeat(121), error: "Product name must be 1–120 characters." },
  { key: "pilotName", value: "n".repeat(81), error: "Pilot name must be 1–80 characters." },
  { key: "applicationRate", value: "0", error: RATE_ERROR },
  { key: "applicationRate", value: "10.01", error: RATE_ERROR },
  { key: "applicationRate", value: "abc", error: RATE_ERROR },
  { key: "applicationRate", value: "1,5", error: RATE_ERROR },
  { key: "applicationRate", value: "10", sent: 10 },
  { key: "areaAcres", value: "2000.5", error: AREA_ERROR },
  { key: "areaAcres", value: "2000", sent: 2000 },
  { key: "windMph", value: "", sent: undefined },
  { key: "windMph", value: "0", sent: 0 },
  { key: "windMph", value: "-0.1", error: WIND_ERROR },
  { key: "windMph", value: "abc", error: WIND_ERROR },
];

describe("NewJobPage validation: edge values per field", () => {
  it.each(cases)("$key = $value → $error", async ({ key, value, error, sent }) => {
    const api = stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await fillForm(user);
    await setText(user, key, value);
    await user.click(saveButton());

    if (error) {
      const summary = await screen.findByRole("region", { name: "1 field needs attention. Fix it and save again." });
      expect(field(key)).toHaveAttribute("aria-invalid", "true");
      expect(field(key)).toHaveAccessibleDescription(describedWith(key, error));
      expect(within(summary).getByRole("listitem")).toHaveTextContent(error);
      expect(api.posts()).toHaveLength(0);
      return;
    }

    await waitFor(() => expect(api.posts()).toHaveLength(1));
    const body = api.posts()[0]!.body;
    if (sent === undefined) expect(key in body).toBe(false);
    else expect(body[key]).toBe(sent);
    // Everything else untouched.
    expect(screen.queryByRole("region", { name: /attention/ })).not.toBeInTheDocument();
  });

  it("a clearly invalid date value never reaches the form: the browser input drops it, so it reads as empty", async () => {
    // 'Enter a valid date.' is only reachable by a value the date input refuses to hold (jsdom behaves like
    // browsers here), so the user-visible outcome of an impossible date is 'Select a date.'.
    const api = stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await fillForm(user);
    setDate("2026-02-30");
    expect(field("scheduledDate")).toHaveValue("");
    await user.click(saveButton());
    await screen.findByRole("region", { name: /1 field needs attention/ });
    expect(field("scheduledDate")).toHaveAccessibleDescription("Select a date.");
    expect(api.posts()).toHaveLength(0);
  });

  it("several invalid fields at once are all reported, in form order", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await fillForm(user, { fieldName: "A", applicationRate: "11", windMph: "-3", pilotName: "" });
    await user.click(saveButton());
    const summary = await screen.findByRole("region", { name: "4 fields need attention. Fix them and save again." });
    expect(
      within(summary)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([
      "Field name: Field name must be 2–80 characters.",
      `Application rate: ${RATE_ERROR}`,
      "Pilot name: Pilot name is required.",
      `Wind speed: ${WIND_ERROR}`,
    ]);
    expect(api.posts()).toHaveLength(0);
  });
});
