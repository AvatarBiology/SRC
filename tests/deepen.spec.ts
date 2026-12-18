import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const click = (p: Page, name: string) =>
  p
    .getByRole("button", { name, exact: true })
    .filter({ visible: true })
    .first()
    .click();
async function demo(p: Page, offline = false) {
  if (offline) await p.context().setOffline(true);
  await p.goto(offline ? pathToFileURL(resolve("SRC-Studio.html")).href : "/");
  await p.getByRole("button", { name: /校園鋪面/ }).click();
}
async function download(p: Page, name: string) {
  const wait = p.waitForEvent("download");
  await click(p, name);
  return {
    name: "demo.json",
    mimeType: "application/json",
    buffer: readFileSync(await (await wait).path()),
  };
}
async function drill(p: Page) {
  await click(p, "看例子，試一題");
  await click(p, "觀念診斷與獨立練習");
}
const fits = async (p: Page) =>
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(p.viewportSize()!.width);
test("混淆因素換題、自評分享及教師兩輪實作與加密還原", async ({
  page: p,
  browser,
}, info) => {
  test.setTimeout(48000);
  await demo(p);
  await click(p, "方法設計");
  await drill(p);
  await click(p, "換個例子試試");
  await p.locator(".drill .answerRow").first().click();
  await expect(p.locator(".drill")).toContainText("窗光差異仍在");
  await expect(p.getByText("挑戰獨立題")).toHaveCount(0);
  await p
    .locator(".study")
    .screenshot({ path: info.outputPath("diagnose.png") });
  await p.locator(".drill .answerRow").last().click();
  await click(p, "挑戰獨立題");
  await expect(p.getByText("對照判準")).toBeDisabled();
  await expect(p.locator(".drill")).not.toContainText("時段和地點同時改變");
  await p.getByLabel("我的判斷與理由").fill("尚未公開的試答");
  await click(p, "對照判準");
  await click(p, "需要再練");
  await expect(p.locator(".drill")).toContainText("已記下");
  await click(p, "成果發表");
  await click(p, "送審回饋");
  await p.getByText("準備送審檔").click();
  await p.getByLabel("老師分配的代號").fill("A03");
  await expect(p.getByLabel("附上觀念練習摘要")).not.toBeChecked();
  await p.getByLabel("附上觀念練習摘要").check();
  await click(p, "預覽送審內容");
  const file = await download(p, "確認下載送審檔");
  expect(file.buffer.toString()).not.toContain("尚未公開的試答");
  expect(file.buffer.toString()).toContain("混淆因素 · 需要再練");
  const t = await browser.newPage();
  await t.goto("/");
  await click(t, "教師工作台");
  const pw = "only for test demo 123";
  await t.getByLabel("工作台密碼").fill(pw);
  await t.getByLabel("再次輸入密碼").fill(pw);
  await click(t, "建立教師空間");
  await click(t, "建立班級");
  await t.getByLabel("班級名稱").fill("自主探究試教");
  await t.getByLabel("學生或小組代號").fill("A03 A04");
  await click(t, "儲存班級");
  await t.getByLabel("匯入學生送審檔").setInputFiles(file);
  await click(t, "確認匯入本班");
  await t.locator("summary").filter({ hasText: "1 項待練習" }).click();
  await click(t, "混淆因素 · 1");
  await expect(t.getByLabel("試教觀念")).toHaveValue("confound");
  await t.getByText("記錄一次觀察").click();
  for (const [r, sec, n, level] of [
    ["初次", "80", "3", "提示後能說明"],
    ["再試", "30", "0", "能獨立說明"],
  ]) {
    await t.getByLabel("找到欄位秒數").fill(sec);
    await t.getByLabel("重複講解次數").fill(n);
    await t.getByLabel("換題後的表現").selectOption(level);
    await click(t, "儲存" + r + "觀察");
    await expect(t.locator(".pilot")).toContainText(sec + " 秒");
  }
  await expect(t.locator(".pilot .aggregate")).toHaveCount(2);
  await t.getByText("記錄一次觀察").click();
  await t.locator(".pilot").screenshot({ path: info.outputPath("trial.png") });
  await click(t, "管理名單");
  await t.getByLabel("班級名稱").fill("更名後");
  await click(t, "儲存班級");
  const backup = await download(t, "下載加密備份");
  expect(backup.buffer.toString()).not.toContain("confound");
  await t.close();
  await p.setViewportSize({ width: 360, height: 800 });
  await p.context().setOffline(true);
  await p.goto(pathToFileURL(resolve("SRC-Studio.html")).href);
  await click(p, "開啟導覽");
  await click(p, "教師工作台");
  await p.getByLabel("從班級備份還原").setInputFiles(backup);
  await p.getByLabel("工作台密碼").fill(pw);
  await click(p, "解密並還原");
  await p.locator(".pilot > summary").click();
  await expect(p.locator(".pilot .aggregate")).toHaveCount(2);
  await p.getByText("15 分鐘試教流程與追問").click();
  await fits(p);
});
test("手機離線獨立題暫存、換題與改寫後重評", async ({ page: p }, info) => {
  await p.setViewportSize({ width: 360, height: 820 });
  await demo(p, true);
  await click(p, "5 分析詮釋");
  await drill(p);
  await p.getByLabel("換觀念").selectOption("pvalue");
  await click(p, "換個例子試試");
  await p.locator(".drill .answerRow").last().click();
  await click(p, "挑戰獨立題");
  await p.getByLabel("我的判斷與理由").fill("區間含零，不一定相同。");
  await click(p, "對照判準");
  await click(p, "能說明理由");
  await fits(p);
  await p
    .locator(".study")
    .screenshot({ path: info.outputPath("transfer-mobile.png") });
  await p.getByLabel("換觀念").selectOption("pairs");
  await expect(p.locator(".drill")).not.toContainText("區間含零");
  await p.getByLabel("換觀念").selectOption("pvalue");
  await expect(p.getByLabel("我的判斷與理由")).toHaveValue(
    "區間含零，不一定相同。",
  );
  await p.getByLabel("我的判斷與理由").fill("修改後");
  await expect(p.getByText("能說明理由", { exact: true })).toHaveCount(0);
  await expect(p.getByText("對照判準")).toBeEnabled();
});
async function load(p: Page, s: string, mode = "分組") {
  await click(p, "貼上資料");
  await p.getByLabel("貼上試算表範圍").fill(s);
  await click(p, "解析資料");
  await click(p, mode);
}
async function confirmTest(p: Page) {
  await p.locator(".inference > summary").click();
  const boxes = p.locator(".inference input");
  await boxes.first().check();
  await expect(p.locator(".methodResult")).toHaveCount(0);
  await boxes.nth(1).check();
}
async function guide(p: Page, goal: string, unit: string) {
  await p.getByText("統計方法選擇指南").click();
  await p.getByLabel("研究目的").first().selectOption(goal);
  await p.getByLabel("結果變項的尺度").selectOption("有序等級");
  await p.getByLabel("分析單位之間的關係").selectOption(unit);
}
test("三組依尺度只顯示一個適用工具，變更後不沿用舊的檢定", async ({
  page: p,
}, info) => {
  await demo(p);
  await click(p, "分析詮釋");
  await load(p, "組,值\n甲,1\n甲,2\n甲,3\n乙,4\n乙,5\n乙,6\n丙,7\n丙,8\n丙,9");
  await confirmTest(p);
  await expect(p.locator(".methodResult")).toContainText("F(2, 4) = 23.143");
  await p
    .locator(".inference")
    .screenshot({ path: info.outputPath("anova.png") });
  await p.locator(".inference input").last().check();
  await guide(p, "比較三組以上", "各筆來自獨立對象");
  await expect(p.locator(".inference")).toHaveCount(1);
  await expect(p.locator(".inference")).not.toContainText("ANOVA");
  await confirmTest(p);
  await expect(p.locator(".methodResult")).toContainText("Kruskal");
  await expect(p.locator(".inference input").last()).not.toBeChecked();
  await p.locator(".inference input").last().check();
  await p.getByLabel("這份資料的來源與觀察").fill("等級資料");
  await click(p, "存入研究日誌");
  await click(p, "研究紀錄");
  const raw = await p
    .getByLabel("原始資料、觀察與紀錄位置")
    .first()
    .inputValue();
  expect(raw).toContain("Kruskal");
  expect(raw).not.toMatch(/ANOVA|標準差|平均 /);
});
test("離線有序等級比較、符號檢定與群聚攔截", async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 800 });
  await demo(p, true);
  await click(p, "5 分析詮釋");
  await guide(p, "比較兩組", "各筆來自獨立對象");
  await load(p, "組,值\n1,1\n1,1\n2,2\n2,2\n1,3\n2,4");
  await confirmTest(p);
  await expect(p.locator(".methodResult")).toContainText("Mann");
  await fits(p);
  await p.getByLabel("分析單位之間的關係").selectOption("同一對象前後或成對");
  await click(p, "散布");
  await confirmTest(p);
  await expect(p.locator(".methodResult")).toContainText("持平 4");
  await p.getByLabel("分析單位之間的關係").selectOption("同一對象多次或有群聚");
  await expect(p.locator(".methodResult")).toHaveCount(0);
  await expect(p.locator(".inference input")).toHaveCount(0);
  await fits(p);
});
test("同一範例按鈕跟隨選法，練習數值不會存成研究證據", async ({ page: p }) => {
  await demo(p);
  await click(p, "分析詮釋");
  await guide(p, "比較三組以上", "各筆來自獨立對象");
  await click(p, "試用範例");
  await confirmTest(p);
  await expect(p.locator(".methodResult")).toContainText("Kruskal");
  await expect(p.getByText("存入研究日誌")).toHaveCount(0);
  await p.getByLabel("結果變項的尺度").selectOption("連續數值");
  await expect(p.locator(".lab")).toContainText("設定已改變");
  await click(p, "試用範例");
  await confirmTest(p);
  await expect(p.locator(".methodResult")).toContainText("Welch");
  await expect(p.locator(".inference input")).toHaveCount(2);
});
