import { test, expect } from "@playwright/test";
test.skip(!process.env.LIVE, "manual smoke");
test("public search", async ({ page }) => {
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto(process.env.LIVE!);
  await page.locator("#extras summary").click();
  for (const box of await page.locator("#extras input").all())
    await box.check();
  for (const query of ["@octocat", "Smith"]) {
    await page.fill("#q", query);
    await page.click(".primary");
    await expect(page.locator("#status")).toContainText("GitHub", {
      timeout: 14000,
    });
    console.log(await page.locator("#status").textContent());
    await expect(page.locator("#list a").first()).toBeVisible();
  }
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.locator("#q")).toBeVisible();
});
