import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test("評審反證與歷程摘錄只含勾選的內容", async ({ page: p }) => {
  await p.goto("/");
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("科展 · 檢查反證");
  await click("成果發表");
  await p.getByText("全國科展 · 評審前演練").click();
  await expect(p.getByText(/任選一張海報圖表/)).toBeVisible();
  await click("口試練習");
  await click("反證");
  await p.getByLabel("我的回答", { exact: true }).fill("需要核對日誌");
  await expect(p.locator("#defense .mentorHint")).toContainText(
    /其他解釋|保留這筆反證|重新核對/,
  );
  await p.getByLabel("回應追問", { exact: true }).fill("補充反例<em>不同</em>");
  await click("再追問一次（選練）");
  await expect(p.locator("#defense")).toContainText("一個適用和一個不適用");
  await expect(
    p.getByRole("button", { name: "保存這輪並重新練習" }),
  ).toBeDisabled();
  await p.getByLabel("補充答辯").fill("只適用於晴天");
  await click("下一題");
  await click("上一題");
  await expect(p.getByLabel("補充答辯")).toHaveValue("只適用於晴天");
  await click("保存這輪並重新練習");
  await click("學習回顧");
  await p.getByText("製作研究歷程摘錄").click();
  await expect(
    p.getByRole("button", { name: "下載可列印摘錄" }),
  ).toBeDisabled();
  await p.getByLabel("收錄最近一次完整答辯").check();
  const d = p.waitForEvent("download");
  await click("下載可列印摘錄");
  const html = readFileSync(await (await d).path(), "utf8");
  expect(html).toContain("補充反例&lt;em&gt;");
  expect(html).toContain("只適用於晴天");
  expect(html).not.toContain("<h2>研究問題");
});
