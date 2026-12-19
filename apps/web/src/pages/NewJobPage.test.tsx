import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { deferred, stubApi } from "@/test/api";
import { jsonResponse } from "@/test/http";
import {
  cancelLink,
  field,
  fillForm,
  FORM_CONTROL_NAMES,
  saveButton,
  tankSizeInput,
  VALID_BODY,
  waitForFormReady,
} from "@/test/jobFormUi";
import { mockViewportWidth } from "@/test/matchMedia";
import { renderApp, renderAppWithHistory } from "@/test/render";

const form = () => screen.getByRole("form", { name: "Job form" });

describe("NewJobPage: rendering", () => {
  it("shows the title 'New job' as the only h1 and sets the document title", async () => {
    stubApi();
    renderApp(routes, "/jobs/new");
    expect(screen.getByRole("heading", { level: 1, name: "New job" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("New job · SprayLog"));
    await waitForFormReady();
  });

  it("lists every control in the Figma order with the right accessible names", async () => {
    stubApi();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();
    const controls = Array.from(form().querySelectorAll<HTMLElement>("input, select"));
    expect(controls).toHaveLength(FORM_CONTROL_NAMES.length);
    controls.forEach((control, index) => expect(control).toHaveAccessibleName(FORM_CONTROL_NAMES[index]));
  });

  it("marks the eight required fields with a visible * and an assistive 'required'; wind is optional", async () => {
    stubApi();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();
    const required = ["fieldName", "crop", "productName", "applicationRate", "areaAcres", "droneModel"] as const;
    for (const key of [...required, "pilotName", "scheduledDate"] as const) {
      const control = field(key);
      expect(control).toBeRequired();
      const label = control.labels?.[0] as HTMLLabelElement;
      expect(label.querySelector('[aria-hidden="true"]')).toHaveTextContent("*");
      expect(label).toHaveTextContent("(required)");
    }
    const wind = field("windMph");
    expect(wind).not.toBeRequired();
    expect((wind.labels?.[0] as HTMLLabelElement).textContent).not.toMatch(/[*]|\(required\)/);
    expect(tankSizeInput()).not.toBeRequired();
  });

  it("populates the selects from /api/crops and /api/drone-models with the names as option text", async () => {
    stubApi();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();
    const crop = field("crop");
    expect(
      within(crop)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Select crop", "Corn", "Soybeans", "Wheat", "Pasture", "Other"]);
    const drone = field("droneModel");
    expect(
      within(drone)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Select drone model", "Agras T50", "Agras T40", "Agras T25"]);
    // Values are what the API expects: crop by name, drone by code.
    expect(within(crop).getByRole("option", { name: "Corn" })).toHaveValue("Corn");
    expect(within(drone).getByRole("option", { name: "Agras T25" })).toHaveValue("T25");
    expect(crop).toHaveValue("");
    expect(drone).toHaveValue("");
  });

  it("fetches each lookup once", async () => {
    const api = stubApi();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();
    expect(api.count("GET", "/api/crops")).toBe(1);
    expect(api.count("GET", "/api/drone-models")).toBe(1);
    expect(api.posts()).toHaveLength(0);
  });
});

describe("NewJobPage: Tank size", () => {
  it("is a read-only, focusable (not disabled) field with a lock icon, empty placeholder '—'", async () => {
    stubApi();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();
    const tank = tankSizeInput();
    expect(tank).toHaveAttribute("readonly");
    expect(tank).not.toBeDisabled();
    expect(tank).toHaveValue("—");
    tank.focus();
    expect(tank).toHaveFocus();
    const box = tank.parentElement as HTMLElement;
    const lock = box.querySelector("svg");
    expect(lock).not.toBeNull();
    expect(lock).toHaveAttribute("aria-hidden", "true");
  });

  it("follows the drone model immediately: 10.5 gal / 5.3 gal, and back to the placeholder when cleared", async () => {
    stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();
    await user.selectOptions(field("droneModel"), "Agras T50");
    expect(tankSizeInput()).toHaveValue("10.5 gal");
    await user.selectOptions(field("droneModel"), "Agras T25");
    expect(tankSizeInput()).toHaveValue("5.3 gal");
    await user.selectOptions(field("droneModel"), "Agras T40");
    expect(tankSizeInput()).toHaveValue("10.5 gal");
    await user.selectOptions(field("droneModel"), "Select drone model");
    expect(tankSizeInput()).toHaveValue("—");
  });

  it("cannot be typed into and is not part of the submitted data", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await fillForm(user);
    await user.type(tankSizeInput(), "99");
    expect(tankSizeInput()).toHaveValue("10.5 gal");
    expect(tankSizeInput()).not.toHaveAttribute("name");
    expect(Array.from(new FormData(form() as HTMLFormElement).keys())).not.toContain("tank");
    await user.click(saveButton());
    await waitFor(() => expect(api.posts()).toHaveLength(1));
    expect(Object.keys(api.posts()[0]!.body).sort()).toEqual(Object.keys(VALID_BODY).sort());
  });
});

describe("NewJobPage: lookups", () => {
  it("while loading, both selects are disabled and show 'Loading…'", async () => {
    stubApi({ crops: () => new Promise<Response>(() => {}), droneModels: () => new Promise<Response>(() => {}) });
    renderApp(routes, "/jobs/new");
    for (const key of ["crop", "droneModel"] as const) {
      const select = field(key);
      expect(select).toBeDisabled();
      expect(select).toHaveAttribute("aria-busy", "true");
      expect(within(select).getByRole("option", { name: "Loading…" })).toBeInTheDocument();
    }
    // The rest of the form is usable meanwhile.
    expect(field("fieldName")).toBeEnabled();
  });

  it.each(["crops"] as const)(
    "when %s fails, an error state with 'Try again' replaces the form and recovers",
    async (failing) => {
      const api = stubApi({ [failing]: () => jsonResponse({}, 500) });
      const user = userEvent.setup();
      renderApp(routes, "/jobs/new");

      const alert = await screen.findByRole("alert");
      expect(within(alert).getByRole("heading", { name: "Couldn’t load the form" })).toBeInTheDocument();
      expect(within(alert).getByText("Check your connection and try again.")).toBeInTheDocument();
      expect(screen.queryByRole("form", { name: "Job form" })).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 1, name: "New job" })).toBeInTheDocument();

      const path = failing === "crops" ? "/api/crops" : "/api/drone-models";
      const before = api.count("GET", path);
      // The next attempt works.
      api.handlers[failing] = () =>
        jsonResponse(
          failing === "crops" ? [{ id: 1, name: "Corn" }] : [{ id: 1, code: "T50", name: "Agras T50", tankGal: 10.5 }],
        );
      await user.click(within(alert).getByRole("button", { name: "Try again" }));

      expect(await screen.findByRole("form", { name: "Job form" })).toBeInTheDocument();
      expect(api.count("GET", path)).toBe(before + 1);
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      await waitForFormReady();
    },
  );
});

