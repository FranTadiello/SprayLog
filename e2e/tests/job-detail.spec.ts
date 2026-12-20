import { expect, test } from "../fixtures";

// Agras T50: 10.5 gal tank. Rate 2 gal/acre.

test("shows 210 gal and 20 tank loads for 105 acres, with the high wind alert at 10 mph", async ({ page, api }) => {
  const job = await api.create("detail 105", { droneModel: "T50", applicationRate: 2, areaAcres: 105, windMph: 10 });

  await test.step("Given a job of 105 acres at 2 gal/acre with an Agras T50 and 10 mph wind", async () => {
    await page.goto(`/jobs/${job.id}`);
    await expect(page.getByRole("heading", { name: job.fieldName })).toBeVisible();
  });

  await test.step("Then the totals are 210 gal in 20 tank loads", async () => {
    await expect(page.getByText("210.00", { exact: true })).toBeVisible();
    await expect(page.getByText("210.00 gal ÷ 10.5 gal per load, rounded up to 20 loads")).toBeVisible();
  });

  await test.step("And the high wind alert is shown", async () => {
    await expect(page.getByRole("status").filter({ hasText: "High wind, drift risk" })).toBeVisible();
  });
});

test("rounds 106 acres up to 212 gal and 21 tank loads, with no alert at 9.9 mph", async ({ page, api }) => {
  const job = await api.create("detail 106", { droneModel: "T50", applicationRate: 2, areaAcres: 106, windMph: 9.9 });

  await test.step("Given a job of 106 acres at 2 gal/acre with an Agras T50 and 9.9 mph wind", async () => {
    await page.goto(`/jobs/${job.id}`);
    await expect(page.getByRole("heading", { name: job.fieldName })).toBeVisible();
  });

  await test.step("Then the totals are 212 gal in 21 tank loads", async () => {
    await expect(page.getByText("212.00", { exact: true })).toBeVisible();
    await expect(page.getByText("212.00 gal ÷ 10.5 gal per load, rounded up to 21 loads")).toBeVisible();
  });

  await test.step("And no wind alert is shown", async () => {
    await expect(page.getByText("High wind, drift risk")).toHaveCount(0);
    await expect(page.getByText("Advance blocked")).toHaveCount(0);
  });
});
