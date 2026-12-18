import Papa from "papaparse";
export const practice =
  "鋪面,日照時數,地表溫度 (°C)\n草地,2,25.5\n草地,3,26.8\n草地,4,28\n草地,5,28.9\n草地,6,30.3\n水泥,2,27.8\n水泥,3,30.6\n水泥,4,32.5\n水泥,5,34.9\n水泥,6,36.2\n草地,4,NA\n水泥,3,待查";
export const charts = ["分布", "分組", "散布"] as const;
export type View = (typeof charts)[number];
export type Table = { headers: string[]; rows: string[][] };
export type Point = { row: number; x: number; y: number; group: string };
export const fmt = (v: number | null) =>
  v === null ? "—" : String(+v.toPrecision(5));
export const missing = /^(?:na|n\/a|null|nan|[-–—.]|缺值)?$/i;
export function numeric(v: string) {
  if (missing.test(v)) return null;
  if (!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v)) return NaN;
  const n = Number(v);
  if (n === 0 && /[1-9]/.test(v.split(/e/i)[0])) return NaN;
  return Number.isFinite(n) &&
    Math.abs(n) <= 1e100 &&
    (n === 0 || Math.abs(n) >= 1e-100)
    ? n
    : NaN;
}
export function parseTable(input: string): Table {
  if (input.length > 250000) throw Error("資料超過 25 萬字元，請先縮小範圍。");
  if (/\0|�/.test(input))
    throw Error("檔案編碼無法辨識。請另存為 UTF-8 的 CSV 或 TSV。");
  const raw = input.replace(/^\uFEFF/, "").replace(/[\r\n]+$/, "");
  const result = Papa.parse<string[]>(raw, {
    delimitersToGuess: [",", "\t", ";"],
    skipEmptyLines: false,
  });
  if (result.errors.some((e) => e.code !== "UndetectableDelimiter"))
    throw Error("欄位引號未正確配對。請檢查原表。");
  const [first, ...rows] = result.data;
  if (!first || !rows.length)
    throw Error("第一列需是欄名，下面請放至少一筆資料。");
  const headers = first.map((c) => c.trim());
  if (headers.length > 48 || rows.length > 3000)
    throw Error("一次最多 48 欄、3,000 筆。請先選取部分資料。");
  if (
    headers.some((c) => !c || c.length > 100) ||
    new Set(headers).size !== headers.length
  )
    throw Error("請讓每個欄名都不重複、有名稱且不超過 100 字。");
  const bad = rows.findIndex((r) => r.length !== headers.length);
  if (bad !== -1)
    throw Error(
      "第 " + (bad + 2) + " 列與欄名數量不符。請檢查空白列、分隔符號與引號。",
    );
  return { headers, rows: rows.map((r) => r.map((c) => c.trim())) };
}
function describe(values: number[]) {
  const n = values.length,
    sorted = values.slice().sort((a, b) => a - b);
  const mean = sorted.every((x) => x === sorted[0])
    ? sorted[0]
    : values.reduce((a, b) => a + b, 0) / n;
  const sd =
    n > 1
      ? Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (n - 1))
      : null;
  return {
    n,
    mean,
    sd,
    min: sorted[0],
    max: sorted[n - 1],
    median: (sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2,
  };
}
function correlation(points: Point[], y: ReturnType<typeof describe>) {
  const x = describe(points.map((p) => p.x));
  if (!x.sd || !y.sd || points.length < 3) return null;
  const sx = x.sd,
    sy = y.sd;
  const r =
    points.reduce(
      (s, p) => s + ((p.x - x.mean) / sx) * ((p.y - y.mean) / sy),
      0,
    ) /
    (points.length - 1);
  return Math.min(1, Math.max(-1, r));
}
export function analyse(t: Table, mode: View, x: number, y: number) {
  if (!t.headers[y] || (mode !== "分布" && (!t.headers[x] || x === y)))
    throw Error("請選擇兩個不同的欄位。");
  const points: Point[] = [],
    skipped: { row: number; reason: string }[] = [],
    buckets = new Map<string, number[]>();
  t.rows.forEach((cells, i) => {
    const a = mode === "散布" ? numeric(cells[x]) : 0,
      b = numeric(cells[y]);
    const row = i + 2,
      group = mode === "分組" ? cells[x] : "";
    if (a === null || b === null || (mode === "分組" && missing.test(group)))
      return skipped.push({ row, reason: "缺值" });
    if (!Number.isFinite(a) || !Number.isFinite(b))
      return skipped.push({ row, reason: "非數值或超出範圍" });
    if (!buckets.has(group)) buckets.set(group, []);
    buckets.get(group)!.push(b);
    points.push({ row, x: a, y: b, group });
  });
  if (!points.length)
    throw Error("選取欄沒有可用的數值。請檢查欄位、單位或缺值標記。");
  if (buckets.size > 12)
    throw Error("分組超過 12 類，請選較少類別的欄位，或改看散布圖。");
  const groups = Array.from(buckets, ([name, v]) => ({ name, ...describe(v) }));
  const stats = describe(points.map((p) => p.y));
  const r = mode === "散布" ? correlation(points, stats) : null;
  const k =
    stats.max === stats.min ? 1 : Math.min(16, Math.ceil(Math.sqrt(stats.n)));
  const step = (stats.max - stats.min) / k;
  const bins = Array.from({ length: k }, (_, i) => ({
    start: stats.min + step * i,
    end: i === k - 1 ? stats.max : stats.min + step * (i + 1),
    rows: [] as number[],
  }));
  points.forEach((p) =>
    bins[
      step ? Math.min(k - 1, Math.floor((p.y - stats.min) / step)) : 0
    ].rows.push(p.row),
  );
  return { stats, groups, points, skipped, r, bins };
}
export type Analysis = ReturnType<typeof analyse>;
export function snapshot(
  t: Table,
  mode: View,
  x: number,
  y: number,
  a: Analysis,
  ordered = false,
) {
  const line = (s: typeof a.stats) =>
    ordered
      ? "有序等級 n=" + s.n
      : "n=" +
        s.n +
        "，平均 " +
        fmt(s.mean) +
        "，中位數 " +
        fmt(s.median) +
        "，樣本標準差 " +
        fmt(s.sd);
  return [
    mode + " · " + (mode === "分布" ? "" : t.headers[x] + " × ") + t.headers[y],
    line(a.stats) + "，排除 " + a.skipped.length + " 筆",
    ...(mode === "分組"
      ? a.groups.map((g) => g.name.slice(0, 80) + " · " + line(g))
      : mode === "散布" && !ordered
        ? ["Pearson r = " + fmt(a.r)]
        : []),
  ].join("\n");
}
