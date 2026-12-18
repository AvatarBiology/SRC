import { test, expect, type Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  demo,
  newSource,
  newLog,
  newClaim,
  uuid,
  planKey,
  restore,
  type Project,
} from "../src/model";
import { capture } from "../src/phase";
function simulation(paper: boolean) {
  const p = demo(paper);
  p.stage = paper ? 1 : 4;
  p.title = "教師演練（虛構資料）" + p.title;
  const a = {
    ...newSource(),
    title: paper ? "模擬甲・短文限時" : "模擬甲・晴天觀察",
    author: "演練資料甲",
    year: "2026",
    kind: "其他出版品" as const,
    doi: "虛構教材，禁止引用",
    approach: paper ? "限時閱讀，選擇題" : "晴天操場，午間觀察",
    finding: paper ? "紙本答對率較高。" : "日照下的水泥區溫度較高。",
    limit: paper ? "只看短文。" : "時段有限。",
    locator: "示例表一",
    credibility: "僅供演練，不是真實文獻。",
  };
  const b = {
    ...a,
    id: uuid(),
    title: paper ? "模擬乙・長文不限時" : "模擬乙・陰天觀察",
    author: "演練資料乙",
    approach: paper ? "長文不限時，開放問題" : "陰天重查",
    finding: paper ? "兩種媒介表現接近。" : "陰天兩區的讀值接近。",
    limit: "觀察情境不同。",
    locator: "示例表二",
  };
  p.sources = [a, b];
  p.f.indicator = paper ? "理解測驗結果" : "地表溫度（攝氏度）";
  p.f.gap = paper
    ? "閱讀時間和題型能否分開比較？"
    : "日照是否改變鋪面之間的溫差？";
  p.f.result = paper
    ? "兩項閱讀測驗的結果不同。"
    : "晴天兩區有差異，陰天差距縮小。";
  p.f.compare = paper ? "兩篇使用不同的測驗。" : "天氣條件不同。";
  p.comparisons = [
    {
      left: a.id,
      right: b.id,
      verdict: "條件不同",
      lens: paper ? "閱讀理解" : "日照",
      reason: p.f.compare,
      gap: p.f.gap,
    },
  ];
  (paper
    ? [
        "模擬教材兩份",
        "保留交代測驗的資料",
        "並列題型、時間和答題表現",
        "檢視不同評量方式",
      ]
    : [
        "午間同一校園",
        "每次記攝氏度",
        "分開記錄日照和陰影",
        "觀察現況，只能比較關聯",
      ]
  ).forEach((v, i) => (p.f[planKey(p, i)] = v));
  p.drafts = [capture(p, "設計", "課堂模擬，不作真實研究依據")];
  const h = {
    id: uuid(),
    text: paper
      ? "兩種閱讀媒介的差異隨題型改變。"
      : "不同鋪面的溫差在陰天縮小。",
    timing: "事後探索" as const,
    challenge: "在相同條件下重查，未觀察到這個趨勢。",
    method: p.method,
    basis: [a.id, b.id],
  };
  p.ideas = [h];
  const l = {
    ...newLog(),
    draftId: p.drafts[0].id,
    goal: "演練用的陰天複核",
    raw: "模擬表第 2 至 5 列，兩區讀值接近。",
    change: "陰天",
    next: "重查日照差異",
  };
  if (!paper) {
    p.logs = [l];
    p.f[planKey(p, 0)] = "午間同一校園，另加入傍晚";
    h.method = p.method;
    p.ideas[0].stale = true;
  }
  p.claims = [
    {
      ...newClaim(),
      ideaId: h.id,
      statement: paper
        ? "兩種測驗的結果不能直接相比。"
        : "水泥鋪面造成所有溫差。",
      support: [a.id],
      against: [paper ? b.id : l.id],
      reason: paper ? "兩篇的題型和時限不同。" : "晴天水泥區較熱。",
      limit: "樣本與條件有限。",
      links: { [a.id]: "示例表一，僅涵蓋一種情境。" },
    },
  ];
  return p;
}
async function open(p: Page, project: Project, path: string, offline = false) {
  const buffer = Buffer.from(JSON.stringify(project, null, 2));
  restore(buffer.toString());
  writeFileSync(path, buffer);
  if (offline) await p.context().setOffline(true);
  await p.goto(offline ? pathToFileURL(resolve("SRC-Studio.html")).href : "/");
  p.once("dialog", (d) => d.accept());
  await p
    .locator("input[type=file]")
    .first()
    .setInputFiles({ name: "case.json", mimeType: "application/json", buffer });
  await expect(p.locator(".studioHeading")).toContainText("教師演練");
}
const click = (p: Page, name: string) =>
  p
    .getByRole("button", { name, exact: true })
    .filter({ visible: true })
    .first()
    .click();
