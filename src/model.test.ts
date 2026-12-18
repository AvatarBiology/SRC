import { expect, test } from "vitest";
import {
  create,
  dropEvidence,
  restore,
  summarize,
  newClaim,
  newLog,
  newSource,
  planKey,
} from "./model";
import { percent, linked, warnings } from "./guide";
const news = () => create("測試", "科學展覽", "觀察研究");
test("空白專案從零開始，兩種方法獨立", () => {
  const p = news();
  expect(percent(p)).toBe(0);
  p.f[planKey(p, 0)] = "草稿";
  p.method = "調查研究";
  expect(p.f[planKey(p, 0)]).toBeUndefined();
});
test("備份採新編號，不接受缺漏及外部無效資料", () => {
  const p = news();
  expect(restore(JSON.stringify(p)).id).not.toEqual(p.id);
  expect(() => restore("{}")).toThrow();
  expect(() => restore(JSON.stringify({ ...p, f: { __bad: 123 } }))).toThrow();
  expect(() => restore(JSON.stringify({ ...p, stage: 12 }))).toThrow();
});
test("空白筆記不算有效連結，刪除時清理關聯", () => {
  const p = news(),
    l = newLog(),
    c = newClaim();
  c.support = [l.id];
  p.logs = [l];
  p.claims = [c];
  expect(linked(p, c)).toBe(false);
  l.raw = "測量資料";
  expect(linked(p, c)).toBe(true);
  const n = dropEvidence(p, l.id);
  expect(n.claims[0].support).toHaveLength(0);
  expect(() => restore(JSON.stringify({ ...p, logs: [] }))).toThrow();
});
test("頁數包含附錄且排除重複書目", () => {
  const p = create("測試", "小論文", "文獻分析");
  p.f.pages = "11";
  p.sources = [1, 2, 3].map(() => ({
    ...newSource(),
    author: "作者",
    title: "相同",
    year: "2025",
    cited: true,
  }));
  expect(warnings(p)).toHaveLength(4);
  p.f.pages = "10";
  p.sources.forEach((s, i) => {
    s.title += i;
    s.kind = "期刊";
  });
  expect(warnings(p)).toHaveLength(1);
});
test("樣本標準差、負數、空白和錯誤輸入", () => {
  expect(summarize("1，2 3")).toMatchObject({ mean: 2, median: 2, sd: 1 });
  expect(summarize("-2,0")?.median).toBe(-1);
  expect(summarize("0")?.sd).toBeNull();
  expect(summarize("12abc 3")).toBeNull();
  expect(summarize("")).toBeNull();
});
