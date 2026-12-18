import { test, expect } from "vitest";
import {
  demo,
  restore,
  dropEvidence,
  newSource,
  newClaim,
  newLog,
  planKey,
  methods,
  type Project,
} from "./model";
import {
  designAudit,
  goals,
  units,
  scales,
  shapes,
  strategy,
  learning,
  dataWarnings,
  probeAnswer,
  question,
} from "./learning";
import { reportText } from "./Reflection";
import { extractTables } from "./google/workspace";
import { analyse, parseTable } from "./data";
test("七種設計各自檢查三項方法，識別重複和不當因果", () => {
  const p = demo(false);
  expect(
    new Set(methods.map((method) => designAudit({ ...p, method }).rows[0].name))
      .size,
  ).toBe(7);
  p.f.question = "走路會造成溫度變化嗎？";
  p.f[planKey(p, 0)] = "午間";
  p.f[planKey(p, 1)] = "午間";
  expect(designAudit(p).rows.map((v) => v.state)).toEqual([
    "內容重複",
    "內容重複",
    "待規劃",
  ]);
  expect(designAudit(p).flags.join()).toContain("因果");
  expect(designAudit({ ...p, method: "調查研究" }).flags.join()).toContain(
    "許可",
  );
});
function fixture() {
  const p = demo(true),
    a = { ...newSource(), title: "文章 A", finding: "發現甲" },
    b = { ...newSource(), title: "文章 B", finding: "發現乙" };
  p.sources = [a, b];
  p.comparisons = [
    {
      left: a.id,
      right: b.id,
      lens: "評量方式",
      verdict: "條件不同",
      reason: "時間不同",
    },
  ];
  return p;
}
test("文獻對照在還原、選擇性匯出與刪除時保持一致", () => {
  const p = restore(JSON.stringify(fixture()));
  expect(learning(p)[1].level).toBe(2);
  expect(extractTables(p).find((v) => v.name === "觀點矩陣")?.rows[0]).toEqual([
    "評量方式",
    "文章 A",
    "文章 B",
    "條件不同",
    "時間不同",
  ]);
  const next = dropEvidence(p, p.sources[1].id);
  expect(next.comparisons).toEqual([]);
  expect(next.sources[0].title).toBe("文章 A");
  expect(learning(next)[1].level).toBe(1);
  p.comparisons![0].right = p.sources[0].id;
  expect(() => restore(JSON.stringify(p))).toThrow();
});
test("舊版備份可讀，不合理的成長紀錄會被拒絕", () => {
  const p = restore(JSON.stringify(demo(false)));
  expect(p.milestones).toBeUndefined();
  p.milestones = [
    {
      date: "2026-12-18",
      method: p.method,
      note: "回顧",
      levels: [1, 2, 3, 4, 1, 1],
    },
  ];
  expect(() => restore(JSON.stringify(p))).toThrow();
});
function stats(a: number, s: number, u: number, d: number): Project {
  const p = demo(false);
  p.f = {
    stat_aim: goals[a],
    stat_scale: scales[s],
    stat_unit: units[u],
    stat_shape: shapes[d],
  };
  return p;
}
test("相同兩組數值，配對、獨立與群聚會得到不同方向", () => {
  expect(strategy(stats(1, 0, 1, 1)).name).toContain("Welch");
  expect(strategy(stats(1, 0, 2, 1)).name).toContain("配對 t");
  expect(strategy(stats(1, 0, 3, 1)).name).toContain("群聚");
  expect(strategy(stats(1, 0, 0, 1)).name).toContain("分析單位");
  expect(strategy(stats(1, 0, 2, 0)).name).toContain("差值");
  expect(strategy(stats(1, 0, 1, 2)).name).toContain("偏斜");
});
test("類別和等級避免直接當連續數值解讀", () => {
  expect(strategy(stats(1, 2, 2, 0)).why).toContain("McNemar");
  expect(strategy(stats(2, 1, 1, 0)).name).toContain("Kruskal");
  expect(strategy(stats(3, 1, 1, 0)).name).toContain("Spearman");
  expect(strategy(stats(3, 0, 1, 0)).plot).toBe("散布");
  expect(strategy(demo(false)).plot).toBeNull();
});
test("實際表格與預期組數、配對不一致時提示", () => {
  const a = analyse(parseTable("組,數\nA,1\nB,NA"), "分組", 0, 1);
  const advice = dataWarnings(stats(1, 0, 2, 1), "分組", a).join();
  expect(advice).toContain("配對");
  expect(advice).toContain("有效組數");
  expect(advice).toContain("僅一筆");
});
test("評審依證據和反例追問，保留歷次練習進度", () => {
  const p = fixture(),
    c = {
      ...newClaim(),
      statement: "讀者理解不同",
      support: [p.sources[0].id],
      against: [p.sources[1].id],
    };
  p.claims = [c];
  expect(question(p, 2)).toContain("文章 A");
  expect(question(p, 3)).toContain("文章 B");
  expect(probeAnswer("讀了12份", 2)).toContain("分母");
  expect(probeAnswer("一定成立", 1)).toContain("反例");
  p.f.archived2 = "yes";
  expect(learning(p)[5].level).toBe(2);
});
test("討論單只包括經選取的問題與活動狀態", () => {
  const p = fixture();
  p.f.askteacher = "如何判斷？";
  p.f.teacherresponse = "教師私密";
  p.f.oral0 = "草稿";
  p.logs = [{ ...newLog(), raw: "敏感欄位" }];
  p.milestones = [
    {
      date: "2026-12-18",
      method: p.method,
      note: "私人反思",
      levels: [1, 1, 1, 1, 1, 1],
    },
  ];
  const text = reportText(p, false);
  expect(text).toContain("如何判斷");
  expect(text).not.toContain(p.f.question);
  expect(text).not.toMatch(/敏感欄位|文章 A|教師私密|草稿|私人反思/);
  expect(reportText(p, true)).toContain(p.f.question);
});
test("保存口試或引導問答不會增加研究決策數", () => {
  const p = demo(false);
  p.decisions = [
    { kind: "defense", date: "2026-12-18", text: "練習" },
    { kind: "mentor", date: "2026-12-18", text: "思考" },
  ];
  expect(learning(p)[3].level).toBe(0);
  p.decisions.push({ date: "2026-12-18", text: "決定重新界定方法" });
  expect(question(p, 4)).toContain("重新界定方法");
  expect(learning(p)[3].level).toBe(1);
});
