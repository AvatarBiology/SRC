import { ComparePanel } from "./ComparePanel";
import { suggest } from "./comparisons";
import { useState, useMemo } from "react";
import { Check } from "./common";
import { type Analysis, fmt, type Table, type View } from "./data";
import { type Project } from "./model";
import { infer, pText, summary } from "./infer";
import { units, scales, goals, shapes } from "./learning";
import { excerpt } from "./mentor";

function Differences({ a }: { a: Analysis }) {
  const [page, turn] = useState(0);
  const data = useMemo(() => {
    const values = a.points.map(({ x, y }) => y - x);
    const lo = Math.min(...values),
      hi = Math.max(...values);
    const k = hi === lo ? 1 : Math.min(16, Math.ceil(Math.sqrt(values.length)));
    const counts = Array<number>(k).fill(0);
    for (const v of values)
      counts[
        hi === lo ? 0 : Math.min(k - 1, Math.floor(((v - lo) / (hi - lo)) * k))
      ]++;
    return { lo, hi, counts };
  }, [a]);
  return (
    <div className="deltaChart">
      <b>差值分布 · 後測減前測</b>
      <div className="deltaBars" aria-hidden="true">
        {data.counts.map((n, i) => (
          <span
            key={i}
            style={{ height: (n / Math.max(...data.counts)) * 100 + "%" }}
          />
        ))}
      </div>
      <div className="bar">
        <small>最小 {fmt(data.lo)}</small>
        <small>最大 {fmt(data.hi)}</small>
      </div>
      <details>
        <summary>逐對核對差值</summary>
        <div className="tableFrame">
          <table>
            <thead>
              <tr>
                {["原列", "前測", "後測", "差值"].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {a.points
                .slice(page * 10, page * 10 + 10)
                .map(({ row, x, y }) => (
                  <tr key={row}>
                    <td>{row}</td>
                    <td>{fmt(x)}</td>
                    <td>{fmt(y)}</td>
                    <td>{fmt(y - x)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {a.points.length > 10 && (
          <div className="bar">
            <button disabled={!page} onClick={() => turn(page - 1)}>
              上一頁
            </button>
            <small>
              {page + 1} / {Math.ceil(a.points.length / 10)}
            </small>
            <button
              disabled={(page + 1) * 10 >= a.points.length}
              onClick={() => turn(page + 1)}
            >
              下一頁
            </button>
          </div>
        )}
      </details>
    </div>
  );
}
export function Inference({
  p,
  d,
  a,
  keep,
  report,
}: {
  p: Project;
  d: { mode: View; table: Table; x: number; y: number; practice: boolean };
  a: Analysis;
  keep: (s: string) => void;
  report: string;
}) {
  const mode = d.mode,
    paired = mode === "散布",
    single = mode === "分布";
  const [valid, confirm] = useState(false),
    [checked, check] = useState(false);
  const kind = suggest(p, mode, a);
  if (kind)
    return (
      <ComparePanel
        kind={kind}
        a={a}
        practice={d.practice}
        keep={keep}
        report={report}
      />
    );
  if (mode === "分組" && a.groups.length !== 2)
    return (
      <details className="box inference">
        <summary>核對分組與研究設計</summary>
        <p>
          {a.groups.length < 2
            ? "請先核對分組欄和缺值，至少需要兩個有效組別。"
            : "資料有三組以上。請回到統計方法選擇指南核對組數、分析單位、尺度及分布。重複量測或群聚需另行規劃。"}
        </p>
      </details>
    );
  const f = p.f,
    unit = paired ? units[2] : units[1],
    goal = single ? goals[0] : goals[1];
  const mismatch =
    (f.stat_scale && f.stat_scale !== scales[0]) ||
    (f.stat_unit && f.stat_unit !== unit) ||
    (f.stat_aim && f.stat_aim !== goal);
  const shapeHold = f.stat_shape === shapes[2] || f.stat_shape === shapes[0];
  const title = single
    ? "平均數的信賴區間"
    : paired
      ? "兩欄是同一對象的前後測？"
      : "兩組平均差與效果量";
  const direction = single
    ? d.table.headers[d.y]
    : paired
      ? d.table.headers[d.y] + " − " + d.table.headers[d.x]
      : a.groups.map((g) => excerpt(g.name, 60)).join(" − ");
  const result = () => {
    try {
      return infer(mode, a);
    } catch (e) {
      return (e as Error).message;
    }
  };
  const ready = valid && checked && !mismatch && !shapeHold;
  const v = ready ? result() : undefined;
  const min =
    v && typeof v !== "string" ? Math.min(v.lo, single ? v.lo : 0) : 0;
  const max =
    v && typeof v !== "string" ? Math.max(v.hi, single ? v.hi : 0) : 1;
  const pos = (n: number) => 5 + (90 * (n - min)) / (max - min) + "%";
  return (
    <details className="box inference">
      <summary>{title}</summary>
      <p>
        {single
          ? "想估計這個指標的母體平均數？先確認觀察單位。"
          : paired
            ? "只有每列為同一對象、X 是前測、Y 是同單位後測時才適用。相關分析請留在上方散布圖。"
            : "要比較兩組彼此獨立的數值，先確認各組的取樣方式。前後測請將每對放在同一列，改用散布頁的配對分析。"}
      </p>
      {mismatch ? (
        <div className="notice warn">
          這個分析與統計方法指南的設定不相符。請核對研究目的、尺度、獨立性與分布，勿為取得結果而更改設計。
        </div>
      ) : (
        <>
          <Check
            value={valid}
            on={(x) => {
              confirm(x);
              if (!x) check(false);
              keep("");
            }}
            label={
              paired
                ? "前後測是相同單位的連續數值，已核對配對，且各對彼此獨立。"
                : "結果是連續數值，且每列代表獨立單位。"
            }
          />
          {paired && valid && <Differences a={a} />}
          {shapeHold ? (
            <div className="notice warn">
              {f.stat_shape === shapes[0]
                ? "指南中仍為「尚未檢視」。請先檢視分布，再回到統計方法選擇指南記下判斷。"
                : "你在指南中標記了偏斜或極端值。先核對原始紀錄，與老師討論適合的分析方法。"}
            </div>
          ) : (
            <Check
              value={checked}
              on={(x) => {
                check(x);
                keep("");
              }}
              label={
                "已檢視" +
                (paired ? "配對差值" : single ? "數值" : "各組數值") +
                "近似常態、無明顯極端值，並確認缺值處理。"
              }
            />
          )}
          <small>
            有效 {a.stats.n} {paired ? "對" : "筆"}，排除 {a.skipped.length}{" "}
            {paired ? "對" : "筆"}。樣本少時很難確認分布，請先與老師核對。
          </small>
          {typeof v === "string" ? (
            <div role="alert" className="notice warn">
              {v}
            </div>
          ) : (
            v && (
              <div className="inferenceOutput">
                <small>
                  {v.label} · {direction}
                </small>
                <h3>
                  {single ? "平均數" : "平均差"} {fmt(v.estimate)}
                </h3>
                <div className="rangePlot" aria-hidden="true">
                  <span
                    style={{
                      left: pos(v.lo),
                      width: (90 * (v.hi - v.lo)) / (max - min) + "%",
                    }}
                  />
                  {!single && <i style={{ left: pos(0) }}>0</i>}
                  <b style={{ left: pos(v.estimate) }} />
                </div>
                <b>
                  95% 信賴區間 [{fmt(v.lo)}, {fmt(v.hi)}]
                </b>
                {v.p !== undefined && (
                  <p>
                    雙尾 t = {fmt(v.t!)}，p {pText(v.p)}
                    <br />
                    {paired ? "Cohen’s dz" : "Cohen’s d"} = {fmt(v.effect!)}
                  </p>
                )}
                <p>
                  {single
                    ? "若用相同程序反覆抽樣，長期約 95% 的這類區間會涵蓋母體平均數。"
                    : v.lo <= 0 && v.hi >= 0
                      ? "區間包含 0。資料仍與沒有平均差相容，不能據此認定兩者相等。"
                      : "區間未包含 0。先看差異方向、單位與大小，再問它對原來的問題是否重要。"}
                </p>
                <small>
                  區間只反映抽樣的不確定性，無法修正取樣偏差或證明因果。
                </small>
                <details>
                  <summary>這些數字怎麼來？</summary>
                  <p>
                    {paired
                      ? "每一對取後測減前測。dz 是平均差除以差值的樣本標準差。"
                      : single
                        ? "標準誤是樣本標準差除以樣本數的平方根。"
                        : "兩組依原表首次出現排列。Welch 標準誤為兩組「樣本變異數除以組內筆數」相加後開根號。d 以合併的組內標準差標準化，兩組變異相差很大時優先看原始平均差。"}
                  </p>
                  <p>
                    標準誤 SE = {fmt(v.se)}，自由度 df = {fmt(v.df)}
                    。區間為估計值加減 t 臨界值乘上標準誤。
                    {!single &&
                      "檢定以平均差為 0 為虛無假設。p 值無法告訴你假設成立的機率。"}
                  </p>
                </details>
                {!d.practice && (
                  <Check
                    label="存入日誌時一併附上這次數值結果"
                    value={!!report}
                    on={(yes) => keep(yes ? summary(v, mode, direction) : "")}
                  />
                )}
              </div>
            )
          )}
        </>
      )}
    </details>
  );
}
