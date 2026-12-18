import { useState, useMemo } from "react";
import { Check } from "./common";
import { type Analysis, fmt, type View } from "./data";
import {
  describeResult,
  welch,
  ranks,
  signs,
  type TestKind,
} from "./comparisons";
import { pText } from "./infer";

export function ComparePanel({
  kind,
  a,
  practice,
  keep,
  report,
}: {
  kind: TestKind;
  a: Analysis;
  practice: boolean;
  report: string;
  keep: (v: string) => void;
}) {
  const [units, validate] = useState(false),
    [goal, check] = useState(false);
  const many = a.groups.length > 2,
    sign = kind === "sign",
    means = kind === "welch";
  const title = means
    ? "三組以上的平均數 · Welch ANOVA"
    : sign
      ? "配對的變化方向 · 符號檢定"
      : many
        ? "三組以上的秩次 · Kruskal–Wallis"
        : "兩組的秩次 · Mann–Whitney U";
  const v = useMemo(() => {
    if (!units || !goal) return;
    try {
      return means ? welch(a) : sign ? signs(a) : ranks(a);
    } catch (e) {
      return (e as Error).message;
    }
  }, [a, units, goal, means, sign]);
  return (
    <details className="box inference">
      <summary>{title}</summary>
      <p>
        {means
          ? "先比較各組平均值和組內差異。Welch 法容許各組變異數不同，整體檢查各組的母體平均數是否相等。"
          : sign
            ? "每列一對，X 是前測、Y 是後測。只比較上升和下降的機會，不檢定平均差。"
            : "想比較各組數值通常偏高或偏低嗎？把所有觀察一起排序，同分取平均名次。這和比較平均數回答不同問題。"}
      </p>
      <small>
        {sign
          ? "完整配對 " + a.points.length
          : a.groups.length + " 組 · 有效 " + a.points.length + " 筆"}
        　排除 {a.skipped.length} 筆
      </small>
      <Check
        label={
          sign
            ? "已核對同一對象的前後測，量尺相同，各對彼此獨立。"
            : "組內及組間的觀察彼此獨立，已檢查排除列與樣本來源。"
        }
        value={units}
        on={(x) => {
          validate(x);
          keep("");
        }}
      />
      <Check
        label={
          means
            ? "要比較連續數值的平均數，已檢視各組近似常態且無明顯極端值。"
            : sign
              ? "等級編碼方向一致，問題只關乎變化方向，已核對缺測。"
              : "數值有一致的順序，目標是比較分布的秩次，已檢視各組分布。"
        }
        value={goal}
        on={(x) => {
          check(x);
          keep("");
        }}
      />
      {typeof v === "string" ? (
        <p className="notice warn" role="alert">
          {v}
        </p>
      ) : (
        v && (
          <div className="methodResult" role="status">
            <small>
              {v.label} · {v.method}
            </small>
            <span className="testValue">
              {v.stat}，p {pText(v.p)}
            </span>
            <p>{v.detail}</p>
            <p>
              {many
                ? "若要回答特定兩組有何不同，請先和老師規劃後續比較與多重檢定校正。"
                : "先說明觀察到的方向與資料限制。"}
              未達預設顯著水準仍不能證明沒有差異。
            </p>
            <details>
              <summary>怎麼算，怎麼解讀？</summary>
              <p>
                {means
                  ? "各組權重為樣本數除以樣本變異數。以加權平均為中心，依組間差距及權重修正計算 F 值，括號內依序是分子與分母自由度。樣本少時尤其難判斷分布。"
                  : sign
                    ? "先拿掉持平的配對。假設改變的兩個方向各有一半機會，依二項分布計算像目前這麼不平衡或更極端的雙尾機率。"
                    : "若各組來自相同分布，觀察的組別標籤應能交換。排列法固定各組筆數，窮舉標籤排列，統計秩次差距至少和觀察結果一樣大的比例。排列太多時改用經同分校正的近似法，小樣本不足時會停止。"}{" "}
                p 值無法告訴你假設為真的機率。
              </p>
            </details>
            {!practice && (
              <Check
                label="存入日誌時一併附上這次數值結果"
                value={!!report}
                on={(yes) => keep(yes ? describeResult(v) : "")}
              />
            )}
          </div>
        )
      )}
    </details>
  );
}

export function Ordered({ a, mode }: { a: Analysis; mode: View }) {
  const pair = mode === "散布";
  const cols =
    mode === "分組" ? a.groups.map((g) => g.name) : [pair ? "後測" : "觀察"];
  const values = Array.from(
    new Set(a.points.flatMap((v) => (pair ? [v.x, v.y] : [v.y]))),
  ).sort((a, b) => a - b);
  const counts = Array.from(
    { length: cols.length + Number(pair) },
    () => new Map<number, number>(),
  );
  for (const v of a.points) {
    const i = mode === "分組" ? cols.indexOf(v.group) : Number(pair);
    counts[i].set(v.y, (counts[i].get(v.y) || 0) + 1);
    if (pair) counts[0].set(v.x, (counts[0].get(v.x) || 0) + 1);
  }
  if (pair) cols.unshift("前測");
  return (
    <div>
      <p>
        有序等級 · 有效 {a.points.length} {pair ? "對" : "筆"}，排除{" "}
        {a.skipped.length} 筆。請確認數字大小代表相同的排序方向。
      </p>
      <div className="tableFrame">
        <table>
          <thead>
            <tr>
              <th>等級</th>
              {cols.map((v, i) => (
                <th key={i}>{v}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {values.slice(0, 50).map((v) => (
              <tr key={v}>
                <td>{fmt(v)}</td>
                {counts.map((m, i) => (
                  <td key={i}>{m.get(v) || 0}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {values.length > 50 && (
        <small>僅列前 50 級。分析仍包含所有有效等級。</small>
      )}
      {a.skipped.length > 0 && (
        <details>
          <summary>查看排除原因</summary>
          {a.skipped.slice(0, 50).map((v) => (
            <small key={v.row}>
              第 {v.row} 列 · {v.reason}　
            </small>
          ))}
        </details>
      )}
    </div>
  );
}
