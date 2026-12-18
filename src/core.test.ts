import { expect, test } from "vitest";
import { analyse, parseTable, practice, snapshot } from "./data";
import {
  demo,
  restore,
  newLog,
  newSource,
  newClaim,
  planKey,
  dropEvidence,
  methods,
} from "./model";
import { inspect, readiness, type Sheet } from "./precheck";
import { diagnose, mentor, followUp } from "./mentor";
import { extractTables } from "./google/workspace";
test("引導隨方法、風險和範圍改變，並提示因果問題", () => {
  const p = demo(false);
  p.f.question = "影片會造成所有人記不住課本嗎？";
  expect(diagnose(p)[0].tip).toContain("因果");
  expect(followUp("全球所有學生一定會選擇相同答案", 0)).toContain("例外");
  p.method = "調查研究";
  expect(diagnose(p)[1].target).toBe("method");
  p.f[planKey(p, 4)] = "yes";
  expect(diagnose(p)[1].target).toBe("deadline");
  p.stage = 2;
  expect(
    new Set(methods.map((method) => mentor({ ...p, method }, 2).question)).size,
  ).toBe(7);
});
test("比較需參考實際筆記，反證能改變追問", () => {
  const p = demo(true);
  const first = {
    ...newSource(),
    title: "閱讀時的視線",
    finding: "跳行",
    limit: "年齡",
  };
  const log = { ...newLog(), goal: "反向材料", raw: "第2頁" };
  p.logs = [log];
  p.sources = [first, { ...newSource(), title: "短文" }];
  p.stage = 1;
  expect(mentor(p, 0).focus).toBe("短文");
  expect(diagnose(p)[2].tip).toContain(first.title);
  p.stage = 4;
  p.claims = [
    {
      ...newClaim(),
      statement: "閱讀表現",
      support: [first.id],
      against: [log.id],
    },
  ];
  expect(mentor(p, 0).question).toContain("反向材料");
  expect(mentor(dropEvidence(p, first.id), 0).question).toContain("地圖");
});
test("讀入有引號、BOM、換行、分號和 tab 的資料", () => {
  expect(parseTable('\ufeffa,b\r\n"測試,\n甲",1\r\n').rows).toEqual([
    ["測試,\n甲", "1"],
  ]);
  expect(parseTable("甲\t乙\nA\t5").headers).toHaveLength(2);
  expect(parseTable("a;b\n1;2").headers).toHaveLength(2);
  expect(parseTable("值\n1\n2").rows).toHaveLength(2);
});
test("破損表格與超量資料會停止分析", () => {
  for (const raw of [
    "a,a\nx,x",
    "a,b\nx,x\nx",
    'a,b\nx,"x',
    "a\n" + "1\n".repeat(3001),
    "a\n" + "1".repeat(250001),
    "a,\nx,y",
  ])
    expect(() => parseTable(raw)).toThrow();
});
test("分組不忽略零值，正確計算樣本標準差及排除筆數", () => {
  const a = analyse(
    parseTable("組,數字\nA,0\nA,2\nB,4\nB,NA\nC,5m\n,3"),
    "分組",
    0,
    1,
  );
  expect(a.stats).toMatchObject({ n: 3, mean: 2, median: 2, sd: 2 });
  expect(a.groups[0].sd).toBeCloseTo(Math.SQRT2);
  expect(a.groups[1].sd).toBeNull();
  expect(a.skipped.map((v) => v.row)).toEqual([5, 6, 7]);
  expect(a.bins.flatMap((b) => b.rows)).toEqual([2, 3, 4]);
});
test("散布配對刪除、負相關、定值和小樣本", () => {
  const r = (rows: string) =>
    analyse(parseTable("x,y\n" + rows), "散布", 0, 1).r;
  expect(r("0,3\n1,2\n2,1\nNA,0")).toBeCloseTo(-1);
  expect(r("0,3\n1,3\n2,3")).toBeNull();
  expect(r("1,4\n5,3")).toBeNull();
  expect(() => analyse(parseTable(practice), "散布", 2, 2)).toThrow();
});
test("原表可隨備份復原，匯出文字不帶出原始儲存格", () => {
  const p = demo(false),
    raw = "x,y\n不應匯出,1\n甲,2";
  const t = parseTable(raw);
  p.logs = [
    {
      ...newLog(),
      goal: "觀察",
      raw: snapshot(t, "分布", 0, 1, analyse(t, "分布", 0, 1)),
      table: { raw, x: 0, y: 1, mode: "分布" },
    },
  ];
  const restored = restore(JSON.stringify(p));
  expect(restored.logs[0].table?.raw).toBe(raw);
  expect(JSON.stringify(extractTables(restored))).not.toContain("不應匯出");
  expect(() =>
    restore(
      JSON.stringify({
        ...p,
        logs: [{ ...p.logs[0], table: { raw: "", x: -1, y: 0, mode: "分布" } }],
      }),
    ),
  ).toThrow();
});
const pages = (): Sheet[] =>
  [
    "壹、前言 貳、文獻探討 王小明（2024） 原文",
    "參、研究方法",
    "肆、研究分析與結果 伍、研究結論與建議",
    "陸、參考文獻 王小明（2024） 閱讀實驗",
  ].map((body, i) => ({
    body: body + " 測試用文字".repeat(5),
    top: "校園閱讀",
    bottom: String(i + 1),
    a4: true,
  }));
