import { test, expect, type Page } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first();
const sample = async (p: Page) => {
  await p.goto("/");
  await p.getByRole("button", { name: /校園鋪面/ }).click();
};
test("改題與方法比對，日誌只連結符合條件的版本，重開仍可查回", async ({
  page: p,
}, info) => {
  await sample(p);
  await p.getByText("對照改題前後").click();
  await button(p, "保留這版問題").click();
  await expect(button(p, "保留這版問題")).toBeDisabled();
  await p
    .getByLabel("我想研究的問題")
    .fill("中午操場的地表溫度與鋪面有什麼關係？");
  await p.getByLabel("觀察指標與單位").fill("表面溫度（攝氏度）");
  await expect(p.locator(".draftDiff").first()).toContainText("中午操場");
  await p
    .locator(".diagnosis")
    .screenshot({ path: info.outputPath("phase-topic.png") });
  await button(p, "方法設計").click();
  await p.getByText("這個方法能回答我的問題嗎？").click();
  await button(p, "調整對應規劃 ↓").click();
  await expect(p.locator("#method0_1")).toBeFocused();
  for (const [i, t] of [
    "操場午間",
    "每天午間，攝氏度",
    "記錄日照",
    "比較相關",
  ].entries())
    await p.locator("#method0_" + i).fill(t);
  await p.getByText("保留與比較研究設計").click();
  await button(p, "保留這版設計").click();
  await p.getByLabel(/我已與指導老師/).check();
  await button(p, "研究紀錄").click();
  await button(p, "新增紀錄").click();
  await p.getByLabel("今天的目的與工作").fill("核對鋪面");
  await expect(
    p.locator("summary").filter({ hasText: "設計第 1 版" }),
  ).toHaveCount(1);
  await button(p, "方法設計").click();
  await p.locator("#method0_1").fill("新增晚間時間點");
  await expect(p.getByLabel(/我已與指導老師/)).not.toBeChecked();
  await button(p, "研究紀錄").click();
  await p.locator("summary").filter({ hasText: "設計已變動" }).click();
  await expect(p.locator(".draftDiff")).toContainText("每天午間");
  await expect(p.locator(".draftDiff")).toContainText("新增晚間");
  await p
    .locator(".box")
    .filter({ hasText: "建立紀錄時的設計" })
    .locator(".versions")
    .first()
    .screenshot({ path: info.outputPath("phase-plan.png") });
  await button(p, "新增紀錄").click();
  await expect(
    p.locator("summary").filter({ hasText: "設計第 1 版" }),
  ).toHaveCount(0);
  await expect(p.getByText("已儲存於本機")).toBeVisible();
  await p.reload();
  await p.locator(".projectOpen").first().click();
  await p.locator(".logChoice").filter({ hasText: "核對鋪面" }).click();
  await expect(
    p.locator("summary").filter({ hasText: "設計已變動" }),
  ).toBeVisible();
});
test("引導題保留題目提示與回答，依研究方法分開存放", async ({ page: p }) => {
  await sample(p);
  await button(p, "方法設計").click();
  await p.getByRole("button", { name: /換個角度/ }).click();
  const text = await p.locator(".coachtext").innerText();
  await button(p, "給我一個提示").click();
  const hint = await p.locator(".mentorHint").first().innerText();
  await p.getByLabel("我的思考").fill("這是觀察草稿");
  await p.getByLabel("研究方法", { exact: true }).selectOption("工程設計");
  await expect(p.getByLabel("我的思考")).toHaveValue("");
  await p.getByLabel("研究方法", { exact: true }).selectOption("觀察研究");
  await expect(p.getByLabel("我的思考")).toHaveValue("這是觀察草稿");
  await expect(p.locator(".coachtext")).toHaveText(text);
  await button(p, "給我一個提示").click();
  await expect(p.locator(".mentorHint").first()).toHaveText(hint);
});
test("手機日誌延續與搜尋，追問跟著正在編輯的紀錄", async ({
  page: p,
}, info) => {
  await p.setViewportSize({ width: 375, height: 840 });
  await sample(p);
  await button(p, "4 研究紀錄").click();
  await button(p, "新增紀錄").click();
  await p.getByLabel("今天的目的與工作").fill("比較日照條件");
  await p.locator(".goTask").click();
  await expect(p.locator("#log-raw")).toBeFocused();
  await p.getByLabel("我的思考").fill("這是第一筆的提問草稿");
  await p.getByLabel("我的貢獻與下次調整").fill("核對時段");
  await p.getByText("延續到下一筆").click();
  await button(p, "複製下次調整為新紀錄目的").click();
  await expect(p.locator("#log-goal")).toHaveValue("核對時段");
  await expect(p.getByLabel("我的思考")).toHaveValue("");
  await expect(p.locator(".coachtext")).toContainText("核對時段");
  await p.getByLabel("搜尋日誌").fill("比較日照");
  await expect(p.locator(".logChoice")).toHaveCount(1);
  await p.locator(".logChoice").click();
  await expect(p.getByLabel("我的思考")).toHaveValue("這是第一筆的提問草稿");
  await expect(p.locator("#log-raw")).toBeFocused();
  await p.getByLabel("搜尋日誌").press("ControlOrMeta+a");
  await p.getByLabel("搜尋日誌").press("Backspace");
  await expect(p.locator(".logChoice")).toHaveCount(2);
  await p.getByLabel("只看有空欄的紀錄").check();
  await p
    .locator("#journal-new")
    .evaluate((el) => el.scrollIntoView({ block: "start" }));
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await p.screenshot({ path: info.outputPath("phase-journal.png") });
});
test("一般版網頁和離線包不含互動原型與模型下載", async () => {
  const paths = readdirSync("dist/assets").map((v) => "dist/assets/" + v);
  for (const f of [...paths, "SRC-Studio.html", "dist/index.html"]) {
    const source = readFileSync(f, "utf8");
    expect(
      /wllama|Qwen2\.5|本機 AI ·|確認片段並生成追問|\.gguf/i.test(f + source),
    ).toBe(false);
  }
});
