import { expect, test } from "../fixtures";

const REQUIRED_FIELDS: [label: string, message: string][] = [
  ["Field name", "Field name is required."],
  ["Crop", "Select a crop."],
  ["Product name", "Product name is required."],
  ["Application rate", "Enter a number greater than 0, up to 10."],
  ["Area", "Enter a number greater than 0, up to 2,000."],
  ["Drone model", "Select a drone model."],
  ["Pilot name", "Pilot name is required."],
  ["Scheduled date", "Select a date."],
];

test("rejects an empty form with an error summary and a negative wind with a field error", async ({ page }) => {
  await test.step("Given the New job form", async () => {
    await page.goto("/jobs/new");
    await expect(page.getByRole("heading", { name: "New job" })).toBeVisible();
  });

  const summary = page.getByRole("region", { name: /need attention/ });

  await test.step("When I save it empty", async () => {
    await page.getByRole("button", { name: "Save job" }).click();
  });

  await test.step("Then the error summary lists every required field with a link and a message", async () => {
    await expect(summary).toBeVisible();
    await expect(
      summary.getByRole("heading", { name: "8 fields need attention. Fix them and save again." }),
    ).toBeVisible();
    for (const [label, message] of REQUIRED_FIELDS) {
      await expect(summary.getByRole("link", { name: label, exact: true })).toBeVisible();
      await expect(summary.getByRole("listitem").filter({ hasText: message })).toBeVisible();
    }
  });

  await test.step("And I am still on the form, so no job was created", async () => {
    await expect(page).toHaveURL(/\/jobs\/new$/);
    await expect(page.getByRole("status").filter({ hasText: "Job saved" })).toHaveCount(0);
  });

  await test.step("When I type a wind of -1 and save again", async () => {
    await page.getByLabel("Wind speed (mph)").fill("-1");
    await page.getByRole("button", { name: "Save job" }).click();
  });

  await test.step("Then the wind field shows its error", async () => {
    await expect(page.getByLabel("Wind speed (mph)")).toHaveAttribute("aria-invalid", "true");
    await expect(summary.getByRole("listitem").filter({ hasText: "Enter a number, 0 or greater." })).toBeVisible();
    await expect(page).toHaveURL(/\/jobs\/new$/);
  });
});
