import { type Analysis, type Table, type View, fmt, missing } from "./data";
export function quartiles(v: number[]) {
  if (!v.length) throw Error("沒有數值");
  const a = [...v].sort((x, y) => x - y);
  const q = (p: number) => {
    const at = (a.length - 1) * p,
      i = Math.floor(at);
    return a[i] + (a[Math.ceil(at)] - a[i]) * (at - i);
  };
  const low = q(0.25),
    mid = q(0.5),
    high = q(0.75),
    width = high - low;
  return {
    low,
    mid,
    high,
    width,
    min: a[0],
    max: a.at(-1)!,
    left: low - 1.5 * width,
    right: high + 1.5 * width,
  };
}
export function quality(
  table: Table,
  a: Analysis,
  mode: View,
  paired: boolean,
  ordered: boolean,
) {
  const seen = new Map<string, number>(),
    copies: { row: number; first: number }[] = [];
  table.rows.forEach((r, i) => {
    const key = JSON.stringify(r),
      first = seen.get(key);
    if (first) copies.push({ row: i + 2, first });
    else seen.set(key, i + 2);
  });
  const sets = ordered
    ? []
    : mode === "分組"
      ? a.groups.map((g) => ({
          label: g.name,
          values: a.points
            .filter((v) => v.group === g.name)
            .map((v) => ({ row: v.row, n: v.y })),
        }))
      : mode === "散布"
        ? paired
          ? [
              {
                label: "差值 Y − X",
                values: a.points.map((v) => ({ row: v.row, n: v.y - v.x })),
              },
            ]
          : (["x", "y"] as const).map((k) => ({
              label: k.toUpperCase(),
              values: a.points.map((v) => ({ row: v.row, n: v[k] })),
            }))
        : [
            {
              label: "分析數值",
              values: a.points.map((v) => ({ row: v.row, n: v.y })),
            },
          ];
  const boxes = sets.map(({ label, values }) => {
    const q = quartiles(values.map((v) => v.n));
    const flags =
      values.length < 4
        ? []
        : values.filter((v) => v.n < q.left || v.n > q.right);
    return { ...q, label, n: values.length, flags };
  });
  const unusual = new Set(boxes.flatMap((v) => v.flags.map((z) => z.row)));
  return { copies, boxes, unusual };
}
export function midRanks(xs: number[]) {
  const ordered = xs.map((n, i) => ({ n, i })).sort((a, b) => a.n - b.n);
  const out = Array<number>(xs.length);
  for (let i = 0; i < ordered.length;) {
    let j = i + 1;
    while (j < ordered.length && ordered[j].n === ordered[i].n) j++;
    const rank = (i + j + 1) / 2;
    while (i < j) out[ordered[i++].i] = rank;
  }
  return out;
}
export function spearman(a: Analysis) {
  const x = midRanks(a.points.map((v) => v.x)),
    y = midRanks(a.points.map((v) => v.y)),
    m = (x.length + 1) / 2;
  const sum = (v: number[], w: number[]) =>
    v.reduce((n, t, i) => n + (t - m) * (w[i] - m), 0);
  const denom = Math.sqrt(sum(x, x) * sum(y, y));
  return {
    rho:
      denom && x.length >= 3
        ? Math.max(-1, Math.min(1, sum(x, y) / denom))
        : null,
    x,
    y,
  };
}
export function categories(t: Table, y: number) {
  const counts = new Map<string, number>(),
    absent: number[] = [];
  t.rows.forEach((r, i) => {
    if (missing.test(r[y])) absent.push(i + 2);
    else counts.set(r[y], (counts.get(r[y]) || 0) + 1);
  });
  const n = t.rows.length - absent.length;
  const rows = Array.from(counts, ([name, count]) => ({
    name,
    count,
    percent: fmt((100 * count) / n),
  })).sort((a, b) => b.count - a.count);
  return {
    rows,
    n,
    absent,
    summary: [
      t.headers[y] +
        " · 類別次數，有效 " +
        n +
        " 筆，缺值 " +
        absent.length +
        " 筆",
      ...rows
        .slice(0, 20)
        .map(
          (v) =>
            v.name.slice(0, 80) + " · " + v.count + "（" + v.percent + "%）",
        ),
      rows.length > 20 ? "僅列筆數最多的 20 類，分母為所有有效列。" : "",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}
