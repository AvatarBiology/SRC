import { test, expect } from "vitest";
import { infer, summary, pText } from "./infer";
import { parseTable, analyse, type View } from "./data";
import { demo, methods } from "./model";
import { lesson, needs, helpLabel, reflection } from "./study";
import { related, matches } from "./crossref";
const run = (mode: View, raw: string) =>
  infer(mode, analyse(parseTable("x,y\n" + raw), mode, 0, 1));
test("單組 t 區間與無變異的例外", () => {
  const v = run("分布", "1,1\n2,2\n3,3\n4,4\n5,5");
  expect(v.lo).toBeCloseTo(1.03675684, 5);
  expect(v.hi).toBeCloseTo(4.96324316, 5);
  expect(v.p).toBeUndefined();
  expect(() => run("分布", "1,2\n2,2")).toThrow();
});
test("獨立兩組按首次出現順序，Welch 雙尾與 pooled d", () => {
  const v = run("分組", "乙,1\n甲,4\n乙,2\n甲,5\n乙,3\n甲,6");
  expect(v.estimate).toBe(-3);
  expect(v.effect).toBeCloseTo(-3);
  expect(v.p).toBeCloseTo(0.02131164, 6);
  expect(v.df).toBeCloseTo(4);
  expect(summary(v, "分組", "乙 − 甲")).toContain("乙 − 甲 = -3");
  expect(run("分組", "a,1\na,3\nb,1\nb,3").p).toBe(1);
  expect(pText(1e-7)).toBe("< 0.0001");
  const u = run("分組", "a,1\na,2\na,3\nb,2\nb,4\nb,6\nb,8");
  expect(u.df).toBeCloseTo(4 / (1 / 18 + 25 / 27), 6);
  expect(() => run("分組", "a,1\nb,2\nb,3")).toThrow();
  expect(() => run("分組", "a,1\nb,2\nc,3")).toThrow();
});
test("配對僅採完整列，估計 Y 減 X，排除常數差", () => {
  const v = run("散布", "1,2\n2,4\n3,6\nNA,100");
  expect(v.estimate).toBe(2);
  expect(v.effect).toBeCloseTo(2);
  expect(v.lo).toBeCloseTo(-0.4841377, 5);
  expect(v.p).toBeCloseTo(0.0741799, 6);
  expect(() => run("散布", "1,2\n2,3")).toThrow();
});
test("七種方法分開練習，求助只含目前方法的自評和提問", () => {
  const p = demo(false);
  const keys = methods.map((method) => lesson({ ...p, method }, 2).key);
  expect(new Set(keys).size).toBe(7);
  p.f[keys[0] + "_0"] = "私人筆記";
  p.f[keys[0] + "_level"] = "還需要引導";
  p.f[keys[0] + "_ask"] = "日照？\n資料分析 · 還需要引導";
  expect(reflection(p)).not.toContain("私人筆記");
  expect(needs([{ name: helpLabel, text: reflection(p) }])).toEqual([
    "研究設計",
  ]);
  expect(reflection({ ...p, method: methods[1] })).toBe("");
});
test("只採用可核對的 DOI，引用去重並限制數量", () => {
  expect(
    related(
      [
        { DOI: "10.1234/One" },
        { DOI: "10.1234/two" },
        { DOI: "10.1234/TWO" },
        { DOI: "javascript:x" },
        null,
      ],
      "10.1234/one",
    ),
  ).toEqual(["10.1234/two"]);
  expect(related(undefined, "")).toEqual([]);
  expect(
    matches([{}, null, { DOI: "10.1234/x", title: ["Title"] }]),
  ).toHaveLength(1);
});
