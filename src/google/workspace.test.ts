import { test, expect } from "vitest";
import { demo, newSource, newLog, newClaim } from "../model";
import {
  extractTables,
  docContent,
  sheetContent,
  createExtract,
  csvText,
} from "./workspace";
test("僅匯出已選取的類別，不夾帶草稿、其他文獻與登入資料", () => {
  const p = demo(false);
  p.f.memo1 = "私密草稿";
  p.sources = [{ ...newSource(), title: "未勾選的文章" }];
  const tables = extractTables(p).filter((t) => t.name === "研究問題");
  const text = docContent(createExtract(p, tables, "Docs")).text;
  expect(text).toContain(p.f.question);
  expect(text).not.toMatch(/未勾選|私密|memo/);
});
test("數值保有數值型別，文字不能成為試算表公式", () => {
  const p = demo(false);
  p.f.values = "-2，3.5, 4";
  p.logs = [{ ...newLog(), goal: "=1+2", raw: '含,逗號與"引號"' }];
  const tables = extractTables(p).filter((t) =>
    ["研究日誌", "測量數值"].includes(t.name),
  );
  const sheets = sheetContent(createExtract(p, tables, "Sheets")).sheets;
  expect(sheets[0].data[0].rowData[1].values[1].userEnteredValue).toEqual({
    stringValue: "=1+2",
  });
  expect(sheets[1].data[0].rowData[1].values[1].userEnteredValue).toEqual({
    numberValue: -2,
  });
  expect(csvText(tables[0])).toContain("'=1+2");
  expect(csvText(tables[0])).toContain('含,逗號與""引號""');
});
test("文件以 UTF-16 座標標記段落，使用者輸入的換行不會改變標題範圍", () => {
  const p = demo(false);
  p.title = "🌤️ 測試";
  p.f.question = "試試看\r\n跨行內容\u0007";
  p.f.result = "觀察";
  const d = docContent(
    createExtract(
      p,
      extractTables(p).filter((t) => t.rows.length > 0),
      "Docs",
    ),
  );
  for (const item of d.requests.slice(1) as {
    updateParagraphStyle: { range: { startIndex: number; endIndex: number } };
  }[]) {
    const { startIndex, endIndex } = item.updateParagraphStyle.range;
    expect(d.text.slice(startIndex - 1, endIndex - 1)).toMatch(
      /🌤️ 測試|研究問題|分析與反思/,
    );
  }
  expect(d.text).not.toContain("\u0007");
});
test("連結使用文獻標題和日誌標籤，不匯出整筆原始記錄", () => {
  const p = demo(true);
  p.sources = [{ ...newSource(), title: "期刊甲" }];
  p.logs = [{ ...newLog(), goal: "訪談", raw: "不公開的內容" }];
  p.claims = [
    {
      ...newClaim(),
      statement: "某主張",
      support: [p.sources[0].id],
      against: [p.logs[0].id],
    },
  ];
  const row = extractTables(p)
    .find((t) => t.name === "主張與證據")!
    .rows[0].join(" ");
  expect(row).toContain("期刊甲");
  expect(row).toContain("訪談");
  expect(row).not.toContain("不公開");
});
