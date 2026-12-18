import { expect, test } from "vitest";
import {
  demo,
  newSource,
  newClaim,
  newLog,
  uuid,
  dropEvidence,
  restore,
  type Project,
} from "./model";
import {
  sourceEdit,
  sourceStatus,
  audit,
  duplicates,
  normalizedDoi,
  planOf,
  differentPlan,
  reconcile,
} from "./trace";
import { quality, quartiles, midRanks, spearman, categories } from "./explore";
import { buildPacket } from "./review";
import { analyse, parseTable } from "./data";
import { ranks } from "./comparisons";
function research() {
  const p = demo(false),
    a = { ...newSource(), title: "A", finding: "私人摘錄", doi: "10.1234/ABC" },
    b = { ...newSource(), title: "B", finding: "異議" },
    l = { ...newLog(), goal: "對照", raw: "私人原表" };
  p.sources = [a, b];
  p.logs = [l];
  p.comparisons = [
    {
      lens: "公平",
      left: a.id,
      right: b.id,
      verdict: "條件不同",
      reason: "時間",
      gap: "何時",
    },
  ];
  p.ideas = [
    {
      id: uuid(),
      text: "預期",
      method: p.method,
      timing: "事前預測",
      basis: [a.id],
      challenge: "反向",
    },
  ];
  p.claims = [
    {
      ...newClaim(),
      ideaId: p.ideas[0].id,
      statement: "可能造成改變",
      support: [a.id, l.id],
      against: [b.id],
      reason: "可查",
      links: { [b.id]: "第12頁" },
    },
  ];
  return p;
}
test("同一 DOI、全形標題重複，關鍵來源改動撤銷原確認", () => {
  const a = {
    ...newSource(),
    title: "Ａ B",
    doi: "https://doi.org/10.1234/ABC",
    cited: true,
    checked: true,
  };
  const b = { ...newSource(), doi: "doi: 10.1234/abc" },
    c = { ...newSource(), title: "ab" };
  expect(duplicates([a, b, c]).size).toBe(3);
  expect(normalizedDoi("javascript:123")).toBe("");
  expect(sourceEdit(a, { finding: "更改" })).toMatchObject({
    cited: false,
    checked: false,
  });
  expect(sourceStatus(a)).toBe("待補書目");
});
test("修訂文獻後只標示相依的對照、假說與主張，保留原文", () => {
  const p = research();
  p.claims.push({ ...newClaim(), support: [p.logs[0].id], reason: "另一條" });
  const next = {
    ...p,
    sources: [{ ...p.sources[0], title: "修訂" }, p.sources[1]],
  };
  reconcile(p, next, false);
  expect(next.comparisons?.[0]).toMatchObject({ stale: true, gap: "何時" });
  expect(next.ideas?.[0].stale).toBe(true);
  expect(next.claims[0].stale).toBe(true);
  expect(next.claims[1].stale).toBeFalsy();
  expect(p.claims[0].stale).toBeUndefined();
  const next2 = {
    ...next,
    claims: next.claims.map((c) => ({ ...c, stale: false })),
  };
  reconcile(next, next2, false);
  expect(next2.claims[0].stale).toBe(false);
});
test("刪除來源解除連結、註記、假說依據及文獻對照，拒絕孤立編號", () => {
  const p = research(),
    clean = dropEvidence(dropEvidence(p, p.sources[0].id), p.sources[1].id);
  const copied = restore(JSON.stringify(clean));
  expect(copied.claims[0].links).toEqual({});
  expect(copied.ideas?.[0].basis).toEqual([]);
  expect(copied.comparisons).toEqual([]);
  expect(copied.claims[0].support).toEqual([p.logs[0].id]);
  for (const patch of [{ ideaId: uuid() }, { links: { [uuid()]: "不相符" } }])
    expect(() =>
      restore(JSON.stringify({ ...p, claims: [{ ...p.claims[0], ...patch }] })),
    ).toThrow();
});
test("一致性檢查辨認因果、反證、假說缺口並能精準導向", () => {
  const p = research(),
    hits = audit(p);
  for (const target of [
    "claim-text",
    "claim-response",
    "claim-idea",
    "link-notes",
  ])
    expect(
      hits.some((v) => v.target === target && v.claim === p.claims[0].id),
    ).toBe(true);
  expect(audit(demo(true)).some((v) => v.section === "假說")).toBe(false);
});
test("送審摘要需選取且不送原表和閱讀筆記", () => {
  const p = research();
  expect(JSON.stringify(buildPacket(p, "A", "", ["研究問題"]))).not.toContain(
    "第12頁",
  );
  const summary = JSON.stringify(buildPacket(p, "A", "", ["證據關聯摘要"]));
  expect(summary).toContain("第12頁");
  expect(summary).not.toMatch(/私人/);
});
test("分組獨立圍籬、重複及排除交疊時仍保留可用值", () => {
  const t = parseTable(
    "組,值\nA,1\nA,2\nA,2\nA,2\nA,40\nB,50\nB,60\nB,NA\nB,NA",
  );
  const a = analyse(t, "分組", 0, 1),
    q = quality(t, a, "分組", false, false);
  expect(q.boxes[0]).toMatchObject({ low: 2, high: 2, width: 0 });
  expect([...q.unusual]).toEqual([2, 6]);
  expect(q.copies).toHaveLength(3);
  expect(a.points).toHaveLength(7);
  expect(quartiles([1, 2, 3, 4])).toMatchObject({
    low: 1.75,
    high: 3.25,
    mid: 2.5,
  });
  expect(quality(t, a, "分組", false, true).boxes).toHaveLength(0);
});
test("配對只查差值，名目資料使用有效分母，舊分析條件改變可追溯", () => {
  const t = parseTable("a,b\n1,2\n2,3\n3,4\n4,5\n5,30"),
    a = analyse(t, "散布", 0, 1);
  expect([...quality(t, a, "散布", true, false).unusual]).toEqual([6]);
  const freq = categories(parseTable("組,讀數\n甲,1\n甲,2\n乙,3\nNA,4"), 0);
  expect(freq.n).toBe(3);
  expect(freq.rows[0].percent).toBe("66.667");
  const p = research(),
    table: NonNullable<Project["logs"][number]["table"]> = {
      mode: "散布",
      x: 0,
      y: 1,
      raw: "a,b\n1,2",
      plan: planOf(p),
    };
  p.logs[0].table = table;
  p.f.stat_scale = "有序等級";
  expect(differentPlan(p, table)).toBe(true);
  expect(audit(p).find((v) => v.message.includes("統計設定"))?.log).toBe(
    p.logs[0].id,
  );
});
test("含同分的 Spearman、常數欄與第一組秩二列方向", () => {
  const assoc = (rows: string) =>
    spearman(analyse(parseTable("X,Y\n" + rows), "散布", 0, 1)).rho;
  expect(midRanks([3, 1, 1, 4])).toEqual([3, 1.5, 1.5, 4]);
  expect(assoc("1,4\n2,3\n2,2\n3,1\nNA,3")).toBeCloseTo(-0.948683298, 7);
  expect(assoc("1,1\n1,2\n1,3")).toBeNull();
  expect(
    ranks(analyse(parseTable("g,y\nA,1\nA,2\nB,3\nB,4"), "分組", 0, 1)).detail,
  ).toContain("秩二列相關 = -1");
});
