import { expect, test } from "../fixtures";

test("a Completed job cannot be edited or advanced, but can be deleted", async ({ page, api }) => {
  const job = await api.create("completed", { windMph: 8 });
  await api.advance(job);
  await api.advance(job);

  await test.step("Given a Completed job", async () => {
    await page.goto(`/jobs/${job.id}`);
    await expect(page.getByRole("list", { name: "Job progress" })).toContainText("Completed, done");
  });

  await test.step("Then it has no Edit and no advance button", async () => {
    await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Start job" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Mark as Completed" })).toHaveCount(0);
  });

  await test.step("When I delete it and confirm", async () => {
    await page.getByRole("button", { name: "Delete job" }).click();
    await page
      .getByRole("dialog", { name: `Delete ${job.fieldName}?` })
      .getByRole("button", { name: "Delete job" })
      .click();
  });

  await test.step("Then it is gone and I am back in the list", async () => {
    await expect(page.getByRole("status").filter({ hasText: "Job deleted" })).toBeVisible();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("link", { name: new RegExp(`^${job.fieldName},`) })).toHaveCount(0);
  });
});