test("科展教師演練，反證導向、研究版本與逐筆證據、選擇性送審", async ({
  page: p,
}, i) => {
  await open(p, simulation(false), i.outputPath("teacher-fair.json"));
  await p.locator(".auditPanel summary").click();
  const hit = (v: string) => p.locator(".traceIssue").filter({ hasText: v });
  await expect(hit("因果語氣")).toHaveCount(1);
  await hit("有反證").click();
  await expect(p.locator("#claim-response")).toBeFocused();
  await p.locator("#claim-response").fill("先區分日照與鋪面。");
  await p.locator("#claim-text").fill("模擬觀察中，水泥區晴天讀值較高。");
  await p.getByLabel("結果與預期").selectOption("證據不足");
  await p.locator("#link-notes summary").click();
  await p.locator("#link-notes input").last().fill("第 2 至 5 列，差異較小。");
  await p.locator(".tree").screenshot({ path: i.outputPath("trace-map.png") });
  await hit("先前版本").click();
  await expect(p.locator("#log-design")).toBeFocused();
  await click(p, "成果發表");
  await click(p, "送審回饋");
  await p.getByText("準備送審檔").click();
  const opt = p.getByLabel("附上證據關聯摘要");
  await expect(opt).not.toBeChecked();
  await opt.check();
  await p.getByLabel("老師分配的代號").fill("DEMO");
  await click(p, "預覽送審內容");
  await expect(p.locator(".reviewPreview").first()).toContainText(
    "先區分日照與鋪面",
  );
  await expect(p.locator(".reviewPreview").first()).not.toContainText(
    "模擬表第",
  );
});
test("小論文離線演練，核查、彙整、來源更新與刪除", async ({ page: p }, i) => {
  await open(p, simulation(true), i.outputPath("teacher-paper.json"), true);
  await p.getByLabel("搜尋關鍵字").fill("閱讀 媒介");
  await p.getByText(/保留檢索過程/).click();
  await click(p, "記下目前關鍵字");
  await p.getByLabel("使用的資料庫").fill("圖書館");
  await p.locator("#synthesis summary").first().click();
  await expect(p.locator("#synthesis")).toContainText("限時");
  await p.getByLabel("我的研究缺口").fill("比較相同測驗的兩種媒介。");
  await p
    .locator("#synthesis")
    .screenshot({ path: i.outputPath("trace-gap.png") });
  await p
    .locator('[id^="source-"]')
    .first()
    .getByText(/來源查核/)
    .click();
  await p.getByLabel("已對照原文位置").first().check();
  await p.getByLabel("我的閱讀筆記").first().fill("改寫筆記");
  await expect(p.getByLabel("已對照原文位置").first()).not.toBeChecked();
  await expect(p.locator("#matrix")).toContainText("來源筆記已修改");
  await click(p, "主題探索");
  await expect(p.locator("#topic-gap")).toHaveValue("比較相同測驗的兩種媒介。");
  await click(p, "分析詮釋");
  await expect(p.locator("#claim-review")).toBeVisible();
  await p.locator(".auditPanel summary").click();
  await p.locator(".traceIssue").filter({ hasText: "模擬甲" }).first().click();
  await expect(
    p.locator('[id^="source-"]').first().locator("summary").first(),
  ).toBeFocused();
  p.once("dialog", (d) => d.accept());
  await click(p, "刪除文獻");
  await expect(p.locator(".matrixTable")).toHaveCount(0);
  await click(p, "分析詮釋");
  await expect(p.locator(".tree .support")).toContainText("支持 · 0");
});
test("建立假說、事後探索與移除，手機可導向其他階段", async ({ page: p }, i) => {
  await p.setViewportSize({ width: 375, height: 812 });
  await p.goto("/");
  await p.getByRole("button", { name: /校園鋪面/ }).click();
  await click(p, "3 方法設計");
  await p.locator("#ideas summary").first().click();
  await click(p, "新增假說");
  await expect(p.getByLabel("提出時機")).toHaveValue("事後探索");
  await p.getByLabel("我預期看到").fill("比較日照時間較接近的兩區");
  await click(p, "5 分析詮釋");
  await click(p, "新增主張");
  await p.locator("#claim-idea").selectOption({ index: 1 });
  await p.locator(".auditPanel summary").click();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await p
    .locator(".auditPanel")
    .screenshot({ path: i.outputPath("trace-audit.png") });
  await p.locator(".traceIssue").filter({ hasText: "可能推翻" }).click();
  await expect(p.getByLabel("我預期看到")).toBeVisible();
  p.once("dialog", (d) => d.accept());
  await click(p, "移除假說");
  await click(p, "5 分析詮釋");
  await expect(p.locator("#claim-idea")).toHaveCount(0);
  await expect(p.locator("#claim-text")).toHaveCount(1);
});
test("品質回查與類別、秩相關切換，重開舊分析辨識設定差異", async ({
  page: p,
}, i) => {
  await p.goto("/");
  await p.getByRole("button", { name: /校園鋪面/ }).click();
  await click(p, "分析詮釋");
  await click(p, "貼上資料");
  await p
    .getByLabel("貼上試算表範圍")
    .fill("X,Y\n1,1\n2,2\n2,2\n3,3\n4,40\n5,NA");
  await click(p, "解析資料");
  await p.locator(".lab select").first().selectOption("Y");
  await p.locator(".lab summary").filter({ hasText: "資料品質" }).click();
  await expect(p.locator(".lab")).toContainText("圍籬外 1 列");
  await p
    .locator(".lab .versions")
    .first()
    .screenshot({ path: i.outputPath("trace-quality.png") });
  await p.getByText("統計方法選擇指南").click();
  await p.getByLabel("研究目的").first().selectOption("研究兩個變項的關聯");
  await p.getByLabel("兩個變項的共同尺度").selectOption("有序等級");
  await p.getByLabel("分析單位之間").selectOption("各筆來自獨立對象");
  await click(p, "散布");
  await expect(p.locator(".lab")).toContainText("Spearman ρ = 1");
  await p.getByLabel("這份資料的來源與觀察").fill("課堂示範");
  await click(p, "存入研究日誌");
  await p.getByLabel("兩個變項的共同尺度").selectOption("無序類別");
  await expect(p.locator(".metrics")).toHaveCount(0);
  await expect(p.locator(".freq")).toHaveCount(4);
  p.once("dialog", (d) => d.accept());
  await p.getByLabel("重開日誌資料表").selectOption({ index: 1 });
  await expect(p.locator(".lab")).toContainText("這張表原先使用");
  await click(p, "研究紀錄");
  await expect(p.locator("#log-raw")).toHaveValue(/Spearman/);
});
test("依專案隱藏工具並保留內容，重開可恢復", async ({ page: p }, i) => {
  await open(p, simulation(false), i.outputPath("switch.json"));
  await p.getByText("調整本專案的工具").click();
  await p.getByLabel("研究假說", { exact: true }).uncheck();
  await p.getByLabel("研究一致性檢查", { exact: true }).uncheck();
  await expect(p.locator("#claim-idea")).toHaveCount(0);
  await expect(p.locator(".auditPanel")).toHaveCount(0);
  await expect(p.getByText("已儲存於本機")).toBeVisible();
  await p.reload();
  await p.locator(".projectOpen").first().click();
  await expect(p.locator("#claim-idea")).toHaveCount(0);
  await p.getByText("調整本專案的工具").click();
  await p.getByLabel("研究假說", { exact: true }).check();
  await expect(p.locator(".tracePath")).toContainText("溫差在陰天縮小");
});
test("多主張分別指出結果，從證據詳情可返回原筆記", async ({ page: p }, i) => {
  await open(p, simulation(false), i.outputPath("multi.json"));
  await click(p, "新增主張");
  await p.getByLabel("我的主張").fill("第二個主張");
  await p.locator("#claim-observation").fill("第二次模擬觀察");
  await expect(p.locator(".tracePath")).toContainText("第二次模擬觀察");
  await p.getByLabel("切換主張").selectOption({ index: 1 });
  await expect(p.locator("#claim-observation")).toHaveValue("");
  await p.locator(".tree .support button").click();
  await p.getByRole("button", { name: /回到這筆原始紀錄/ }).click();
  await expect(
    p.locator('[id^="source-"]').first().locator("summary").first(),
  ).toBeFocused();
});