describe("NewJobPage: saving", () => {
  it("sends exactly one POST /api/jobs with the typed JSON body, then goes to the list with a toast", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    const { router } = renderAppWithHistory(routes, ["/", "/jobs/new"]);
    await fillForm(user);
    await user.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    const posts = api.posts();
    expect(posts).toHaveLength(1);
    expect(posts[0]!.url).toBe("/api/jobs");
    expect(posts[0]!.init.method).toBe("POST");
    expect((posts[0]!.init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(posts[0]!.body).toEqual(VALID_BODY);
    expect(typeof posts[0]!.body.applicationRate).toBe("number");
    expect(typeof posts[0]!.body.areaAcres).toBe("number");
    expect("windMph" in posts[0]!.body).toBe(false);
    const toast = (await screen.findByText("Job saved")).closest('[role="status"]');
    expect(toast).toBeInTheDocument();
  });

  it("trims text, sends a filled wind as a number and wind 0 as 0", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await fillForm(user, {
      fieldName: "  North 40  ",
      productName: "  Glyphosate ",
      pilotName: " Sam Rivera  ",
      applicationRate: " 2.5 ",
      windMph: "7.5",
    });
    await user.click(saveButton());
    await waitFor(() => expect(api.posts()).toHaveLength(1));
    expect(api.posts()[0]!.body).toEqual({ ...VALID_BODY, windMph: 7.5 });
  });

  it("sends wind 0 as the number 0 (not omitted)", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await fillForm(user, { windMph: "0" });
    await user.click(saveButton());
    await waitFor(() => expect(api.posts()).toHaveLength(1));
    expect(api.posts()[0]!.body).toEqual({ ...VALID_BODY, windMph: 0 });
  });

  it("shows a disabled 'Saving…' button while the request is pending, then navigates", async () => {
    const pending = deferred<Response>();
    const api = stubApi({ createJob: () => pending.promise });
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await fillForm(user);
    await user.click(saveButton());

    const saving = await screen.findByRole("button", { name: "Saving…" });
    expect(saving).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save job" })).not.toBeInTheDocument();
    expect(api.posts()).toHaveLength(1);

    pending.resolve(jsonResponse({ id: 1 }, 201));
    expect(await screen.findByText("Job saved")).toBeInTheDocument();
  });

  it("never double-submits: repeated clicks and Enter while pending send one POST", async () => {
    const pending = deferred<Response>();
    const api = stubApi({ createJob: () => pending.promise });
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await fillForm(user);
    await user.click(saveButton());
    await screen.findByRole("button", { name: "Saving…" });

    await user.click(screen.getByRole("button", { name: "Saving…" }));
    await user.dblClick(screen.getByRole("button", { name: "Saving…" }));
    await user.click(field("fieldName"));
    await user.keyboard("{Enter}{Enter}");
    expect(api.posts()).toHaveLength(1);

    pending.resolve(jsonResponse({ id: 1 }, 201));
    await screen.findByText("Job saved");
    expect(api.posts()).toHaveLength(1);
  });

  it("two clicks 50 ms apart (a quick human double click) send one POST", async () => {
    const pending = deferred<Response>();
    const api = stubApi({ createJob: () => pending.promise });
    const user = userEvent.setup({ delay: 50 });
    renderApp(routes, "/jobs/new");
    await fillForm(userEvent.setup(), {});
    await user.click(saveButton());
    await user.click(screen.getByRole("button", { name: /Sav/ }));
    await waitFor(() => expect(api.posts()).toHaveLength(1));
    pending.resolve(jsonResponse({ id: 1 }, 201));
    await screen.findByText("Job saved");
    expect(api.posts()).toHaveLength(1);
  });

  it("two clicks in the same tick send only one POST", async () => {
    const pending = deferred<Response>();
    const api = stubApi({ createJob: () => pending.promise });
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await fillForm(user);
    await user.dblClick(saveButton());
    await waitFor(() => expect(api.posts().length).toBeGreaterThanOrEqual(1));
    expect(api.posts()).toHaveLength(1);
  });

  it("refetches an already loaded list after saving (jobs queries are invalidated)", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/");
    await screen.findByRole("list", { name: "Jobs" });
    expect(api.count("GET", "/api/jobs")).toBe(1);
    expect(screen.queryByRole("link", { name: /^Fresh Field,/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "+ New job" }));
    await fillForm(user, { fieldName: "Fresh Field" });
    await user.click(saveButton());

    expect(await screen.findByRole("link", { name: /^Fresh Field,/ })).toBeInTheDocument();
    expect(api.count("GET", "/api/jobs")).toBeGreaterThanOrEqual(2);
  });

  it("Enter in a text field submits the form", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    renderApp(routes, "/jobs/new");
    await fillForm(user);
    await user.click(field("pilotName"));
    await user.keyboard("{Enter}");
    await waitFor(() => expect(api.posts()).toHaveLength(1));
    expect(api.posts()[0]!.body).toEqual(VALID_BODY);
  });

  it("Escape does nothing special: input stays, no navigation, no request", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    const { router } = renderAppWithHistory(routes, ["/", "/jobs/new"]);
    await fillForm(user);
    await user.click(field("fieldName"));
    await user.keyboard("{Escape}");
    expect(router.state.location.pathname).toBe("/jobs/new");
    expect(field("fieldName")).toHaveValue("North 40");
    expect(field("scheduledDate")).toHaveValue("2026-12-16");
    expect(api.posts()).toHaveLength(0);
    expect(field("fieldName")).toHaveFocus();
  });
});

