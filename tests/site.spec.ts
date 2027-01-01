import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("audit", async ({ page }) => {
  await page.goto("./");
  const violations = (await new AxeBuilder({ page }).analyze()).violations;
  expect(violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("en/");
  await page.locator("#theme").click();
  await expect(page.locator("body")).toHaveClass("dark");
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
test("results", async ({ page }) => {
  await page.route("https://api.github.com/**", (r) =>
    r.fulfill({
      json: [
        {
          full_name: "example/project",
          language: "Python",
          html_url: "https://github.com/example/project",
          created_at: "2020-01-01",
        },
      ],
    }),
  );
  await page.route("https://dev.to/**", (r) => r.fulfill({ status: 429 }));
  await page.goto("./");
  await page.fill("#q", "@example");
  await page.click(".primary");
  await expect(page.locator("#list")).toContainText("Python");
  await page.click("#network");
  await expect(page.locator("canvas").first()).toBeVisible();
  await page.locator("#results summary").click();
  await page.fill("textarea", "Python Java");
  await expect(page.locator("#comparison")).toContainText("python → 1");
  for (const id of ["pdf", "json", "csv"])
    await Promise.all([page.waitForEvent("download"), page.click("#" + id)]);
});
test('guide',async({page})=>{
 await page.goto('./')
 await page.fill('#help','homonymes')
 await page.fill('#help','profil')
 await expect(page.locator('#found')).toContainText(/profil/i)
})
