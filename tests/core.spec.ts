import { test, expect, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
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
test("問題診斷、追問、保存和調整計畫後重新確認", async ({ page: p }, info) => {
  await sample(p);
  await p.getByLabel("我想研究的問題").fill("鋪面會造成地表溫度的差異嗎？");
  await expect(p.locator(".diagnosis")).toContainText("因果");
  await click(p, "前往對應欄位");
  await expect(p.getByLabel("我想研究的問題")).toBeFocused();
  await p.getByLabel("我的思考").fill("日照時間也可能影響溫度。");
  await expect(p.locator(".mentorHint")).toContainText("因果");
  await p.screenshot({ path: info.outputPath("mentor.png") });
  await click(p, "將問答加入歷程");
  await expect(p.locator(".decision")).toContainText("日照時間");
  await click(p, "研究價值");
  await click(p, "到文獻探究");
  await click(p, "方法設計");
  await p.getByLabel(/我已與指導老師/).check();
  await click(p, "成果發表");
  await p.getByLabel("已與老師確認安全規定與必要文件").check();
  await click(p, "方法設計");
  await p.getByLabel("你要觀察哪些對象").fill("新對象");
  await expect(p.getByLabel(/我已與指導老師/)).not.toBeChecked();
  await click(p, "成果發表");
  await expect(
    p.getByLabel("已與老師確認安全規定與必要文件"),
  ).not.toBeChecked();
});
test("工作台統計、證據分支、分析重開與手機排版", async ({ page: p }, info) => {
  await sample(p);
  await click(p, "分析詮釋");
  await click(p, "試用範例");
  await expect(p.locator(".metrics")).toContainText("有效筆數10");
  await expect(p.getByText("存入研究日誌")).toHaveCount(0);
  await p.locator(".lab").screenshot({ path: info.outputPath("lab.png") });
  await click(p, "散布");
  await expect(p.locator(".lab")).toContainText("Pearson r =");
  await click(p, "下一個圖表項目");
  await expect(p.locator(".inspect")).toContainText("第 2 列");
  await p.setViewportSize({ width: 375, height: 810 });
  await click(p, "分組");
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await p
    .locator(".lab")
    .screenshot({ path: info.outputPath("lab-mobile.png") });
  await p.setViewportSize({ width: 1420, height: 960 });
  await p.getByLabel("選擇資料表").setInputFiles({
    name: "校園.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "位置,溫度 (°C)\n樹蔭,25\n樹蔭,26\n空地,28\n空地,29\n樹蔭,NA",
    ),
  });
  await click(p, "分組");
  await expect(p.locator(".metrics")).toContainText("平均值27");
  await expect(p.locator(".lab")).toContainText("排除 1 筆");
  await p
    .getByLabel("這份資料的來源與觀察")
    .fill("午間地表溫度，空地數值較高。");
  await click(p, "存入研究日誌");
  await expect(
    p.getByText("已新增一筆分析紀錄", { exact: false }),
  ).toBeVisible();
  await click(p, "研究紀錄");
  await click(p, "新增紀錄");
  await p.getByLabel("今天的目的").first().fill("複核陰天資料");
  await p.getByLabel("原始資料").first().fill("第二週週一，兩區的讀數接近。");
  await click(p, "分析詮釋");
  await click(p, "新增主張");
  await p
    .getByLabel("我的主張")
    .fill("本次午間觀察中，空地的地表溫度較樹蔭下高。");
  await p.getByLabel(/資料分析 · 午間.*關聯/).selectOption("support");
  await p.getByLabel(/複核陰天資料 關聯/).selectOption("against");
  await expect(p.locator(".evidenceDetail")).toContainText("週一");
  await p.locator(".tree .support button").click();
  await expect(p.locator(".evidenceDetail")).toContainText("n=4");
  await p
    .locator(".evidenceMap")
    .screenshot({ path: info.outputPath("evidence.png") });
  await click(p, "重開這份原始表格");
  await expect(p.locator(".lab")).toBeFocused();
  await expect(p.locator(".metrics")).toContainText("平均值27");
  await p
    .locator(".evidenceDetail")
    .getByRole("button", { name: "反證" })
    .click();
  await expect(p.locator(".tree .against")).toContainText("反證 · 2");
  await expect(p.getByText(/缺少有效支持/)).toBeVisible();
  await expect(p.getByText("已儲存於本機")).toBeVisible();
  await p.reload();
  await p.locator(".projectOpen").click();
  await p.getByLabel("重開日誌資料表").selectOption({ index: 1 });
  await expect(p.locator(".metrics")).toContainText("平均值27");
  await expect(p.locator(".tree .against")).toContainText("反證 · 2");
  await p.setViewportSize({ width: 360, height: 800 });
  await click(p, "查看老師的追問 ↓");
  await expect(p.locator("#mentor")).toBeFocused();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
test("貼上表格與錯誤輸入", async ({ page: p }) => {
  await sample(p);
  await click(p, "分析詮釋");
  await click(p, "貼上資料");
  await p.getByLabel("貼上試算表範圍").fill("x\ty\n5\t10\n6\t11\n7\t12");
  await click(p, "解析資料");
  await expect(p.locator(".metrics")).toContainText("平均值11");
  await click(p, "散布");
  await expect(p.locator(".lab")).toContainText("Pearson r = 1");
  await click(p, "貼上資料");
  await p.getByLabel("貼上試算表範圍").fill("a,a\n1,2");
  await click(p, "解析資料");
  await expect(p.getByRole("alert")).toContainText("不重複");
  await expect(p.locator(".metrics")).toContainText("平均值11");
});
for (const offline of [false, true]) {
  test(
    (offline ? "單檔離線" : "網站") + "讀取實際 PDF，不上傳或留存全文",
    async ({ page: p, context }, info) => {
      const source = await context.newPage();
      await source.setContent(
        "<style>@page{size:A4;margin:0}body{margin:0;font:16px sans-serif}section{height:295mm;position:relative;break-after:page}header,footer{position:absolute;text-align:center;width:100%;font-size:13px}header{top:10mm}footer{bottom:10mm}article{padding:26mm}</style>" +
          [
            "壹、前言<br>貳、文獻探討",
            "參、研究方法",
            "肆、研究分析與結果<br>伍、研究結論與建議",
            "陸、參考文獻",
          ]
            .map(
              (h, i) =>
                "<section><header>閱讀比較</header><article>" +
                h +
                "<p>僅用來測試頁面抽取的固定文字 SRC_PRIVATE_TEST_TEXT</p></article><footer>" +
                (i + 1) +
                "</footer></section>",
            )
            .join(""),
      );
      const pdf = await source.pdf({ preferCSSPageSize: true });
      await source.close();
      if (offline) await context.setOffline(true);
      await p.goto(
        offline ? pathToFileURL(resolve("SRC-Studio.html")).href : "/",
      );
      await p.getByRole("button", { name: /紙本與螢幕/ }).click();
      await click(p, "成果發表");
      const requests: string[] = [];
      p.on("request", (r) => {
        if (
          !r.url().startsWith("data:text/javascript") &&
          !r.url().startsWith("blob:") &&
          (!r.url().startsWith("http://127.0.0.1:4167/") ||
            r.method() !== "GET")
        )
          requests.push(r.url().slice(0, 60));
      });
      p.on("pageerror", (err) => console.error(err.message.slice(0, 100)));
      await p.getByLabel("選擇預檢檔案").setInputFiles({
        name: "paper.pdf",
        mimeType: "application/pdf",
        buffer: pdf,
      });
      await expect(p.locator(".precheck")).toContainText("4 頁（含附錄", {
        timeout: 9000,
      });
      await p.getByLabel("實際報名篇名").fill("閱讀比較");
      await expect(p.locator(".precheck")).toContainText(
        "六個標題首次出現的次序相符",
      );
      await expect(p.locator(".precheck")).toContainText("各頁上方均找到");
      await expect(p.locator(".precheck")).toContainText("各頁下方均找到");
      if (!offline)
        await p
          .locator(".precheck")
          .screenshot({ path: info.outputPath("pdf.png") });
      await click(p, "帶入 4 頁至下方自評");
      await expect(p.getByLabel(/投稿 PDF/)).toHaveValue("4");
      const pending = p.waitForEvent("download");
      await click(p, "下載專案備份");
      expect(readFileSync(await (await pending).path(), "utf8")).not.toContain(
        "SRC_PRIVATE_TEST_TEXT",
      );
      expect(requests).toEqual([]);
      await p.getByText("比較兩次 PDF 預檢").click();
      await click(p, "保留本次預檢摘要");
      await p
        .getByLabel("選擇預檢檔案")
        .setInputFiles({
          name: "again.pdf",
          mimeType: "application/pdf",
          buffer: pdf,
        });
      await expect(p.getByText("前版 4 頁 → 本版 4 頁")).toBeVisible();
      await click(p, "清除檢查");
      await expect(p.locator(".findings")).toHaveCount(0);
      await p.getByLabel("選擇預檢檔案").setInputFiles({
        name: "bad.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("Broken"),
      });
      await expect(p.locator(".precheck [role=alert]")).toContainText(
        "無法讀取",
      );
    },
  );
}
