import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HIGH_WIND_ALERT } from "@spraylog/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { deferred, errorResponse, stubApi } from "@/test/api";
import { jsonResponse } from "@/test/http";
import { makeJob } from "@/test/jobFixtures";
import { mockViewportWidth } from "@/test/matchMedia";
import { renderApp } from "@/test/render";

beforeEach(() => mockViewportWidth(360));

const JOB_ID = 77;
const planned = (overrides = {}) =>
  makeJob({
    id: JOB_ID,
    fieldName: "North 40",
    crop: "Corn",
    productName: "Fungicide (generic)",
    pilotName: "J. Smith",
    droneModel: { code: "T50", name: "Agras T50", tankGal: 10.5 },
    applicationRate: 2.5,
    areaAcres: 120,
    scheduledDate: "2026-12-16",
    totalGal: 300,
    tankLoads: 29,
    windMph: 8,
    ...overrides,
  });

async function openJob(job: ReturnType<typeof planned>) {
  const api = stubApi({ getJob: () => jsonResponse(job) });
  renderApp(routes, `/jobs/${job.id}`);
  await screen.findByRole("heading", { level: 1, name: job.fieldName });
  return api;
}

const detail = (term: string) => {
  const dt = screen.getByText(term, { selector: "dt" });
  return (dt.nextElementSibling as HTMLElement).textContent;
};

describe("JobDetailPage: data", () => {
  it("shows every detail of a PLANNED job, the API totals and the Edit link", async () => {
    const api = await openJob(planned());

    expect(document.title).toBe("North 40 · SprayLog");
    expect(api.count("GET", `/api/jobs/${JOB_ID}`)).toBe(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("North 40");
    // Status lives in the stepper only (no badge next to the title).
    expect(screen.getAllByText("Planned")).toHaveLength(1);

    expect(detail("Crop")).toBe("Corn");
    expect(detail("Product")).toBe("Fungicide (generic)");
    expect(detail("Rate × area")).toBe("2.5 gal/ac × 120 ac");
    expect(detail("Drone")).toBe("Agras T50");
    expect(detail("Pilot")).toBe("J. Smith");
    expect(detail("Scheduled")).toBe("Dec 16, 2026");
    expect(detail("Wind")).toBe("8 mph");

    expect(screen.getByText("300.00")).toBeInTheDocument();
    expect(screen.getByText("29")).toBeInTheDocument();
    expect(screen.getByText("of 10.5 gal (T50)")).toBeInTheDocument();
    expect(screen.getByText(/300\.00 gal ÷ 10\.5 gal per load, rounded up to 29 loads/)).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute("href", `/jobs/${JOB_ID}/edit`);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows the alert text the API sent for a high-wind job", async () => {
    await openJob(planned({ windMph: 12, highWind: true, alert: "Drift risk from API" }));
    const alert = screen.getByRole("status");
    expect(alert).toHaveTextContent("Drift risk from API");
    expect(alert).toHaveTextContent("Wind 12 mph. Alert starts at 10 mph.");
  });

  it("shows no alert at 9.9 mph", async () => {
    await openJob(planned({ windMph: 9.9 }));
    expect(detail("Wind")).toBe("9.9 mph");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByText(HIGH_WIND_ALERT)).not.toBeInTheDocument();
  });

  it("says 'Not set' when no wind was saved", async () => {
    await openJob(planned({ windMph: null }));
    expect(detail("Wind")).toBe("Not set");
  });

  it("hides Edit and the wind alert for a COMPLETED job", async () => {
    await openJob(planned({ status: "COMPLETED", windMph: 12, highWind: true }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Job progress" })).toBeInTheDocument();
  });
});

describe("JobDetailPage: states", () => {
  it("shows a loading status and skeleton, then the job", async () => {
    const pending = deferred<Response>();
    stubApi({ getJob: () => pending.promise });
    renderApp(routes, `/jobs/${JOB_ID}`);
    expect(screen.getByRole("status")).toHaveTextContent("Loading job…");
    expect(document.title).toBe("Job · SprayLog");
    // Gray blocks only: the heading stays for assistive tech but nothing readable is painted.
    expect(screen.getByRole("heading", { level: 1, name: "Job details" })).toHaveClass(/visuallyHidden/);
    const painted = screen.getByRole("main").textContent?.replace("Loading job…", "").replace("Job details", "");
    expect(painted).toBe("");
    expect(screen.queryByRole("definition")).not.toBeInTheDocument();

    pending.resolve(jsonResponse(planned()));
    expect(await screen.findByRole("heading", { level: 1, name: "North 40" })).toBeInTheDocument();
    expect(screen.queryByText("Loading job…")).not.toBeInTheDocument();
  });

  it("shows 'Job not found' with a link back to the list on 404", async () => {
    stubApi({ getJob: () => errorResponse(404, { code: "NOT_FOUND", message: "Job not found" }) });
    renderApp(routes, "/jobs/999");
    expect(await screen.findByRole("heading", { name: "Job not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to jobs" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("shows an error on 500 and Try again fetches the job again", async () => {
    const api = stubApi({ getJob: () => errorResponse(500, { code: "INTERNAL_ERROR", message: "Boom" }) });
    renderApp(routes, `/jobs/${JOB_ID}`);
    // useJob retries a 5xx once (about a second) before giving up.
    const alert = await screen.findByRole("alert", {}, { timeout: 3000 });
    expect(within(alert).getByRole("heading", { name: "Couldn’t load this job" })).toBeInTheDocument();
    expect(api.count("GET", `/api/jobs/${JOB_ID}`)).toBe(2);

    api.handlers.getJob = () => jsonResponse(planned());
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "North 40" })).toBeInTheDocument();
    expect(api.count("GET", `/api/jobs/${JOB_ID}`)).toBe(3);
  });

  it.each(["abc", "0", "-1", "1.5"])("treats /jobs/%s as not found without calling the API", async (id) => {
    const api = stubApi();
    renderApp(routes, `/jobs/${id}`);
    expect(await screen.findByRole("heading", { name: "Job not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to jobs" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Job not found · SprayLog"));
    expect(api.fetchMock).not.toHaveBeenCalled();
  });
});
