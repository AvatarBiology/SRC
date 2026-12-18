import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test("教師副本、回報最小化、準備清單與答辯", async ({ page: p }) => {
  await p.goto("/");
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("科展 · 檢查反證");
  await expect(p.locator(".tree")).toContainText("反證 · 1");
  await click("回報測試問題");
  await p.getByLabel("操作步驟與實際現象").fill("測試演練");
  const pending = p.waitForEvent("download");
  await click("下載回報檔");
  const raw = readFileSync(await (await pending).path(), "utf8");
  expect(raw).toContain("分析詮釋");
  expect(raw).not.toMatch(/水泥|鋪面|氣溫|溫差/);
  await p.keyboard.press("Escape");
  await click("成果發表");
  await p.getByText(/參賽準備清單 ·/).click();
  await p.getByLabel("下一次修訂的具體行動").fill("查核反證");
  const t = p.waitForEvent("download");
  await click("下載準備清單");
  expect(readFileSync(await (await t).path(), "utf8")).toContain("查核反證");
  await click("前往口試練習 →");
  await expect(p.locator("#defense")).toBeVisible();
});
test("手機一鍵小論文演練", async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 800 });
  await p.goto("/");
  await p.getByRole("button", { name: "小論文 · 比較文獻" }).click();
  await expect(p.locator("#matrix")).toContainText("限時");
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
