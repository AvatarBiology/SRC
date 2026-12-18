import stats from "jstat";
import { type View, type Analysis, fmt } from "./data";
export type Interval = {
  label: string;
  estimate: number;
  lo: number;
  hi: number;
  se: number;
  df: number;
  t?: number;
  p?: number;
  effect?: number;
};
function interval(
  label: string,
  estimate: number,
  se: number,
  df: number,
  test = false,
  effect?: number,
): Interval {
  if (!(se > 0) || !Number.isFinite(se) || df < 1 || !Number.isFinite(df))
    throw Error("資料變異不足，無法可靠估計標準誤。");
  const margin = stats.studentt.inv(0.975, df) * se;
  const t = estimate / se;
  const p = t === 0 ? 1 : Math.min(1, 2 * stats.studentt.cdf(-Math.abs(t), df));
  if (
    !Number.isFinite(margin) ||
    !Number.isFinite(t) ||
    !Number.isFinite(p) ||
    margin <= 0 ||
    estimate + margin === estimate ||
    p < 0
  )
    throw Error("數值精度不足。請檢查單位或重新縮放。");
  return {
    label,
    estimate,
    lo: estimate - margin,
    hi: estimate + margin,
    se,
    df,
    ...(test ? { t, p, effect } : {}),
  };
}
export function infer(mode: View, a: Analysis) {
  if (mode === "分布") {
    const s = a.stats;
    if (!s.sd) throw Error("至少需要兩筆有效且有變化的數值。");
    return interval("母體平均數", s.mean, s.sd / Math.sqrt(s.n), s.n - 1);
  }
  if (mode === "散布") {
    const d = a.points.map((p) => p.y - p.x),
      n = d.length;
    if (n < 2 || d.every((v) => v === d[0]))
      throw Error("至少需要兩對完整資料，且差值須有變化。");
    const mean = d.reduce((s, v) => s + v, 0) / n,
      sd = Math.sqrt(d.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1));
    return interval(
      "配對 t 檢定",
      mean,
      sd / Math.sqrt(n),
      n - 1,
      true,
      mean / sd,
    );
  }
  if (a.groups.length !== 2) throw Error("Welch 比較只適用於兩個有效組別。");
  const [x, y] = a.groups;
  if (!x.sd || !y.sd)
    throw Error("本練習要求兩組各有至少兩筆有效資料，且組內讀值有變化。");
  const ax = x.sd / Math.sqrt(x.n),
    ay = y.sd / Math.sqrt(y.n),
    se = Math.hypot(ax, ay);
  const df = 1 / ((ax / se) ** 4 / (x.n - 1) + (ay / se) ** 4 / (y.n - 1));
  const pooled =
    Math.hypot(x.sd * Math.sqrt(x.n - 1), y.sd * Math.sqrt(y.n - 1)) /
    Math.sqrt(x.n + y.n - 2);
  return interval(
    "Welch t 檢定",
    x.mean - y.mean,
    se,
    df,
    true,
    (x.mean - y.mean) / pooled,
  );
}
export const pText = (p: number) => (p < 0.0001 ? "< 0.0001" : "= " + fmt(p));
export function summary(v: Interval, mode: View, direction: string) {
  return [
    v.label + " · " + direction + " = " + fmt(v.estimate),
    "95% 信賴區間 [" + fmt(v.lo) + ", " + fmt(v.hi) + "]",
    "SE = " + fmt(v.se) + "，df = " + fmt(v.df),
    ...(v.p === undefined
      ? []
      : [
          "雙尾 t = " + fmt(v.t!) + "，p " + pText(v.p),
          (mode === "分組"
            ? "Cohen’s d（合併標準差）"
            : "Cohen’s dz（差值標準差）") +
            " = " +
            fmt(v.effect!),
        ]),
  ].join("\n");
}
