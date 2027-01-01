import { test, expect } from "@playwright/test";
import { generateKeyPairSync, sign } from "node:crypto";
test("signed challenge, local incident matching, clearing", async ({
  page,
}) => {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const key = publicKey
    .export({ format: "der", type: "spki" })
    .toString("base64");
  const email = "local@example.org";
  const requests: string[] = [];
  page.on("request", (req) => requests.push(req.url()));
  await page.route("https://dns.google/**", (r) =>
    r.fulfill({
      json: {
        Answer: [
          {
            name: "test._domainkey.example.org.",
            type: 16,
            data: "v=DKIM1; p=" + key,
          },
        ],
      },
    }),
  );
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
  await page.fill("#address", email);
  await page.click("#begin");
  const subject = await page.locator("#subject").innerText();
  const sig =
    "v=1; a=rsa-sha256; c=relaxed/relaxed; d=example.org; s=test; h=from:to:subject; bh=frcCV1k9oG9oKj3dpUqdJg1PxRT2RSN/XKdLCPjaYaY=; b=";
  const signed =
    "from:" +
    email +
    "\r\nto:" +
    email +
    "\r\nsubject:" +
    subject +
    "\r\ndkim-signature:" +
    sig;
  const body =
    "From: " +
    email +
    "\r\nTo: " +
    email +
    "\r\nSubject: " +
    subject +
    "\r\nDKIM-Signature: " +
    sig +
    sign("sha256", Buffer.from(signed), privateKey).toString("base64") +
    "\r\n\r\n";
  const send = (data: string) =>
    page.setInputFiles("#proof", {
      name: "message.eml",
      mimeType: "message/rfc822",
      buffer: Buffer.from(data),
    });
  await send(body.replace("b=", "b=XX"));
  await expect(page.locator("#mailstatus")).toContainText("impossible");
  await send(body);
  await expect(page.locator("#mailstatus")).toContainText("Envoi vérifié");
  await expect(page.locator("#score")).toHaveText("0–100");
  await page.fill("#domains", "demo.org");
  await page.click("#catalog");
  await expect(page.locator("#incidents")).toContainText("2022");
  await expect(page.locator("#score")).toHaveText("10–100");
  for (const field of (await page.locator(".factor select").all()).slice(0, 4))
    await field.selectOption("no");
  await expect(page.locator("#score")).toHaveText("10");
  await expect(page.locator("#priorities li")).toHaveCount(1);
  expect(
    requests.some(
      (url) =>
        decodeURIComponent(url).includes(email) || url.includes("demo.org"),
    ),
  ).toBeFalsy();
  await page.click("#forget");
  await expect(page.locator("#report")).toBeHidden();
  await expect(page.locator("#address")).toHaveValue("");
  await page.click("#manual");
  await expect(page.locator("#score")).toHaveText("0–100");
});
