import { expect, test } from "../fixtures";

test("cancelling the delete keeps the job; confirming removes it and its address shows not found", async ({
  page,
  api,
}) => {
  const job = await api.create("delete");
  const dialog = page.getByRole("dialog", { name: `Delete ${job.fieldName}?` });
  const card = page.getByRole("link", { name: new RegExp(`^${job.fieldName},`) });

  await test.step("Given a job and its detail page", async () => {
    await page.goto(`/jobs/${job.id}`);
    await expect(page.getByRole("heading", { name: job.fieldName })).toBeVisible();
  });

  await test.step("When I ask to delete it and then cancel", async () => {
    await page.getByRole("button", { name: "Delete job" }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
  });

  await test.step("Then the job is still there and in the list", async () => {
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("heading", { name: job.fieldName })).toBeVisible();
    await page.goto("/");
    await expect(card).toBeVisible();
  });

  await test.step("When I delete it and confirm", async () => {
    await card.click();
    await page.getByRole("button", { name: "Delete job" }).click();
    await dialog.getByRole("button", { name: "Delete job" }).click();
  });

  await test.step("Then it leaves the list", async () => {
    await expect(page.getByRole("status").filter({ hasText: "Job deleted" })).toBeVisible();
    await expect(page).toHaveURL("/");
    await expect(card).toHaveCount(0);
  });

  await test.step("And its old address shows not found", async () => {
    await page.goto(`/jobs/${job.id}`);
    await expect(page.getByRole("heading", { name: "Job not found" })).toBeVisible();
  });
});
