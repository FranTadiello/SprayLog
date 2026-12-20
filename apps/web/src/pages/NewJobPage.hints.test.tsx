import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { routes } from "@/routes";
import { stubApi } from "@/test/api";
import { field, saveButton, waitForFormReady, type FormFieldKey } from "@/test/jobFormUi";
import { renderApp } from "@/test/render";
import { JOB_FORM_HINTS } from "@/features/jobs/utils/jobFormHints";

const hinted = ["fieldName", "productName", "applicationRate", "areaAcres", "pilotName", "windMph"] as const;

describe("NewJobPage: field hints", () => {
  it.each(hinted)("%s shows its rule and the input is described by it", async (key) => {
    stubApi();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();
    const hint = JOB_FORM_HINTS[key];
    expect(hint).toBeTruthy();
    expect(screen.getByText(hint as string)).toBeInTheDocument();
    expect(field(key)).toHaveAccessibleDescription(hint as string);
  });

  it.each(["crop", "droneModel", "scheduledDate"] as const satisfies readonly FormFieldKey[])(
    "%s (a required selection) has no hint",
    async (key) => {
      stubApi();
      renderApp(routes, "/jobs/new");
      await waitForFormReady();
      expect(field(key)).not.toHaveAttribute("aria-describedby");
    },
  );

  it("keeps the hint next to the error message and describes both", async () => {
    stubApi();
    renderApp(routes, "/jobs/new");
    await waitForFormReady();
    await userEvent.type(field("applicationRate"), "11");
    await userEvent.click(saveButton());
    const input = field("applicationRate");
    await waitFor(() => expect(input).toHaveAttribute("aria-invalid", "true"));
    expect(screen.getByText(JOB_FORM_HINTS.applicationRate as string)).toBeInTheDocument();
    const description = input.getAttribute("aria-describedby")?.split(" ") ?? [];
    expect(description).toHaveLength(2);
    expect(input).toHaveAccessibleDescription(expect.stringContaining(JOB_FORM_HINTS.applicationRate as string));
  });
});
