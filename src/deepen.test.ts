import { test, expect } from "vitest";
import { demo, methods, restore, uuid } from "./model";
import {
  bank,
  optionsFor,
  skillLevels,
  keyFor,
  summaryLabel,
  difficult,
} from "./concepts";
import { second, metrics, pairedRounds } from "./trial";
import { buildPacket, book, type Attempt } from "./review";
import { welch, ranks, signs, suggest } from "./comparisons";
import { analyse, parseTable, snapshot } from "./data";
import { goals, units, scales, shapes } from "./learning";

const group = (...groups: number[][]) =>
  analyse(
    {
      headers: ["組", "值"],
      rows: groups.flatMap((g, i) => g.map((v) => [String(i), String(v)])),
    },
    "分組",
    0,
    1,
  );
const a = group([1, 2, 3], [4, 5, 6], [7, 8, 9]);
test("題庫覆蓋各階段及方法，所有錯誤選項有診斷回應", () => {
  expect(new Set(bank.map((c) => c.id)).size).toBe(19);
  for (const method of methods)
    for (let stage = 0; stage < 6; stage++)
      expect(
        optionsFor({ ...demo(false), method, stage }).length,
      ).toBeGreaterThan(0);
  for (const c of bank) {
    expect(c.options[c.correct]).toBeDefined();
    expect(new Set(c.options.map((v) => v[1])).size).toBe(3);
    expect(second[c.id]).toBeTruthy();
    expect(c.transfer).not.toBe(second[c.id]);
  }
});
test("專案備份保留作答，送審摘要不含答案與其他方法", () => {
  const p = demo(false);
  for (const c of bank.filter((c) => c.method)) {
    p.f[keyFor(c) + "text"] = "私人內容";
    p.f[keyFor(c) + "level"] = skillLevels[0];
  }
  const restored = restore(JSON.stringify(p));
  expect(buildPacket(restored, "A", "", []).sections).toEqual([]);
  const list = buildPacket(restored, "A", "", [summaryLabel]).sections;
  expect(JSON.stringify(list)).not.toContain("私人內容");
  expect(difficult(list).map((c) => c.id)).toEqual(["confound"]);
});
test("同題同組才配對，舊班級相容，排除空集合", () => {
  const v: Attempt = {
    id: uuid(),
    date: new Date().toISOString(),
    round: "初次",
    alias: "A",
    topic: "pairs",
    seconds: 10,
    repeats: 0,
    result: "仍需協助",
    note: "",
  };
  const list: Attempt[] = [
    v,
    { ...v, round: "再試", seconds: 8, result: "能獨立說明" },
    { ...v, alias: "B" },
    { ...v, topic: "ranks" },
  ];
  expect(pairedRounds(list)).toHaveLength(1);
  expect(metrics(list.slice(0, 2))).toMatchObject({
    median: 9,
    independent: 1,
    n: 2,
  });
  expect(metrics([])).toBeNull();
  const room = { id: uuid(), name: "甲", roster: ["A"], entries: [] };
  expect(book.parse({ rooms: [room] }).rooms[0].attempts).toBeUndefined();
  expect(
    book.safeParse({ rooms: [{ ...room, attempts: [{ ...v, seconds: -1 }] }] })
      .success,
  ).toBe(false);
});
test("Welch 三組 F(2,4) 的解析尾機率、組別順序與變異限制", () => {
  const v = welch(a);
  expect(v.stat).toContain("23.143");
  expect(v.p).toBeCloseTo((4 / (4 + (2 * 162) / 7)) ** 2, 7);
  expect(welch(group([8, 7, 9], [1, 3, 2], [4, 5, 6])).p).toBeCloseTo(v.p, 8);
  expect(welch(group([1, 2, 3], [0, 4], [-2, 2, 6])).p).toBe(1);
  expect(() => welch(group([1, 1], [1, 2], [3, 4]))).toThrow();
});
test("U 雙尾精確排列，含同分與組別對調", () => {
  const v = ranks(group([1, 2, 3], [4, 5, 6]));
  expect(v.stat).toContain("U = 0");
  expect(v.p).toBeCloseTo(0.1);
  expect(ranks(group([4, 5, 6], [1, 2, 3])).p).toBe(v.p);
  expect(ranks(group([1, 1], [2, 2])).p).toBeCloseTo(1 / 3);
  expect(ranks(group([1, 2], [1, 2])).p).toBe(1);
  expect(() => ranks(group([1, 1], [1, 1]))).toThrow();
});
test("Kruskal–Wallis 使用同分修正、精確排列或卡方近似", () => {
  const v = ranks(group([1, 1, 1], [2, 2, 2], [2, 2]));
  expect(v.stat).toContain("H = 7");
  expect(v.p).toBeCloseTo(2 / 56);
  const w = ranks(group(Array(5).fill(1), Array(5).fill(2), Array(5).fill(3)));
  expect(w.stat).toContain("H = 14");
  expect(w.p).toBeCloseTo(Math.exp(-7), 7);
  expect(() =>
    ranks(group([1, 2], Array(12).fill(2), Array(9).fill(3))),
  ).toThrow();
});
test("U 大樣本連續性校正，拒絕太小且超出排列範圍的資料", () => {
  const x = Array.from({ length: 10 }, (_, i) => i);
  expect(
    ranks(
      group(
        x,
        x.map((v) => v + 10),
      ),
    ).p,
  ).toBeCloseTo(0.0001826718, 8);
  expect(() => ranks(group([1, 2, 3], Array(100).fill(4)))).toThrow();
});
test("符號檢定排除持平和缺對，順序尺度不輸出 Pearson 或算術平均", () => {
  const t = parseTable("前,後\n1,2\n2,3\n3,4\n4,5\n5,4\n3,3\nNA,2");
  const data = analyse(t, "散布", 0, 1);
  expect(signs(data).p).toBeCloseTo(12 / 32);
  expect(signs(data).stat).toContain("持平 1");
  expect(snapshot(t, "散布", 0, 1, data, true)).not.toMatch(/平均|Pearson/);
  expect(() =>
    signs(analyse(parseTable("前,後\n2,2"), "散布", 0, 1)),
  ).toThrow();
});
test("方法只在條件符合時出現，排除群聚、類別及計畫組數不符", () => {
  const p = demo(false);
  expect(suggest(p, "分組", a)).toBe("welch");
  p.f = { stat_unit: units[1], stat_aim: goals[2], stat_scale: scales[1] };
  expect(suggest(p, "分組", a)).toBe("ranks");
  p.f.stat_aim = goals[1];
  expect(suggest(p, "分組", a)).toBeUndefined();
  p.f.stat_unit = units[2];
  expect(suggest(p, "散布", a)).toBe("sign");
  p.f.stat_scale = scales[0];
  p.f.stat_shape = shapes[2];
  expect(suggest(p, "散布", a)).toBe("sign");
  p.f.stat_unit = units[3];
  expect(suggest(p, "散布", a)).toBeUndefined();
  p.f.stat_scale = scales[2];
  p.f.stat_unit = units[1];
  p.f.stat_aim = goals[2];
  expect(suggest(p, "分組", a)).toBeUndefined();
});
