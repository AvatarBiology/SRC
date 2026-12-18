// Optional integration check. No account selection or access to Drive.
import { chromium } from "playwright";
import { preview } from "vite";
const server = await preview();
let browser;
try {
  browser = await chromium.launch({
    channel: process.platform === "win32" ? "chrome" : undefined,
  });
  const page = await browser.newPage();
  page.on("console", (msg) => {
    if (/origin is not allowed/i.test(msg.text()))
      console.log("Google rejected the preview origin");
    if (/client ID was not found/i.test(msg.text()))
      console.log("Google rejected the client ID");
    if (/content security policy/i.test(msg.text())) console.log("CSP warning");
  });
  page.on("requestfailed", (r) => {
    if (r.url().startsWith("https://accounts.google.com/"))
      console.log("Google SDK network:", r.failure()?.errorText);
  });
  page.on("response", (r) => {
    if (r.url().startsWith("https://accounts.google.com/"))
      console.log(new URL(r.url()).pathname, r.status());
  });
  await page.goto("http://localhost:5173");
  await page.getByLabel("管理雲端備份").click();
  await page.getByText("載入 Google 登入").click({ timeout: 5000 });
  await page
    .frameLocator(".signin iframe")
    .getByRole("button")
    .waitFor({ state: "visible", timeout: 12000 });
  console.log(
    "Google sign-in button rendered. Stopping before authentication.",
  );
} finally {
  await browser?.close();
  await server.close();
}
