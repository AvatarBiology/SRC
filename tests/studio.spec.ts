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
const sample = async (p: Page) =>
  p.getByRole("button", { name: /校園鋪面/ }).click();
test("實際新建、跨階段、重新載入、備份及匯入副本", async ({
  page: p,
}, info) => {
  await p.goto("/");
  await expect(p.getByText("探索範例")).toBeVisible();
  await expect(p.locator("input[type=file]")).toBeHidden();
  await p.screenshot({ path: info.outputPath("home.png") });
  await click(p, "建立新專案");
  await p.getByLabel("專案名稱").fill("風向觀察");
  await click(p, "進入研究工作室");
  await p.getByLabel("我想研究的問題").fill("風向與建築物的關係？");
  await p.getByLabel("我的思考").fill("我的第一階段");
  await click(p, "方法設計");
  await expect(p.getByLabel("我的思考")).toHaveValue("");
  await p.getByLabel("你要觀察哪些對象").fill("操場");
  await expect(p.getByText("已儲存於本機")).toBeVisible();
  await p.reload();
  await p.locator(".projectOpen").first().click();
  await expect(p.getByLabel("你要觀察哪些對象")).toHaveValue("操場");
  await p.screenshot({ path: info.outputPath("work.png") });
  const downloading = p.waitForEvent("download");
  await click(p, "下載專案備份");
  const download = await downloading,
    path = await download.path();
  expect(JSON.parse(readFileSync(path, "utf8")).f.thought0_0).toBe(
    "我的第一階段",
  );
  p.once("dialog", (d) => d.accept());
  await p.locator("input[type=file]").setInputFiles({
    name: "備份.json",
    mimeType: "application/json",
    buffer: readFileSync(path),
  });
  await expect(p.getByText("風向觀察（匯入）").first()).toBeVisible();
  await p.getByRole("navigation").getByText("我的專案").click();
  await expect(p.locator(".projectOpen")).toHaveCount(2);
});
test("來源、日誌、證據、統計及小論文規範", async ({ page: p }) => {
  await p.goto("/");
  await p.getByRole("button", { name: /紙本與螢幕/ }).click();
  await click(p, "文獻探究");
  await click(p, "新增文獻");
  await p.getByLabel("文獻名稱").fill("閱讀研究");
  await p.getByLabel("我的閱讀筆記").fill("比較文字");
  await click(p, "研究紀錄");
  await click(p, "新增紀錄");
  await p.getByLabel("今天的目的").fill("文獻編碼");
  await p.getByLabel("原始資料").fill("第 1 頁");
  await click(p, "分析詮釋");
  await click(p, "新增主張");
  await p.getByLabel("我的主張").fill("測試主張");
  await expect(p.getByText(/缺少有效支持/)).toBeVisible();
  await p.getByLabel(/閱讀研究 關聯/).selectOption("support");
  await p.getByLabel(/文獻編碼 關聯/).selectOption("against");
  await expect(p.getByText(/缺少有效支持/)).toHaveCount(0);
  await p.getByText("描述統計練習").click();
  await p.getByLabel("原始數值").fill("1 2 3");
  await expect(p.locator(".stats")).toContainText("平均值2");
  await click(p, "成果發表");
  await p.getByLabel(/投稿 PDF/).fill("9");
  await expect(p.locator(".notice.warn").filter({hasText:/至少 3 篇/})).toBeVisible();
  await click(p, "口試練習");
  await p.getByLabel("我的回答").fill("說明");
  await click(p, "下一題");
  await expect(p.getByLabel("我的回答")).toHaveValue("");
});
test("共用電腦、窄螢幕與離線工作", async ({ page: p, context }, info) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/");
  await expect(p.getByText("探索範例")).toBeVisible();
  await p.screenshot({ path: info.outputPath("mobile.png"), fullPage: true });
  await click(p, "本機模式");
  await click(p, "切換到暫存模式");
  await context.setOffline(true);
  await sample(p);
  await p.getByLabel("我想研究的問題").fill("暫存");
  for (const name of [
    "2 文獻探究",
    "3 方法設計",
    "4 研究紀錄",
    "5 分析詮釋",
    "6 成果發表",
  ]) {
    await click(p, name);
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  }
  await context.setOffline(false);
  await p.reload();
  await expect(p.getByText("探索範例")).toBeVisible();
  await expect(p.locator(".projectOpen")).toHaveCount(0);
});
test("兩個分頁存檔時阻擋舊版覆寫", async ({ context, page: p }) => {
  await p.goto("/");
  await sample(p);
  await expect(p.getByText("已儲存於本機")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/");
  await other.locator(".projectOpen").click();
  await p.getByLabel("我想研究的問題").fill("新版");
  await expect(p.getByText("已儲存於本機")).toBeVisible();
  await other.getByLabel("我想研究的問題").fill("舊版");
  await expect(other.getByRole("alert")).toContainText("另一個分頁");
});
test("單檔直接離線開啟及重新開啟", async ({ page: p, context }) => {
  await context.setOffline(true);
  await p.goto(pathToFileURL(resolve("SRC-Studio.html")).href);
  await sample(p);
  await expect(p.getByText("已儲存於本機")).toBeVisible();
  await p.reload();
  await expect(p.locator(".projectOpen")).toHaveCount(1);
});
test("備份格式錯誤時保留原專案，外部書目查詢失效時可以手動輸入", async ({
  page: p,
}) => {
  await p.goto("/");
  await sample(p);
  await p.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(p.getByRole("alert")).toContainText("無法匯入");
  await click(p, "文獻探究");
  await p.route("https://api.crossref.org/**", (r) => r.abort());
  await p.getByLabel("DOI", { exact: true }).fill("10.1038/nature12373");
  await click(p, "查書目");
  await expect(p.getByRole("status")).toContainText("手動新增");
  await click(p, "新增文獻");
  await p.getByLabel("文獻名稱").fill("手動紀錄");
  await expect(p.getByText("已儲存於本機")).toBeVisible();
});
test("取得 DOI 資訊要先確認，未加入前不寫入書目", async ({ page: p }) => {
  await p.goto("/");
  await sample(p);
  await click(p, "文獻探究");
  await p.route("https://api.crossref.org/**", (r) =>
    r.fulfill({
      json: {
        message: {
          title: ["測試書目"],
          DOI: "10.1234/abc",
          author: [{ family: "Test" }],
        },
      },
    }),
  );
  await p.getByLabel("DOI", { exact: true }).fill("10.1234/abc");
  await click(p, "查書目");
  await expect(p.getByText("文獻筆記 · 0")).toBeVisible();
  await click(p, "加入文獻");
  await expect(p.getByLabel("文獻名稱")).toHaveValue("測試書目");
});
test("另存版本後新筆記不改動原稿，且深色模式可切換", async ({ page: p }) => {
  await p.goto("/");
  await click(p, "切換深淺模式");
  await expect(p.locator(".app")).toHaveClass(/dark/);
  await sample(p);
  await click(p, "專案設定");
  await click(p, "另存版本並開啟副本");
  await p.getByLabel("我想研究的問題").fill("只寫在副本");
  await expect(p.getByText("已儲存於本機")).toBeVisible();
  await click(p, "研究總覽");
  await expect(p.locator(".projectOpen")).toHaveCount(2);
  await p.locator(".projectOpen").last().click();
  await expect(p.getByLabel("我想研究的問題")).not.toHaveValue("只寫在副本");
});
