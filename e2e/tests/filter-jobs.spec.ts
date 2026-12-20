import { expect, test } from "../fixtures";

// Reads the seed only.
test("filters the list by Completed and shows the empty message when a search matches nothing", async ({ page }) => {
  const cards = page.getByRole("link", { name: /, (Planned|In Progress|Completed),/ });

  await test.step("Given the list with the six sample jobs", async () => {
    await page.goto("/");
    await expect(cards).toHaveCount(6);
  });

  await test.step("When I filter by Completed", async () => {
    await page.getByLabel("Status").selectOption({ label: "Completed (2)" });
  });

  await test.step("Then only Creek Side and South Field are shown", async () => {
    await expect(cards).toHaveCount(2);
    await expect(page.getByRole("link", { name: /^Creek Side, Completed,/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /^South Field, Completed,/ })).toBeVisible();
  });

  await test.step("When I clear the filter and search for something that does not exist", async () => {
    await page.getByRole("button", { name: "Clear filters" }).first().click();
    await expect(cards).toHaveCount(6);
    await page.getByLabel("Search jobs").fill("zzz no such job");
  });

  await test.step("Then I am told that no job matches", async () => {
    await expect(page.getByRole("heading", { name: "No jobs match your filters" })).toBeVisible();
    await expect(cards).toHaveCount(0);
  });
});
