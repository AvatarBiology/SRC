import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  retries: 0,
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:4167",
    channel:
      process.env.SRC_BROWSER ||
      (process.platform === "win32" ? "chrome" : undefined),
    viewport: { width: 1420, height: 960 },
  },
  globalSetup: "./tests/server.ts",
});
