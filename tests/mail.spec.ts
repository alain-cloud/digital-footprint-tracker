import { test, expect } from "@playwright/test";
test("email search runs once on submit and separates address and domain", async ({
  page,
}) => {
  let calls = 0;
  await page.route("https://api.xposedornot.com/**", (r) => {
    if (r.request().url().endsWith("/v1/breaches"))
      return r.fulfill({
        json: {
          exposedBreaches: [
            {
              breachID: "A",
              domain: "first.example",
              breachedDate: "2022-01-03T00:00:00+00:00",
              exposedData: ["Passwords", "Email addresses"],
            },
            {
              breachID: "B",
              domain: "second.example",
              breachedDate: "2024-02-25T00:00:00+00:00",
              exposedData: ["Bank account numbers"],
            },
            {
              breachID: "C",
              domain: "another.example",
              exposedData: ["Names"],
            },
          ],
        },
      });
    calls++;
    return r.fulfill({ json: { breaches: [["A", "B", "B"]] } });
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
  const cards = page.locator("#leaks .leak");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("second.example");
  await expect(cards.first()).toContainText("25 février 2024");
  await expect(cards.first()).toContainText("votre banque");
  await expect(cards.last()).toContainText("Mots de passe");
  await expect(cards.last()).toContainText("double authentification");
  expect(calls).toBe(1);
  await page.click("#forget");
  await expect(cards).toHaveCount(0);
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
test("missing metadata keeps the incident and does not invent a date", async ({
  page,
}) => {
  await page.route("https://api.xposedornot.com/**", (r) =>
    r.request().url().endsWith("/v1/breaches")
      ? r.fulfill({ status: 429 })
      : r.fulfill({ json: { breaches: [["Example incident"]] } }),
  );
  await page.route("https://haveibeenpwned.com/**", (r) => r.abort());
  await page.goto("./");
  await page.fill("#address", "local@example.org");
  await page.click("#begin");
  await expect(page.locator(".leak")).toContainText("Example incident");
  await expect(page.locator(".leak")).toContainText("Date inconnue");
  await expect(page.locator("#leaks")).toContainText("Catalogue indisponible");
});
