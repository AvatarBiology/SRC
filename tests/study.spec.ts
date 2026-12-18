import { test, expect, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const click = (p: Page, name: string) =>
  p
    .getByRole("button", { name, exact: true })
    .filter({ visible: true })
    .first()
    .click();
async function sample(p: Page, offline = false) {
  await p.goto(offline ? pathToFileURL(resolve("SRC-Studio.html")).href : "/");
  await p.getByRole("button", { name: /校園鋪面/ }).click();
}
test("依方法選例題，回到正式欄位並保留自評", async ({ page: p }, info) => {
  await sample(p);
  await click(p, "方法設計");
  await expect(p.locator(".exercise")).toHaveCount(0);
  await click(p, "看例子，試一題");
  await click(p, "先給我線索");
  await p.locator(".answerRow").first().click();
  await expect(p.locator(".exercise")).toContainText("再比較");
  await p.locator(".answerRow").last().click();
  await p.locator(".organize input").first().fill("草地和水泥地");
  await p.locator(".organize input").nth(1).fill("地表溫度");
  await p.locator(".organize input").last().fill("日照時間");
  await click(p, "能照例子做");
  await p.locator(".study").screenshot({ path: info.outputPath("lesson.png") });
  await click(p, "回到研究欄位");
  await expect(p.getByLabel("你要觀察哪些對象")).toBeFocused();
  await expect(p.getByLabel("你要觀察哪些對象")).toHaveValue("");
  await p.getByLabel("研究方法", { exact: true }).selectOption("實驗研究");
  await click(p, "看例子，試一題");
  await expect(p.locator(".study")).toContainText("紙飛機");
  await click(p, "成果發表");
  await click(p, "學習回顧");
  await p.getByText("回顧六項自評").click();
  await expect(p.locator(".rubric").nth(2)).toContainText("尚未自評");
  await click(p, "方法設計");
  await p.getByLabel("研究方法", { exact: true }).selectOption("觀察研究");
  await expect(p.locator(".study")).toContainText("能照例子做");
});
test("核對假設後可自行附加推論數值至研究日誌", async ({ page: p }, info) => {
  await sample(p);
  await click(p, "分析詮釋");
  await click(p, "貼上資料");
  await p
    .getByLabel("貼上試算表範圍")
    .fill("組別,溫度\n甲,1\n乙,4\n甲,2\n乙,5\n甲,3\n乙,6");
  await click(p, "解析資料");
  await click(p, "分組");
  await p.locator(".inference summary").first().click();
  const boxes = p.locator(".inference input");
  await boxes.first().check();
  await expect(p.locator(".inferenceOutput")).toHaveCount(0);
  await boxes.nth(1).check();
  await expect(p.locator(".inferenceOutput")).toContainText("0.02131");
  await expect(boxes.last()).not.toBeChecked();
  await boxes.last().check();
  await p
    .locator(".inference")
    .screenshot({ path: info.outputPath("interval.png") });
  await p.getByLabel("這份資料的來源與觀察").fill("測試資料，乙組較高。");
  await click(p, "存入研究日誌");
  await click(p, "分布");
  await expect(p.locator(".inferenceOutput")).toHaveCount(0);
  await click(p, "研究紀錄");
  await expect(p.getByLabel("原始資料、觀察與紀錄位置").first()).toHaveValue(
    /Welch t 檢定.*甲 − 乙 = -3/,
  );
});
test("離線手機也可完成配對分析與窄螢幕練習", async ({
  page: p,
  context,
}, info) => {
  await context.setOffline(true);
  await p.setViewportSize({ width: 360, height: 800 });
  await sample(p, true);
  await click(p, "5 分析詮釋");
  await click(p, "看例子，試一題");
  await p.locator(".answerRow").last().click();
  await click(p, "還需要引導");
  await p
    .locator(".study")
    .screenshot({ path: info.outputPath("lesson-mobile.png") });
  const width = () => p.evaluate(() => document.documentElement.scrollWidth);
  expect(await width()).toBeLessThanOrEqual(360);
  await click(p, "收合練習");
  await click(p, "貼上資料");
  await p.getByLabel("貼上試算表範圍").fill("前,後\n1,2\n2,4\n3,6\nNA,9");
  await click(p, "解析資料");
  await click(p, "散布");
  await p.locator(".inference summary").first().click();
  await p.locator(".inference input").first().check();
  await p.locator(".inference input").nth(1).check();
  await expect(p.locator(".inferenceOutput")).toContainText("區間包含 0");
  await expect(p.locator(".inferenceOutput")).toContainText("平均差 2");
  await p.getByText("逐對核對差值").click();
  await expect(p.locator(".deltaChart tbody tr")).toHaveCount(3);
  await expect(
    p.locator(".deltaChart tbody tr").last().locator("td").last(),
  ).toHaveText("3");
  expect(await width()).toBeLessThanOrEqual(360);
  await p.getByText("統計方法選擇指南").click();
  await p.getByLabel("研究目的").first().selectOption("比較兩組");
  await p.getByLabel("結果變項的尺度").selectOption("連續數值");
  await p.getByLabel("分析單位之間的關係").selectOption("同一對象前後或成對");
  await p.getByLabel("配對差值的分布").selectOption("尚未檢視");
  await p.locator(".inference summary").first().click();
  await p.locator(".inference input").first().check();
  await expect(p.locator(".deltaChart")).toBeVisible();
  await expect(p.locator(".inference")).toContainText("尚未檢視");
  await expect(p.locator(".inferenceOutput")).toHaveCount(0);
});
test("關鍵字與追查引用須逐次點選，不自動加入", async ({ page: p }) => {
  const sent: URL[] = [];
  await p.route("https://api.crossref.org/**", (route) => {
    const url = new URL(route.request().url());
    sent.push(url);
    const first = {
      title: ["鋪面研究"],
      DOI: "10.1234/example",
      reference: [{ DOI: "10.1234/earlier" }],
    };
    return route.fulfill({
      json: {
        message: url.search
          ? { items: [first] }
          : url.pathname.endsWith("earlier")
            ? { title: ["先前研究"], DOI: "10.1234/earlier" }
            : first,
      },
    });
  });
  await sample(p);
  await click(p, "文獻探究");
  await p.getByLabel("搜尋關鍵字").fill("urban heat");
  expect(sent.length).toBe(0);
  await click(p, "搜尋 Crossref");
  await click(p, "核對這筆書目");
  await expect(p.getByLabel("文獻名稱")).toHaveCount(0);
  await click(p, "加入文獻");
  await p.locator("summary").filter({ hasText: "追查引用" }).click();
  expect(sent.length).toBe(2);
  await click(p, "查詢這筆引用");
  await click(p, "加入文獻");
  expect(sent.length).toBe(3);
  expect(sent[0].searchParams.get("query.bibliographic")).toBe("urban heat");
  await expect(p.getByLabel("文獻名稱").first()).toHaveValue("先前研究");
});
