import { expect, test } from "../fixtures";

// Reads the seed only.
test("the header Back button returns to the list with the In Progress filter still applied", async ({ page }) => {
  const cards = page.getByRole("link", { name: /, (Planned|In Progress|Completed),/ });

  await test.step("Given the list filtered by In Progress", async () => {
    await page.goto("/");
    await page.getByLabel("Status").selectOption({ label: "In Progress (2)" });
    await expect(cards).toHaveCount(2);
  });

  await test.step("When I open Hilltop Pasture and press Back", async () => {
    await page.getByRole("link", { name: /^Hilltop Pasture, In Progress,/ }).click();
    await expect(page.getByRole("heading", { name: "Hilltop Pasture" })).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
  });

  await test.step("Then the list still shows only the In Progress jobs", async () => {
    await expect(page).toHaveURL(/[?&]status=IN_PROGRESS/);
    await expect(page.getByLabel("Status")).toHaveValue("IN_PROGRESS");
    await expect(cards).toHaveCount(2);
    await expect(page.getByRole("link", { name: /, In Progress,/ })).toHaveCount(2);
  });
});
