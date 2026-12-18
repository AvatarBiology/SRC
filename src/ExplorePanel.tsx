import { useState } from "react";
import { fmt, type Analysis, type Table } from "./data";
import { type quality, type categories, type spearman } from "./explore";
type Q = ReturnType<typeof quality>;
export function Quality({ q, a, t }: { q: Q; a: Analysis; t: Table }) {
  const [page, turn] = useState(0);
  const flags = new Map<number, string[]>();
  function flag(k: number, v: string) {
    const msgs = flags.get(k) || [];
    msgs.push(v);
    flags.set(k, msgs);
  }
  for (const v of a.skipped) flag(v.row, v.reason + "，未納入");
  for (const v of q.copies) flag(v.row, "與第 " + v.first + " 列相同");
  for (const box of q.boxes)
    for (const v of box.flags) flag(v.row, box.label + " 超出四分位圍籬");
  const list = [...flags.keys()].sort((x, y) => x - y);
  return (
    <details className="versions">
      <summary>
        資料品質 · {list.length ? list.length + " 列可回查" : "查看分布"}
      </summary>
      <p>
        排除 {a.skipped.length} 列 · 完全重複 {q.copies.length} 列 · 圍籬外{" "}
        {q.unusual.size} 列。各項可能重疊。重複與極端觀察均保留。
      </p>
      {q.boxes.map((b) => {
        const pos = (x: number) =>
          b.min === b.max ? 50 : ((x - b.min) / (b.max - b.min)) * 100;
        return (
          <div className="bridge" key={b.label}>
            <b>
              {b.label} · n = {b.n}
            </b>
            <div className="rangeLine" aria-hidden="true">
              <span
                style={{
                  left: pos(b.low) + "%",
                  width: pos(b.high) - pos(b.low) + "%",
                }}
              />
              <i style={{ left: pos(b.mid) + "%" }} />
            </div>
            <div className="bar">
              <small>{fmt(b.min)}</small>
              <small>中位數 {fmt(b.mid)}</small>
              <small>{fmt(b.max)}</small>
            </div>
            <small>
              中間一半　{fmt(b.low)} 至 {fmt(b.high)} · 四分位距 {fmt(b.width)}
            </small>
            <small>
              {b.n < 4
                ? "少於 4 筆，本工具不標記極端值。"
                : "下圍籬 " +
                  fmt(b.left) +
                  " · 上圍籬 " +
                  fmt(b.right) +
                  " · 外側 " +
                  b.flags.length +
                  " 筆"}
            </small>
          </div>
        );
      })}
      {!!q.boxes.length && (
        <small>
          線段為各自全距，色塊為中間一半。各列刻度不同。採線性插值四分位數（R
          type 7），向外延伸 1.5
          倍四分位距。散布圖僅分軸檢查，配對比較則看差值。這是核對線索，不能據此刪資料。
        </small>
      )}
      {list.slice(page * 6, page * 6 + 6).map((row) => (
        <details key={row} className="bridge">
          <summary>
            第 {row} 列 · {flags.get(row)?.join("、")}
          </summary>
          {t.rows[row - 2].map((v, i) => (
            <small key={i}>
              {t.headers[i]}　{v || "空白"}
            </small>
          ))}
        </details>
      ))}
      {list.length > 6 && (
        <div className="bar">
          <button disabled={!page} onClick={() => turn(page - 1)}>
            上一批紀錄
          </button>
          <button
            disabled={(page + 1) * 6 >= list.length}
            onClick={() => turn(page + 1)}
          >
            下一批紀錄
          </button>
        </div>
      )}
    </details>
  );
}
export function Categories({ data }: { data: ReturnType<typeof categories> }) {
  const [limit, more] = useState(12);
  return (
    <div className="bridge">
      <b>類別次數與比例</b>
      <p>
        分母為 {data.n} 筆有效觀察 · 缺值 {data.absent.length}{" "}
        筆。只描述單欄，不檢定類別間關係。
      </p>
      {data.rows.slice(0, limit).map((v) => (
        <div key={v.name} className="freq">
          <span>{v.name}</span>
          <b>
            {v.count} · {v.percent}%
          </b>
          <i style={{ width: v.percent + "%" }} />
        </div>
      ))}
      {limit < data.rows.length && (
        <button onClick={() => more(limit + 12)}>再看 12 類</button>
      )}
      {!!data.absent.length && (
        <details>
          <summary>查看缺值列</summary>
          {data.absent.join("、")}
        </details>
      )}
    </div>
  );
}
export function Association({
  data,
  a,
}: {
  data: ReturnType<typeof spearman>;
  a: Analysis;
}) {
  return (
    <section className="bridge">
      <b>Spearman ρ = {fmt(data.rho)}</b>
      <p>
        {data.rho === null
          ? "本工具需要至少三對，且兩欄均有變異。"
          : "係數描述單調關係。同分取平均名次，正值表示兩欄傾向同向排序。不能推論因果，也未檢定顯著性。"}
      </p>
      <small>
        完整 {a.points.length} 對 · 排除 {a.skipped.length}{" "}
        列。請核對每列兩個數值來自同一對象，兩欄能依一致方向排序。
      </small>
      <details>
        <summary>核對前 20 列名次</summary>
        <div className="tableFrame">
          <table>
            <thead>
              <tr>
                <th>原列</th>
                <th>X → 秩</th>
                <th>Y → 秩</th>
              </tr>
            </thead>
            <tbody>
              {a.points.slice(0, 20).map((v, i) => (
                <tr key={v.row}>
                  <td>{v.row}</td>
                  <td>
                    {v.x} → {data.x[i]}
                  </td>
                  <td>
                    {v.y} → {data.y[i]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
