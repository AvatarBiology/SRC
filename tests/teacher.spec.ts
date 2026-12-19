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
async function file(p: Page, name: string) {
  const wait = p.waitForEvent("download");
  await click(p, name);
  return {
    name: "transfer.json",
    mimeType: "application/json",
    buffer: readFileSync(await (await wait).path()),
  };
}
test("兩端送審、班級比較、回饋、鎖定與跨裝置還原", async ({
  browser,
  page: s,
}, info) => {
  test.setTimeout(50000);
  const t = await browser.newPage({ viewport: { width: 1420, height: 970 } });
  await s.goto("/");
  await s.getByRole("button", { name: /校園鋪面/ }).click();
  await click(s, "看例子，試一題");
  await click(s, "還需要引導");
  await s.getByLabel("想請教的一件事").fill("如何設計公平的比較？");
  await click(s, "成果發表");
  await click(s, "口試練習");
  await s.getByLabel("我的回答", { exact: true }).fill("先核對日誌");
  await s.getByLabel("回應追問", { exact: true }).fill("重新比較條件");
  await click(s, "保存這輪並重新練習");
  await click(s, "送審回饋");
  await s.getByText("準備送審檔").click();
  await s.getByLabel("老師分配的代號").fill("A03");
  await s.getByLabel("附上研究問題").first().check();
  const include = s.getByLabel("附上自評與提問");
  await expect(include).not.toBeChecked();
  await include.check();
  const oral = s.getByLabel("附上最近一次完整答辯");
  await expect(oral).not.toBeChecked();
  await oral.check();
  const directions = s.getByLabel("附上優先核對方向");
  await expect(directions).not.toBeChecked();
  await directions.check();
  const packet = async (help: string) => {
    await s.getByLabel("這次需要協助的地方").fill(help);
    await click(s, "預覽送審內容");
    return file(s, "確認下載送審檔");
  };
  const first = await packet("觀察時間安排在中午，如何避免日照干擾？");
  await t.goto("/");
  await click(t, "教師工作台");
  const pw = "test local only demo";
  await t.getByLabel("工作台密碼").fill(pw);
  await t.getByLabel("再次輸入密碼").fill(pw);
  await click(t, "建立教師空間");
  await click(t, "建立班級");
  await t.getByLabel("班級名稱").fill("高一 · 探究與實作");
  await t.getByLabel("學生或小組代號").fill("A01、A02、A03、A04");
  await click(t, "儲存班級");
  const upload = t.getByLabel("匯入學生送審檔");
  await upload.setInputFiles(first);
  await click(t, "確認匯入本班");
  await expect(t.locator(".submissionRow")).toHaveCount(1);
  await expect(t.locator(".teacher")).toContainText("主動求助 · 1 份待審");
  await t.getByText(/全班優先核對方向 · 1 份有分享/).click();
  await click(t, "問題與判準 · 1 份");
  await expect(t.getByLabel("審閱狀態")).toHaveValue("核對 · 問題與判準");
  await expect(t.locator(".submissionRow")).toHaveCount(1);
  await click(t, "只看求助專案");
  await click(t, "顯示全部");
  await upload.setInputFiles(first);
  await expect(t.getByRole("alert")).toContainText("已經匯入");
  await t.locator(".submissionRow").click();
  await t.getByText("依核對方向加入下一步").click();
  await click(t, "選一個觀察指標，說明看到什麼結果會讓你改變判斷。");
  await expect(t.getByLabel("下一步行動")).toHaveValue(/觀察指標/);
  await t.getByText("回看答辯，指定下一輪練習").click();
  await click(t, "用最強的反例重寫結論，說明適用範圍。");
  await expect(t.getByLabel("下一步行動")).toHaveValue(/反例/);
  await t.getByText("按研究判準給回饋").click();
  await click(t, "能照例子做");
  await click(t, "加入下一步草稿");
  await expect(t.getByLabel("給學生的回饋")).toHaveValue(/能照例子做/);
  await expect(t.getByLabel("下一步行動")).not.toHaveValue("");
  await t.getByLabel("給學生的回饋").fill("請先確認比較地點的遮蔭條件。");
  await t.getByLabel("下一步行動").fill("補上觀察時段與選點理由。");
  await t.getByLabel("回覆期限").fill("2025-01-01");
  await click(t, "儲存回饋");
  const response = await file(t, "下載回饋檔");
  const receive = s.getByLabel("匯入教師回饋");
  await receive.setInputFiles({
    ...response,
    buffer: Buffer.from(
      JSON.stringify({
        ...JSON.parse(response.buffer.toString()),
        project: "b48d3035-dc03-469a-be10-af488fd71a6a",
      }),
    ),
  });
  await expect(s.locator("#submission")).toContainText("找不到相符");
  await receive.setInputFiles(response);
  await click(s, "加入本專案");
  await s.getByLabel("我的修訂紀錄").fill("已調整比較條件");
  await click(t, "班級總覽");
  await expect(t.locator(".submissionRow")).toContainText("已逾期");
  await t
    .locator(".teacher")
    .screenshot({ path: info.outputPath("teacher.png") });
  await upload.setInputFiles(
    await packet("改成同一時段、相近日照的地點，還要記錄哪些差異？"),
  );
  await click(t, "確認匯入本班");
  await expect(t.locator(".submissionRow")).toContainText("2 版");
  await t.locator(".submissionRow").click();
  await expect(t.locator(".teacher")).toContainText("1 個欄位變動");
  await t
    .locator(".teacher .box")
    .first()
    .screenshot({ path: info.outputPath("compare.png") });
  const backup = await file(t, "下載加密備份");
  expect(backup.buffer.toString()).not.toContain("高一");
  await click(t, "鎖定");
  await t.getByLabel("工作台密碼").fill("bad");
  await click(t, "解鎖");
  await expect(t.locator(".teacher")).toContainText("無法開啟");
  await t.getByLabel("工作台密碼").fill(pw);
  await click(t, "解鎖");
  await expect(t.locator(".submissionRow")).toContainText("2 版");
  await t.close();
  await s.reload();
  await s.locator(".projectOpen").click();
  await expect(s.getByLabel("我的修訂紀錄")).toHaveValue("已調整比較條件");
  await s.context().setOffline(true);
  await s.goto(pathToFileURL(resolve("SRC-Studio.html")).href);
  await click(s, "教師工作台");
  await s.getByLabel("從班級備份還原").setInputFiles(backup);
  await s.getByLabel("工作台密碼").fill(pw);
  await click(s, "解密並還原");
  await expect(s.locator(".submissionRow")).toContainText("2 版");
  await s.setViewportSize({ width: 375, height: 820 });
  expect(
    await s.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await s.getByText(/全班研究活動分布/).click();
  await expect(s.locator(".stageChart progress")).toHaveCount(6);
  await s
    .locator(".teacher")
    .screenshot({ path: info.outputPath("teacher-mobile.png") });
});