describe("NewJobPage: leaving", () => {
  it("Cancel goes to '/' without a POST", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    const { router } = renderAppWithHistory(routes, ["/", "/jobs/new"]);
    await fillForm(user);
    expect(cancelLink()).toHaveAttribute("href", "/");
    await user.click(cancelLink());
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(await screen.findByRole("heading", { level: 1, name: "Jobs" })).toBeInTheDocument();
    expect(api.posts()).toHaveLength(0);
    expect(screen.queryByText("Job saved")).not.toBeInTheDocument();
  });

  it("the header Back button goes back one step in history, without a POST", async () => {
    const api = stubApi();
    const user = userEvent.setup();
    const { router } = renderAppWithHistory(routes, ["/", "/jobs/new"]);
    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Back" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(api.posts()).toHaveLength(0);
  });
});

describe("NewJobPage: responsive actions", () => {
  it.each([
    [360, "bar"],
    [1280, "actions"],
  ] as const)("at %ipx there is exactly one Cancel and one Save job, in the '%s' container", async (width, where) => {
    mockViewportWidth(width);
    stubApi();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();
    const cancels = screen.getAllByRole("link", { name: "Cancel" });
    const saves = screen.getAllByRole("button", { name: "Save job" });
    expect(cancels).toHaveLength(1);
    expect(saves).toHaveLength(1);
    expect(cancels[0]!.closest(`.${where}`)).not.toBeNull();
    expect(saves[0]!.closest(`.${where}`)).not.toBeNull();
    const other = where === "bar" ? "actions" : "bar";
    expect(cancels[0]!.closest(`.${other}`)).toBeNull();
    expect(form().contains(cancels[0]!)).toBe(true);
    expect(form().contains(saves[0]!)).toBe(true);
    expect(saves[0]).toHaveAttribute("type", "submit");
  });

  it("the form content is identical in every mode", async () => {
    const names: string[][] = [];
    for (const width of [360, 1280]) {
      mockViewportWidth(width);
      stubApi();
      const view = renderApp(routes, "/jobs/new");
      await waitForFormReady();
      names.push(
        Array.from(form().querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")).map(
          (el) => (el.labels?.[0]?.textContent ?? "") + "|" + el.tagName,
        ),
      );
      view.unmount();
    }
    expect(names[1]).toEqual(names[0]);
    expect(names[0]).toHaveLength(FORM_CONTROL_NAMES.length);
  });
});
