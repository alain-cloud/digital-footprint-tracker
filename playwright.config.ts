import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  webServer: {
    command:
      "ASTRO_TELEMETRY_DISABLED=1 node_modules/.bin/astro preview --no-background --ignore-lock --port 4327 --host 127.0.0.1",
    port: 4327,
  },
  use: { baseURL: "http://127.0.0.1:4327/digital-footprint-tracker/" },
});
