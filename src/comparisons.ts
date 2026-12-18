import stats from "jstat";
import { type Analysis, fmt, type View } from "./data";
import { goals, units, scales, shapes } from "./learning";
import type { Project } from "./model";
import { pText } from "./infer";

export type TestKind = "welch" | "ranks" | "sign";
export function suggest(
  p: Project,
  mode: View,
  a: Analysis,
): TestKind | undefined {
  const f = p.f;
  const group = mode === "分組",
    pair = mode === "散布",
    many = group && a.groups.length >= 3;
  if ((!pair && !group) || (group && a.groups.length < 2)) return;
  if (
    (f.stat_aim && f.stat_aim !== goals[many ? 2 : 1]) ||
    (f.stat_unit && f.stat_unit !== units[pair ? 2 : 1])
  )
    return;
  if (f.stat_scale === scales[2]) return;
  if (
    f.stat_scale === scales[1] ||
    (f.stat_scale === scales[0] && f.stat_shape === shapes[2])
  ) {
    if (!f.stat_unit || !f.stat_aim) return;
    return pair ? "sign" : "ranks";
  }
  if (
    many &&
    (!f.stat_scale || f.stat_scale === scales[0]) &&
    (!f.stat_shape || f.stat_shape === shapes[1])
  )
    return "welch";
}
export type Result = {
  label: string;
  stat: string;
  method: string;
  p: number;
  detail: string;
};
export function describeResult(v: Result) {
  return [
    v.label + " · " + v.method,
    v.stat + "，p " + pText(v.p),
    v.detail,
  ].join("\n");
}
function checked(v: Result) {
  if (
    !Number.isFinite(v.p) ||
    v.p < 0 ||
    v.p > 1 ||
    /NaN|Infinity/.test(v.stat)
  )
    throw Error("數值精度不足，請檢查資料尺度及單位。");
  return v;
}
export function welch(a: Analysis) {
  const g = a.groups,
    k = g.length;
  if (k < 3 || g.some((x) => x.n < 2 || !x.sd))
    throw Error(
      "本工具的 Welch ANOVA 需三組以上，每組至少兩筆且組內有變異。請核對有效筆數。",
    );
  // Welch (1951), one-way means with separate group variance estimates.
  const w = g.map((x) => x.n / x.sd! ** 2),
    sum = w.reduce((u, v) => u + v, 0);
  const center = g[0].mean;
  const mean = g.reduce((s, x, i) => s + (w[i] / sum) * (x.mean - center), 0);
  const correction =
    g.reduce((s, x, i) => s + (1 - w[i] / sum) ** 2 / (x.n - 1), 0) /
    (k * k - 1);
  const df1 = k - 1,
    df2 = 1 / (3 * correction);
  const F =
    g.reduce((s, x, i) => s + w[i] * (x.mean - center - mean) ** 2, 0) /
    (df1 * (1 + 2 * (k - 2) * correction));
  const p = F === 0 ? 1 : stats.centralF.cdf(1 / F, df2, df1);
  return checked({
    label: "Welch 單因子變異數分析",
    stat: "F(" + df1 + ", " + fmt(df2) + ") = " + fmt(F),
    method: "近似 F 分布",
    p,
    detail:
      "比較 " +
      k +
      " 組平均數，分母自由度依各組變異和樣本數調整。整體檢定無法指出哪兩組不同。",
  });
}
export function signs(a: Analysis) {
  const up = a.points.filter((v) => v.y > v.x).length,
    down = a.points.filter((v) => v.y < v.x).length;
  const m = Math.min(up, down),
    n = up + down;
  if (!n) throw Error("所有完整配對皆持平，沒有可檢定的非零變化。");
  const p =
    2 * m >= n - 1 ? 1 : Math.min(1, 2 * stats.ibeta(0.5, n - m, m + 1));
  return checked({
    label: "配對符號檢定",
    stat: "上升 " + up + "，下降 " + down + "，持平 " + (a.points.length - n),
    p,
    method: "精確二項雙尾",
    detail:
      "以 " +
      n +
      " 對非零變化檢查上升和下降機會是否相同。持平不計入，無法解釋改變幅度。非零配對中上升比例 " +
      fmt((100 * up) / n) +
      "%。",
  });
}
// Under exchangeability all assignments of the observed ranks to fixed group sizes are equally likely.
// Twice the midranks are integers, including for tied observations.
function exact(ranks: number[], ns: number[], observed: number) {
  const n = ranks.length;
  let ways = 1,
    left = n;
  for (const size of ns) {
    for (let j = 1; j <= Math.min(size, left - size); j++) {
      ways *= (left - j + 1) / j;
      if (ways > 50000.01) return;
    }
    left -= size;
  }
  if (n > 80) return;
  const counts = ns.slice(),
    sums = ns.map(() => 0);
  let total = 0,
    above = 0;
  function assign(i: number) {
    if (i === n) {
      const score = sums.reduce((z, s, j) => z + (s * s) / ns[j], 0);
      if (score >= observed - 1e-8) above++;
      total++;
      return;
    }
    for (let j = 0; j < ns.length; j++)
      if (counts[j]) {
        counts[j]--;
        sums[j] += ranks[i];
        assign(i + 1);
        counts[j]++;
        sums[j] -= ranks[i];
      }
  }
  assign(0);
  return above / total;
}
export function ranks(a: Analysis) {
  const ns = a.groups.map((g) => g.n),
    k = ns.length,
    n = a.points.length;
  if (k < 2 || Math.min(...ns) < 2)
    throw Error("請提供至少兩組資料，本工具每組至少需要兩筆有效觀察。");
  const indices = new Map(a.groups.map((g, i) => [g.name, i]));
  const sorted = a.points.slice().sort((u, v) => u.y - v.y);
  const sums = ns.map(() => 0),
    values: number[] = [];
  let ties = 0;
  for (let i = 0; i < n;) {
    let j = i + 1;
    while (j < n && sorted[j].y === sorted[i].y) j++;
    const t = j - i,
      mid = i + j + 1;
    ties += t ** 3 - t;
    for (; i < j; i++) {
      sums[indices.get(sorted[i].group)!] += mid;
      values.push(mid);
    }
  }
  const adjust = 1 - ties / (n ** 3 - n);
  if (adjust <= 0) throw Error("所有數值同分，無法比較秩次。");
  const score = sums.reduce((z, r, i) => z + (r * r) / ns[i], 0);
  const permutation = exact(values, ns, score);
  const insufficient = k === 2 ? 10 : 5;
  if (permutation === undefined && Math.min(...ns) < insufficient)
    throw Error(
      "排列數超過本機精確計算範圍，近似法每組需至少 " +
        insufficient +
        " 筆。請與老師核對小樣本方法。",
    );
  const method =
    permutation !== undefined
      ? "精確排列（含同分）"
      : k === 2
        ? "常態近似，含連續性與同分校正"
        : "卡方近似，含同分校正";
  const detail =
    "依原表各組首次有效出現順序，平均秩為 " +
    sums.map((r, i) => fmt(r / 2 / ns[i])).join("、") +
    "。組間分布形狀不同時，不能直接推論中位數差異。";
  if (k === 2) {
    const prod = ns[0] * ns[1],
      u = (sums[0] - ns[0] * (ns[0] + 1)) / 2;
    const z =
      Math.max(0, Math.abs(u - prod / 2) - 0.5) /
      Math.sqrt((prod * (n + 1) * adjust) / 12);
    return checked({
      label: "Mann–Whitney U 檢定",
      method: method + " · 雙尾",
      stat: "第一組 U = " + fmt(u),
      p: permutation ?? Math.min(1, 2 * stats.normal.cdf(-z, 0, 1)),
      detail:
        detail +
        " 秩二列相關 = " +
        fmt((2 * u) / prod - 1) +
        "。正值表示第一組較高的跨組配對多於較低的配對，同分不偏向任一組。",
    });
  }
  const h = Math.max(0, (3 * score) / (n * (n + 1)) - 3 * (n + 1)) / adjust;
  return checked({
    label: "Kruskal–Wallis 檢定",
    method,
    stat:
      "H = " + fmt(h) + (permutation === undefined ? "，df = " + (k - 1) : ""),
    p: permutation ?? Math.max(0, 1 - stats.chisquare.cdf(h, k - 1)),
    detail,
  });
}
