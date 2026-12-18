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
const sample = async (p: Page) => {
  await p.goto("/");
  await p.getByRole("button", { name: /校園鋪面/ }).click();
};
test("多篇來源對照、補筆記與移除孤立對照", async ({ page: p }, info) => {
  await p.goto("/");
  await p.getByRole("button", { name: /紙本與螢幕/ }).click();
  await click(p, "文獻探究");
  for (const [title, text] of [
    ["長文理解", "以短答評量，兩組的平均表現接近。"],
    ["短文閱讀", "用限時測驗，紙本組答對率較高。"],
  ]) {
    await click(p, "新增文獻");
    await p.getByLabel("文獻名稱").first().fill(title);
    await p.getByLabel("我的閱讀筆記").first().fill(text);
  }
  await click(p, "新增對照");
  await p.getByLabel("共同討論的問題或指標").fill("閱讀理解的評量方式");
  await p.getByLabel("兩份文獻的關係").selectOption("條件不同");
  await p
    .getByLabel("判斷依據與相應頁碼")
    .fill("練習用資料。兩篇測驗題型、限時條件不同，無法只比較媒介。");
  await expect(p.locator(".matrixTable")).toContainText("紙本組");
  await click(p, "補上 長文理解 的方法");
  await expect(p.getByLabel("研究問題與方法").last()).toBeFocused();
  await p.getByLabel("研究問題與方法").last().fill("閱讀後回答開放問題");
  await p
    .locator(".learningCard")
    .screenshot({ path: info.outputPath("matrix.png") });
  await expect(p.getByText("已儲存於本機")).toBeVisible();
  await p.reload();
  await p.locator(".projectOpen").click();
  await expect(p.getByLabel("兩份文獻的關係")).toHaveValue("條件不同");
  p.once("dialog", (d) => d.accept());
  await click(p, "刪除文獻");
  await expect(p.locator(".matrixTable")).toHaveCount(0);
});
test("方法缺口、統計選法與工作台的不一致提示", async ({ page: p }, info) => {
  await sample(p);
  await click(p, "方法設計");
  await p.getByLabel("你要觀察哪些對象").fill("校園步道，在午間比較。");
  await p.locator(".auditRow").nth(1).click();
  await expect(p.getByLabel("指標的單位")).toBeFocused();
  await p.getByLabel("設計修正與理由").fill("只比較相同時段的觀察結果。");
  await p
    .locator(".learningCard")
    .screenshot({ path: info.outputPath("design.png") });
  await click(p, "分析詮釋");
  await p.getByText("統計方法選擇指南").click();
  await p
    .getByLabel("研究目的", { exact: false })
    .first()
    .selectOption("比較兩組");
  await p.getByLabel("結果變項的尺度").selectOption("連續數值");
  await p.getByLabel("分析單位之間的關係").selectOption("同一對象前後或成對");
  await p.getByLabel("配對差值的分布").selectOption("大致對稱且無明顯極端值");
  await expect(p.locator(".candidate")).toContainText("配對 t");
  await p
    .locator(".learningCard")
    .screenshot({ path: info.outputPath("strategy.png") });
  await click(p, "貼上資料");
  await p.getByLabel("貼上試算表範圍").fill("組別,溫度\n甲,25\n乙,NA");
  await click(p, "解析資料");
  await click(p, "分組");
  await expect(p.locator(".lab")).toContainText("有效組數");
  await expect(p.locator(".lab")).toContainText("未處理配對");
  await p.getByLabel("分析單位之間的關係").selectOption("各筆來自獨立對象");
  await expect(p.locator(".candidate")).toContainText("先看各組分布");
});
test("口試、活動前後對照與個別討論單下載", async ({ page: p }, info) => {
  await sample(p);
  await click(p, "成果發表");
  await click(p, "學習回顧");
  await p.getByLabel("這次做了什麼改變").fill("第一次檢視問題範圍");
  await click(p, "保存本次回顧");
  await click(p, "口試練習");
  await p.getByLabel("我的回答").fill("中午觀察了 2 種鋪面。");
  await expect(p.locator("#defense")).toContainText("分母");
  await p.getByLabel("回應追問").fill("原始筆記在第一週的日誌。");
  await p
    .locator("#defense")
    .screenshot({ path: info.outputPath("defense.png") });
  await click(p, "保存這輪並重新練習");
  await expect(p.locator(".decision")).toContainText("第一週");
  await click(p, "學習回顧");
  await expect(p.locator("#growth")).toContainText("0 → 2 / 3");
  await p
    .locator("#growth")
    .screenshot({ path: info.outputPath("growth.png") });
  await p.getByText("製作給老師的研究討論單").click();
  await p.getByLabel("我想請教老師").fill("有哪些可能的干擾因素？");
  await p.getByLabel("老師給我的建議與後續行動").fill("私人回饋");
  const pending = p.waitForEvent("download");
  await click(p, "下載討論單 TXT");
  const txt = readFileSync(await (await pending).path(), "utf8");
  expect(txt).toContain("干擾因素");
  expect(txt).not.toMatch(/第一週|私人回饋|鋪面/);
  await p.getByLabel("討論單附上研究問題").check();
  await expect(p.locator(".handout")).toContainText("鋪面");
  await expect(p.getByText("已儲存於本機")).toBeVisible();
  await p.reload();
  await p.locator(".projectOpen").click();
  await expect(p.locator("#growth")).toContainText("0 → 2 / 3");
  await expect(p.locator(".handout")).not.toContainText("鋪面");
});
test("離線單檔手機版可以完成回顧", async ({ page: p, context }, info) => {
  await context.setOffline(true);
  await p.setViewportSize({ width: 360, height: 800 });
  await p.goto(pathToFileURL(resolve("SRC-Studio.html")).href);
  await p.getByRole("button", { name: /校園鋪面/ }).click();
  for (const name of ["3 方法設計", "5 分析詮釋", "6 成果發表"]) {
    await click(p, name);
    if (name.startsWith("5")) await p.getByText("統計方法選擇指南").click();
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  }
  await click(p, "學習回顧");
  await p.locator(".growthItem button").first().click();
  await p
    .locator("#growth")
    .screenshot({ path: info.outputPath("growth-mobile.png") });
  await click(p, "前往主題探索");
  await expect(p.getByLabel("我想研究的問題")).toBeVisible();
});
