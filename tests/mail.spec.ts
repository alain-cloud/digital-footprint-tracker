import { test, expect } from "@playwright/test";
test("email search runs once on submit and separates address and domain", async ({
  page,
}) => {
  let calls = 0;
  await page.route("https://api.xposedornot.com/**", (r) => {
    calls++;
    return r.fulfill({ json: { breaches: [["A", "B"]] } });
  });
  await page.route("https://haveibeenpwned.com/**", (r) =>
    r.fulfill({
      json: [
        {
          Domain: "demo.org",
          Title: "Incident",
          BreachDate: "2022-01-01",
          IsVerified: true,
          IsFabricated: false,
        },
      ],
    }),
  );
  await page.goto("./");
  await page.fill("#q", "local@demo.org");
  await expect(page.locator("#emailnotice")).toBeVisible();
  expect(calls).toBe(0);
  await page.press("#q", "Enter");
  await expect(page.locator("#mailstatus")).toContainText("2");
  await expect(page.locator("#incidents")).toContainText("2022");
  await expect(page.locator("#score")).toHaveText("40–100");
  expect(calls).toBe(1);
  await page.click("#forget");
  await expect(page.locator("#report")).toBeHidden();
  await expect(page.locator("#address")).toHaveValue("");
});
test("unavailable is not a clean result", async ({ page }) => {
  await page.route("https://api.xposedornot.com/**", (r) =>
    r.fulfill({ status: 429 }),
  );
  await page.route("https://haveibeenpwned.com/**", (r) => r.abort());
  await page.goto("./");
  await page.fill("#address", "local@example.org");
  await page.click("#begin");
  await expect(page.locator("#mailstatus")).toContainText("Quota");
  await expect(page.locator("#score")).toHaveText("0–100");
});
