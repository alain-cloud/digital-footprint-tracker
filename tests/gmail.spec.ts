import { test, expect } from "@playwright/test";
for (const denied of [false, true])
  test(
    denied ? "Gmail refusal" : "Gmail metadata, paging and clearing",
    async ({ page }) => {
      const requests: string[] = [];
      await page.route("**/gmail/", async (route) => {
        const res = await route.fetch();
        const html = (await res.text()).replace(
          /data-client(="[^"]*")?/,
          'data-client="mock.apps.googleusercontent.com"',
        );
        await route.fulfill({ response: res, body: html });
      });
      await page.route("https://accounts.google.com/gsi/client", (route) =>
        route.fulfill({
          contentType: "text/javascript",
          body: `window.google={accounts:{oauth2:{initTokenClient(o){if(o.scope!=='https://www.googleapis.com/auth/gmail.metadata'||o.include_granted_scopes!==false)throw Error();return {requestAccessToken(){o.callback(${denied ? "{error:'access_denied'}" : "{scope:o.scope,access_token:'test-only'}"})}}}}}}`,
        }),
      );
      await page.route("https://gmail.googleapis.com/**", (r) => {
        const req = r.request(),
          url = new URL(req.url());
        requests.push(url.pathname);
        expect(req.headers().authorization).toBe("Bearer test-only");
        expect(req.method()).toBe("GET");
        if (url.pathname.endsWith("/profile"))
          return r.fulfill({ json: { emailAddress: "test@example.org" } });
        if (url.pathname.endsWith("/messages"))
          return r.fulfill({
            json: url.searchParams.has("pageToken")
              ? { messages: [{ id: "2" }] }
              : { messages: [{ id: "1" }], nextPageToken: "next" },
          });
        expect(url.searchParams.get("format")).toBe("metadata");
        expect(url.searchParams.getAll("metadataHeaders")).toEqual([
          "From",
          "Subject",
          "Date",
        ]);
        return r.fulfill({
          json: {
            labelIds: url.pathname.endsWith("2") ? ["SENT"] : ["INBOX"],
            payload: {
              headers: [
                { name: "From", value: "no-reply@spotify.com" },
                { name: "Subject", value: "Welcome to Spotify" },
              ],
            },
          },
        });
      });
      await page.goto("gmail/");
      await page.locator("#connect").click({ timeout: 4000 });
      if (denied) {
        await expect(page.locator("#state")).toContainText(
          "Autorisation Gmail manquante",
        );
        expect(requests).toHaveLength(0);
        return;
      }
      await expect(page.locator("#state")).toContainText("Analyse terminée");
      await expect(page.locator("#foundAccounts")).toContainText("Spotify");
      await expect(page.locator("#foundAccounts")).toContainText("1 message");
      expect(requests).toHaveLength(5);
      await page.click("#wipe");
      await expect(page.locator("#foundAccounts")).toBeEmpty();
    },
  );
