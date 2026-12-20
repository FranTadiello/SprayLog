import { expect, test } from "../fixtures";

test("creates a job through the form and finds it in the list as Planned", async ({ page, api }) => {
  const fieldName = `E2E create ${Date.now()}`;
  api.cleanUpByName(fieldName);

  await test.step("Given I am on the New job form", async () => {
    await page.goto("/");
    await page.getByRole("link", { name: "New job" }).click();
    await expect(page.getByRole("heading", { name: "New job" })).toBeVisible();
  });

  await test.step("When I fill in the job and save it", async () => {
    await page.getByLabel("Field name").fill(fieldName);
    await page.getByRole("combobox", { name: "Crop" }).selectOption("Corn");
    await page.getByLabel("Product name").fill("E2E fungicide");
    await page.getByLabel("Application rate (gal/acre)").fill("2");
    await page.getByLabel("Area (acres)").fill("30");
    await page.getByRole("combobox", { name: "Drone model" }).selectOption({ label: "Agras T50" });
    await page.getByLabel("Pilot name").fill("E2E Pilot");
    await page.getByLabel("Scheduled date").fill("2026-12-30");
    await page.getByRole("button", { name: "Save job" }).click();
  });

  await test.step("Then I see the confirmation and the job in the list as Planned", async () => {
    await expect(page.getByRole("status").filter({ hasText: "Job saved" })).toBeVisible();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("link", { name: new RegExp(`^${fieldName}, Planned,`) })).toBeVisible();
  });
});
