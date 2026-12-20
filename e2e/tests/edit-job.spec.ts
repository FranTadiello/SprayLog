import { expect, test } from "../fixtures";

test("edits the pilot name of a Planned job and keeps its status", async ({ page, api }) => {
  const job = await api.create("edit");
  const newPilot = `E2E Pilot ${Date.now()}`;

  await test.step("Given a Planned job and its detail page", async () => {
    await page.goto(`/jobs/${job.id}`);
    await expect(page.getByRole("heading", { name: job.fieldName })).toBeVisible();
  });

  await test.step("When I press Edit, change the pilot name and save", async () => {
    await page.getByRole("link", { name: "Edit" }).click();
    await page.getByLabel("Pilot name").fill(newPilot);
    await page.getByRole("button", { name: "Save changes" }).click();
  });

  await test.step("Then I see the confirmation, the new pilot name and the same status", async () => {
    await expect(page.getByRole("status").filter({ hasText: "Job updated" })).toBeVisible();
    await expect(page.getByRole("heading", { name: job.fieldName })).toBeVisible();
    await expect(page.getByText(newPilot, { exact: true })).toBeVisible();
    await expect(page.getByRole("list", { name: "Job progress" }).locator('[aria-current="step"]')).toHaveText(
      /Planned/,
    );
  });
});
