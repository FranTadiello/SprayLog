import { expect, test } from "../fixtures";

const currentStep = (page: import("@playwright/test").Page) =>
  page.getByRole("list", { name: "Job progress" }).locator('[aria-current="step"]');

test("starts a job without wind: the modal asks for it, refuses 15 mph and accepts 14.9", async ({ page, api }) => {
  const job = await api.create("start");

  await test.step("Given a Planned job with no wind saved", async () => {
    await page.goto(`/jobs/${job.id}`);
    await expect(currentStep(page)).toHaveText(/Planned/);
  });

  const dialog = page.getByRole("dialog", { name: "Start job?" });

  await test.step("When I press Start job, the wind speed is asked for", async () => {
    await page.getByRole("button", { name: "Start job" }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Wind speed (mph)")).toBeFocused();
  });

  await test.step("And I type 15, then I am told it is too high and cannot confirm", async () => {
    await dialog.getByLabel("Wind speed (mph)").fill("15");
    await expect(dialog.getByText("Wind must be below 15 mph.")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Start job" })).toBeDisabled();
  });

  await test.step("When I type 14.9 and confirm", async () => {
    await dialog.getByLabel("Wind speed (mph)").fill("14.9");
    await dialog.getByRole("button", { name: "Start job" }).click();
  });

  await test.step("Then the job is In Progress with the wind saved", async () => {
    await expect(page.getByRole("status").filter({ hasText: "Job started" })).toBeVisible();
    await expect(currentStep(page)).toHaveText(/In Progress/);
    await expect(page.getByText("14.9 mph", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Mark as Completed" })).toBeEnabled();
  });
});

test("blocks Start job at a saved 15 mph and completes the job once the wind is under 15", async ({ page, api }) => {
  const job = await api.create("block", { windMph: 15 });

  await test.step("Given a Planned job with 15 mph saved", async () => {
    await page.goto(`/jobs/${job.id}`);
  });

  await test.step("Then Start job is disabled and Advance blocked explains why", async () => {
    await expect(page.getByRole("button", { name: "Start job" })).toBeDisabled();
    await expect(page.getByRole("status").filter({ hasText: "Advance blocked" })).toBeVisible();
  });

  await test.step("Given the job is started at 8 mph and the wind then rises to 15 mph", async () => {
    await api.setWind(job, 8);
    await api.advance(job);
    await api.setWind(job, 15);
    await page.reload();
    await expect(currentStep(page)).toHaveText(/In Progress/);
  });

  await test.step("Then Mark as Completed is disabled with Advance blocked", async () => {
    await expect(page.getByRole("button", { name: "Mark as Completed" })).toBeDisabled();
    await expect(page.getByRole("status").filter({ hasText: "Advance blocked" })).toBeVisible();
  });

  await test.step("Given the wind is cleared", async () => {
    await api.setWind(job, null);
    await page.reload();
  });

  const dialog = page.getByRole("dialog", { name: "Mark as Completed?" });

  await test.step("When I press Mark as Completed, 15 is refused and 14.9 completes the job", async () => {
    await page.getByRole("button", { name: "Mark as Completed" }).click();
    await dialog.getByLabel("Wind speed (mph)").fill("15");
    await expect(dialog.getByText("Wind must be below 15 mph.")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Mark as Completed" })).toBeDisabled();
    await dialog.getByLabel("Wind speed (mph)").fill("14.9");
    await dialog.getByRole("button", { name: "Mark as Completed" }).click();
  });

  await test.step("Then the job is Completed", async () => {
    await expect(page.getByRole("status").filter({ hasText: "Job completed" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Job progress" })).toContainText("Completed, done");
    await expect(page.getByRole("button", { name: "Mark as Completed" })).toHaveCount(0);
  });
});
