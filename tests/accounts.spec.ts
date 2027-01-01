import { test, expect } from "@playwright/test";
test("private account detection from EML and MBOX", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (req) => requests.push(req.url()));
  await page.goto(process.env.ACCOUNTS_URL || "./");
  await page.fill("#localAddress", "demo@example.org");
  const mail = (subject: string, to = "demo@example.org") =>
    "From: Service <info@news.spotify.com>\r\nTo: Me <" +
    to +
    ">\r\nSubject: " +
    subject +
    "\r\nDate: Tue, 02 Jan 2024 12:00:00 GMT\r\n\r\nprivate-body\r\n";
  const mbox = [
    mail("Your subscription"),
    mail("New login", "other@example.org"),
    mail("Weekly news"),
  ]
    .map((x) => "From service Tue Jan 02 12:00:00 2024\n" + x)
    .join("");
  await page.setInputFiles("#mailfiles", [
    {
      name: "one.eml",
      mimeType: "message/rfc822",
      buffer: Buffer.from(mail("=?UTF-8?Q?Bienvenue_chez_Spotify?=")),
    },
    {
      name: "export.mbox",
      mimeType: "application/mbox",
      buffer: Buffer.from(mbox),
    },
  ]);
  const result = page.locator("#accounts .account");
  await expect(result).toHaveCount(1);
  await expect(result).toContainText("Spotify");
  await expect(result).toContainText("2 message");
  await expect(result).toContainText("2024-01-02");
  await expect(result.locator("a")).toHaveAttribute(
    "href",
    /^https:\/\/[^/]*spotify\.com\//,
  );
  expect(
    requests.some((url) =>
      /xposedornot|haveibeenpwned|spotify|private-body|demo(@|%40)/i.test(url),
    ),
  ).toBe(false);
  await page.fill("#localAddress", "other@example.org");
  await expect(result).toHaveCount(0);
  await page.click("#inventory summary");
  await page.fill("#lookup", "GitHub");
  await expect(page.locator("#manualSites")).toContainText("GitHub");
  await page.click("#clearAccounts");
  await expect(page.locator("#manualSites")).toBeEmpty();
});