test("投稿比對章節與書目，缺漏可定位到頁", () => {
  const p = demo(true),
    data = pages();
  p.sources = [
    {
      ...newSource(),
      author: "王小明",
      year: "2024",
      title: "閱讀實驗",
      cited: true,
    },
  ];
  const run = () => inspect(p, data, "校園閱讀");
  expect(run().some((v) => v.status === "核對")).toBeFalsy();
  data[1].bottom = "3";
  data[0].top = "不同標題";
  data[2].a4 = false;
  data[3].body = "陸、參考文獻 未列入原篇名";
  const result = run();
  expect(result.find((v) => v.label === "頁尾頁碼")?.detail).toContain(
    "第 2 頁",
  );
  expect(result.find((v) => v.label === "頁首篇名")?.detail).toContain(
    "第 1 頁",
  );
  expect(result.find((v) => v.label === "紙張尺寸")?.detail).toContain(
    "第 3 頁",
  );
  expect(result.find((v) => v.label === "內文與書目")?.detail).toContain(
    "文末篇名待查",
  );
});
test("順序、疑似身分與影像頁保守處理", () => {
  const p = demo(true);
  const data = pages().reverse();
  data[1].body += " 姓名：示範";
  const result = inspect(p, data, "");
  expect(result.find((v) => v.label === "六大架構")?.status).toBe("核對");
  expect(result.find((v) => v.label === "匿名檢視")?.detail).toContain(
    "第 2 頁",
  );
  expect(
    inspect(p, [{ ...data[0], body: "" }], "").map((v) => v.label),
  ).toEqual(["檔案頁數", "紙張尺寸", "文字不足"]);
});
test("科展不套用小論文頁數與章節規定", () => {
  const p = demo(false);
  const checks = inspect(p, pages().slice(0, 2), "");
  expect(checks.find((v) => v.label === "檔案頁數")?.status).toBe("人工");
  expect(checks.some((v) => v.label === "六大架構")).toBe(false);
  expect(readiness(p).map((v) => v[1])).toContain(2);
});
test("極小數值不會當作零，三位數以上的書目量提醒比對範圍", () => {
  expect(
    analyse(parseTable("讀數\n1e-999\n0\n2"), "分布", 0, 0).stats,
  ).toMatchObject({ mean: 1, n: 2 });
  const p = demo(true);
  p.sources = Array.from({ length: 101 }, () => ({
    ...newSource(),
    cited: true,
  }));
  expect(
    inspect(p, pages(), "").find((v) => v.label === "比對範圍")?.detail,
  ).toContain("其餘 1 筆");
});
