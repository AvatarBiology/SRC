import { quality, categories, spearman } from "./explore";
import { Quality, Categories, Association } from "./ExplorePanel";
import { differentPlan, planOf } from "./trace";
import { units, goals } from "./learning";
import { sampleMode, sampleFor } from "./practiceData";
import { Ordered } from "./ComparePanel";
import { scales } from "./learning";
import { Inference } from "./Inference";
import { dataWarnings } from "./learning";
import {
  useMemo,
  useEffect,
  useRef,
  useState,
  useImperativeHandle,
  type Ref,
} from "react";
import {
  ChartScatter,
  BookPlus,
  FileSpreadsheet,
  FlaskConical,
} from "lucide-react";
import { type Edit, Field } from "./common";
import { newLog, type Project } from "./model";
import { excerpt } from "./mentor";
import {
  analyse,
  parseTable,
  charts,
  fmt,
  numeric,
  practice,
  snapshot,
  type View,
  type Analysis,
  type Table,
} from "./data";
type Saved = NonNullable<Project["logs"][number]["table"]>;
type Data = Saved & { table: Table; practice: boolean };
function Plot({ d, a }: { d: Data; a: Analysis }) {
  const { mode, table, x, y } = d;
  const { groups, points, bins, stats } = a;
  const [picked, pick] = useState(-1);
  const hist = mode === "分布",
    group = mode === "分組";
  const maxCount = Math.max(...bins.map((b) => b.rows.length));
  const xs = points.map((p) => p.x),
    minX = Math.min(...xs),
    maxX = Math.max(...xs);
  const left = 84,
    right = 564,
    bottom = 250,
    top = 25,
    w = right - left,
    h = bottom - top;
  const high = hist ? maxCount : stats.max,
    low = hist ? 0 : stats.min;
  const sy = (v: number) =>
    high === low ? bottom - h / 2 : bottom - ((v - low) / (high - low)) * h;
  const gx = (i: number) => left + ((i + 0.5) * w) / groups.length;
  const sx = (v: number) =>
    maxX === minX ? left + w / 2 : left + (w * (v - minX)) / (maxX - minX);
  const ticks =
    high === low
      ? [low]
      : Array.from({ length: 5 }, (_, i) => low + ((high - low) * i) / 4);
  const step = w / bins.length;
  const bin = bins[picked],
    point = points[picked];
  const label =
    table.headers[y] + (hist ? " 的分布" : " × " + table.headers[x]);
  return (
    <figure className="chart">
      <div className="bar">
        <b>{label}</b>
        <small>
          {hist ? "縱軸為筆數" : group ? "橫線為組平均" : "每點代表一筆"}
        </small>
      </div>
      <svg
        className="plot"
        viewBox="0 0 602 304"
        role="img"
        aria-label={mode + "圖 " + label}
      >
        {ticks.map((v, i) =>
          hist && !Number.isInteger(v) ? null : (
            <g key={i}>
              <path
                d={"M" + left + " " + sy(v) + "H" + right}
                stroke="var(--line)"
                strokeDasharray="4 3"
              />
              <text x={left - 10} y={sy(v) + 5} textAnchor="end">
                {fmt(v)}
              </text>
            </g>
          ),
        )}
        <path
          d={"M" + left + " " + top + "V" + bottom + "H" + right}
          fill="none"
          stroke="var(--muted)"
        />
        {hist
          ? bins.map((b, i) => (
              <g key={i} onClick={() => pick(i)} className="mark">
                <rect
                  x={left + i * step + 3}
                  y={sy(b.rows.length)}
                  width={step - 6}
                  height={bottom - sy(b.rows.length)}
                  rx="4"
                  fill={picked === i ? "#d78332" : "var(--accent)"}
                  opacity={0.84}
                />
                <text
                  x={left + (i + 0.5) * step}
                  textAnchor="middle"
                  y={sy(b.rows.length) - 6}
                >
                  {b.rows.length}
                </text>
                <rect
                  fill="transparent"
                  x={left + i * step}
                  width={step}
                  height={h}
                  y={top}
                />
              </g>
            ))
          : points.map((p, i) => {
              const cx = group
                ? gx(groups.findIndex((g) => g.name === p.group)) +
                  (((i * 13) % 15) - 7) * Math.min(3, 24 / groups.length)
                : sx(p.x);
              return (
                <circle
                  key={p.row}
                  className="mark"
                  cx={cx}
                  cy={sy(p.y)}
                  r={i === picked ? 8 : points.length > 200 ? 3.3 : 6}
                  fill={picked === i ? "#e38b2b" : "var(--accent)"}
                  fillOpacity={i === picked ? 1 : 0.62}
                  onClick={() => pick(i)}
                >
                  <title>
                    {"第 " +
                      p.row +
                      " 列 · " +
                      (group ? p.group : fmt(p.x)) +
                      " / " +
                      fmt(p.y)}
                  </title>
                </circle>
              );
            })}
        {group
          ? groups.map((g, i) => (
              <g key={g.name}>
                <path
                  d={
                    "M" +
                    (gx(i) - (w / groups.length) * 0.31) +
                    " " +
                    sy(g.mean) +
                    "h" +
                    (w / groups.length) * 0.62
                  }
                  stroke="#df8534"
                  style={{ strokeWidth: 4, pointerEvents: "none" }}
                />
                <text x={gx(i)} y={281} textAnchor="middle">
                  {groups.length > 5
                    ? "組" + (i + 1)
                    : excerpt(g.name, Math.floor(23 / groups.length))}
                </text>
              </g>
            ))
          : (hist ? [stats.min, stats.max] : [minX, maxX]).map((v, i) => (
              <text
                key={i}
                x={i ? right : left}
                y={280}
                textAnchor={i ? "end" : "start"}
              >
                {fmt(v)}
              </text>
            ))}
      </svg>
      <div className="bar inspect">
        <small>
          {picked < 0
            ? "點選圖形或用箭頭逐筆查看"
            : hist
              ? (bins.length === 1
                  ? fmt(bin.start)
                  : "[" +
                    fmt(bin.start) +
                    ", " +
                    fmt(bin.end) +
                    (picked === bins.length - 1 ? "]" : ")")) +
                " · " +
                bin.rows.length +
                " 筆" +
                (bin.rows.length
                  ? " · 第 " +
                    bin.rows.slice(0, 8).join("、") +
                    (bin.rows.length > 8 ? " 等" : "") +
                    " 列"
                  : "")
              : "第 " +
                point.row +
                " 列 · " +
                (group ? point.group : fmt(point.x)) +
                " / " +
                fmt(point.y)}
        </small>
        <div className="row">
          <button
            aria-label="前一個圖表項目"
            disabled={picked <= 0}
            onClick={() => pick(picked - 1)}
          >
            ←
          </button>
          <button
            aria-label="下一個圖表項目"
            disabled={picked + 1 >= (hist ? bins : points).length}
            onClick={() => pick(picked + 1)}
          >
            →
          </button>
        </div>
      </div>
    </figure>
  );
}
function Metrics({ d, a }: { d: Data; a: Analysis }) {
  const { mode } = d,
    { stats: s, skipped, groups, r } = a;
  return (
    <>
      <div className="metrics">
        {(
          [
            ["有效筆數", s.n],
            ["平均值", s.mean],
            ["中位數", s.median],
            ["樣本標準差", s.sd],
          ] as const
        ).map(([key, v]) => (
          <div key={key}>
            <small>{key}</small>
            <b>{fmt(v)}</b>
          </div>
        ))}
      </div>
      {skipped.length > 0 && (
        <details className="notice warn">
          <summary>排除 {skipped.length} 筆 · 查看原因</summary>
          <p>
            {skipped
              .slice(0, 50)
              .map((v) => "第 " + v.row + " 列 " + v.reason)
              .join("、")}
            {skipped.length > 50 ? "（僅列出前 50 筆）" : ""}
          </p>
        </details>
      )}
      <Plot d={d} a={a} />
      {mode === "分組" && (
        <div className="tableFrame comparisons">
          <table>
            <thead>
              <tr>
                {["組別", "筆數", "平均", "中位數", "樣本標準差"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g, i) => (
                <tr key={g.name}>
                  <td>
                    {i + 1} · {g.name}
                  </td>
                  <td>{g.n}</td>
                  <td>{fmt(g.mean)}</td>
                  <td>{fmt(g.median)}</td>
                  <td>{fmt(g.sd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="notice">
        {mode === "散布" ? (
          <>
            <b>{r === null ? "無法解讀 Pearson r" : "Pearson r = " + fmt(r)}</b>
            <br />
            {r === null
              ? "本工具需至少 3 對有效資料，且兩欄均須有變異。"
              : "這個數字只描述線性關係。圖形有沒有彎曲、分群或極端點？相關無法證明因果。"}
          </>
        ) : mode === "分組" ? (
          groups.length === 1 ? (
            "目前只有一組有效資料，還不能做組間比較。"
          ) : (
            "先比較每組筆數與組內差異。觀察範圍是否重疊？組平均不同，還不能判斷顯著性。"
          )
        ) : (
          "平均值與中位數相差多少？先回查最小值 " +
          fmt(s.min) +
          " 與最大值 " +
          fmt(s.max) +
          " 的原始紀錄。"
        )}
      </div>
      <details className="explain">
        <summary>如何計算與判讀？</summary>
        <p>
          只使用所選欄位完整的列。空白、NA、N/A、null、NaN、缺值、單一點或橫線視為缺值。保留重複列。樣本標準差的分母是
          n−1，單筆顯示「—」。數字顯示至多五位有效數字。
        </p>
        <p>
          {mode === "分布"
            ? "組數取有效筆數平方根向上取整，最多 16 組。等寬區間含左端，末組也含右端。"
            : mode === "散布"
              ? "r 是兩欄的樣本共變異數除以兩者樣本標準差的乘積。重疊的點可以用下方箭頭逐筆查看。"
              : "各組依首次出現排序，點在水平方向稍微錯開以便辨識。橘色橫線表示組平均。"}
        </p>
      </details>
    </>
  );
}
export function Workbench({
  p,
  save,
  ref,
}: Edit & { ref: Ref<{ replay: (id: string) => void }> }) {
  const [revision, bump] = useState(0),
    [d, update] = useState<Data>(),
    [note, write] = useState(""),
    [err, tell] = useState(""),
    [draft, paste] = useState(""),
    [saved, setSaved] = useState("");
  const [pasteOpen, open] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const records = p.logs.filter((l) => l.table);
  const panel = useRef<HTMLElement>(null);
  const dirty = !!(note.trim() && !p.logs.some((v) => v.id === saved));
  const allowReplace = () =>
    !dirty || confirm("你有尚未存入日誌的觀察。確定捨棄這份暫存分析？");
  function reopen(id: string) {
    const v = records.find((l) => l.id === id)?.table;
    if (v && allowReplace()) {
      load(v.raw, v);
      panel.current?.focus();
    }
  }
  useImperativeHandle(ref, () => ({ replay: reopen }));
  const nominal = p.f.stat_scale === scales[2];
  const counts = useMemo(
    () => (d && nominal ? categories(d.table, d.y) : undefined),
    [d, nominal],
  );
  const result = useMemo(() => {
    if (!d || nominal) return;
    try {
      return analyse(d.table, d.mode, d.x, d.y);
    } catch (e) {
      return (e as Error).message;
    }
  }, [d, nominal]);
  const a = typeof result === "string" ? undefined : result;
  const [attached, attach] = useState<{ key: string; text: string }>();
  const ordered = !!d && p.f.stat_scale === scales[1];
  const paired = p.f.stat_unit === units[2] && p.f.stat_aim === goals[1];
  const q = useMemo(
    () => (d && a ? quality(d.table, a, d.mode, paired, ordered) : undefined),
    [d, a, paired, ordered],
  );
  const ranks = useMemo(
    () =>
      ordered &&
      a &&
      d?.mode === "散布" &&
      p.f.stat_aim === goals[3] &&
      p.f.stat_unit === units[1]
        ? spearman(a)
        : undefined,
    [ordered, a, d, p.f.stat_aim, p.f.stat_unit],
  );
  const qualityNote = q
    ? "資料核對 · 排除 " +
      a!.skipped.length +
      " 列，重複 " +
      q.copies.length +
      " 列" +
      (ordered ? "" : "，圍籬外 " + q.unusual.size + " 列") +
      "。重複與極端值未自動刪除。"
    : "";
  const [priorPlan, was] = useState<Saved>();
  const signature = [
    revision,
    p.f.hide_infer,
    d?.mode,
    d?.x,
    d?.y,
    p.f.stat_aim,
    p.f.stat_unit,
    p.f.stat_scale,
    p.f.stat_shape,
  ].join("|");
  const report = attached?.key === signature ? attached.text : "";
  useEffect(() => {
    attach(undefined);
    setSaved("");
  }, [signature]);
  function load(raw: string, prior?: Saved) {
    try {
      const table = parseTable(raw);
      if (!prior && !allowReplace()) return;
      const nums = table.headers.map(
        (_, i) =>
          table.rows.filter((r) => Number.isFinite(numeric(r[i]))).length,
      );
      const initial = sampleMode(raw);
      const demo = !!initial;
      const y =
        prior?.y ??
        (raw.trim() === practice
          ? 2
          : demo
            ? 1
            : nums.lastIndexOf(Math.max(...nums)));
      const x = prior?.x ?? (y === 0 && table.headers.length > 1 ? 1 : 0);
      if (!table.headers[y] || !table.headers[x])
        throw Error("保存的欄位位置與表格不符。");
      was(prior);
      bump((v) => v + 1);
      update({
        raw,
        table,
        x,
        y,
        mode: prior?.mode ?? initial ?? "分布",
        practice: demo,
      });
      write("");
      paste("");
      open(false);
      tell("");
      setSaved("");
    } catch (e) {
      tell((e as Error).message + (d ? " 保留上一份資料。" : ""));
    }
  }
  function set(patch: Partial<Saved>) {
    update({ ...d!, ...patch });
    setSaved("");
  }
  function change(mode: View) {
    const t = d!.table,
      y = d!.y;
    const available = t.headers.findIndex(
      (_, i) =>
        i !== y &&
        (mode !== "散布" || t.rows.some((r) => Number.isFinite(numeric(r[i])))),
    );
    set({ mode, x: available < 0 ? d!.x : available });
  }
  function select(k: "x" | "y", label: string) {
    return (
      <label className="field">
        {label}
        <select
          value={d![k]}
          onChange={(e) => set({ [k]: Number(e.target.value) })}
        >
          {d!.table.headers.map((v, i) => (
            <option key={i} value={i}>
              {v}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <section ref={panel} tabIndex={-1} className="box lab">
      <div className="bar">
        <h3>
          <ChartScatter />
          資料工作台
        </h3>
        <small>探索用 · 勿直接投稿</small>
      </div>
      <p>
        匯入去識別化的資料。第一列放欄名與單位，每列一筆觀察。未存入日誌的表格離開本階段即清除。
      </p>
      <input
        ref={input}
        type="file"
        aria-label="選擇資料表"
        hidden
        accept=".csv,.tsv,.txt"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          if (file.size > 800000) return tell("請選擇 800 KB 以內的文件。");
          try {
            load(await file.text());
          } catch {
            tell("無法讀取此檔案。");
          }
        }}
      />
      <div className="labActions">
        <button className="primary" onClick={() => input.current?.click()}>
          <FileSpreadsheet />
          匯入 CSV / TSV
        </button>
        <button
          className="secondary"
          aria-expanded={pasteOpen}
          onClick={() => open(!pasteOpen)}
        >
          貼上資料
        </button>
        <button onClick={() => load(sampleFor(p))}>
          <FlaskConical />
          試用範例
        </button>
      </div>
      {pasteOpen && (
        <>
          <label className="field">
            貼上試算表範圍或 CSV
            <textarea
              rows={5}
              value={draft}
              onChange={(e) => paste(e.target.value)}
              placeholder={"組別,讀數\nA,5\nB,7"}
            />
          </label>
          <button
            className="secondary"
            disabled={!draft.trim()}
            onClick={() => load(draft)}
          >
            解析資料
          </button>
        </>
      )}
      {!!records.length && (
        <label className="field">
          重開日誌資料表
          <select
            value=""
            onChange={(e) => {
              reopen(e.target.value);
            }}
          >
            <option value="">選擇已保存的分析…</option>
            {records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.date} · {excerpt(r.goal, 28)}
              </option>
            ))}
          </select>
        </label>
      )}
      {err && (
        <div className="notice warn" role="alert">
          {err}
        </div>
      )}
      {!d ? (
        <small>UTF-8 · 最多 3,000 筆、48 欄、25 萬字元</small>
      ) : (
        <>
          {priorPlan?.plan && differentPlan(p, priorPlan) && (
            <div className="notice warn">
              這張表原先使用「
              {priorPlan.plan.filter(Boolean).join(" · ") || "未指定"}
              」。目前按現在的指南重新探索，舊日誌不會被覆寫。
            </div>
          )}
          {priorPlan && !priorPlan.plan && (
            <small>
              舊版資料表沒有統計設定紀錄。請核對當時日誌與目前設定。
            </small>
          )}
          <div
            className="bar labFile"
            data-unsaved={!d.practice && !saved ? "yes" : undefined}
          >
            <span className={"tag " + (d.practice ? "warn" : "")}>
              {d.practice ? "模擬練習 · 不可作為證據" : "資料表"} ·{" "}
              {d.table.rows.length} 筆
            </span>
            <button
              onClick={() => {
                if (!allowReplace()) return;
                update(undefined);
                write("");
                tell("");
                setSaved("");
              }}
            >
              移除暫存表格
            </button>
          </div>
          <details>
            <summary>檢視原表前 8 筆</summary>
            <div className="tableFrame">
              <table>
                <thead>
                  <tr>
                    {d.table.headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.table.rows.slice(0, 8).map((r, i) => (
                    <tr key={i}>
                      {r.map((v, j) => (
                        <td key={j}>{excerpt(v, 80)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          {!nominal && (
            <div className="tabs">
              {charts.map((m) => (
                <button
                  key={m}
                  disabled={m !== "分布" && d.table.headers.length < 2}
                  aria-pressed={m === d.mode}
                  onClick={() => change(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
          {nominal ? (
            select("y", "類別欄")
          ) : (
            <div className={d.mode === "分布" ? "" : "pair"}>
              {d.mode !== "分布" &&
                select("x", d.mode === "分組" ? "分組欄" : "X 軸數值")}
              {select("y", d.mode === "分布" ? "分析數值" : "Y 軸數值")}
            </div>
          )}
          {counts && <Categories data={counts} key={"counts:" + signature} />}
          {typeof result === "string" && (
            <div className="notice warn">{result}</div>
          )}
          {a &&
            (ranks ? (
              <Association data={ranks} a={a} />
            ) : ordered && d.mode === "散布" && p.f.stat_aim === goals[3] ? (
              <p>
                先在統計方法選擇指南確認每列為獨立對象。群聚或重複觀察請與老師討論。
              </p>
            ) : ordered ? (
              <Ordered a={a} mode={d.mode} />
            ) : (
              <Metrics
                d={d}
                a={a}
                key={[d.mode, d.x, d.y, revision].join("/")}
              />
            ))}
          {a && q && p.f.hide_quality !== "yes" && (
            <Quality q={q} a={a} t={d.table} key={"quality:" + signature} />
          )}
          {a &&
            p.f.stat_aim &&
            dataWarnings(p, d.mode, a).map((v) => (
              <div key={v} className="notice warn">
                {v}
              </div>
            ))}
          {a &&
            p.f.hide_infer !== "yes" &&
            !ranks &&
            (d.practice && d.raw.trim() !== sampleFor(p) ? (
              <p className="notice">
                設定已改變。按「試用範例」載入相符的練習表。
              </p>
            ) : (
              <Inference
                key={"inference:" + signature}
                p={p}
                a={a}
                d={d}
                keep={(s) => {
                  attach({ key: signature, text: s });
                  setSaved("");
                }}
                report={report}
              />
            ))}
          {(a || !!counts?.n) &&
            !d.practice &&
            !(
              ordered &&
              d.mode === "散布" &&
              p.f.stat_aim === goals[3] &&
              !ranks
            ) && (
              <>
                <Field
                  label="這份資料的來源與觀察"
                  placeholder="請說明出處、日期和你看到的現象，不要填個資。"
                  value={note}
                  on={(v) => {
                    write(v);
                    setSaved("");
                  }}
                  limit={3000}
                />
                <small>
                  存入後，完整資料表會隨專案備份。日誌文字含你的觀察與數值摘要，可在下方連至主張。
                </small>
                <button
                  className="secondary"
                  disabled={!note.trim() || !!saved}
                  onClick={() => {
                    const id = newLog();
                    const description = counts
                      ? counts.summary
                      : ranks
                        ? "等級關聯 · " +
                          d.table.headers[d.x] +
                          " × " +
                          d.table.headers[d.y] +
                          "，完整 " +
                          a!.points.length +
                          " 對，排除 " +
                          a!.skipped.length +
                          " 列，Spearman ρ = " +
                          fmt(ranks.rho)
                        : snapshot(d.table, d.mode, d.x, d.y, a!, ordered);
                    save({
                      logs: [
                        {
                          ...id,
                          goal: "資料分析 · " + excerpt(note, 28),
                          raw:
                            note.trim() +
                            "\n" +
                            description +
                            (report ? "\n" + report : ""),
                          table: {
                            raw: d.raw,
                            mode: nominal ? "分布" : d.mode,
                            x: d.x,
                            y: d.y,
                            plan: planOf(p),
                            review: qualityNote,
                          },
                        },
                        ...p.logs,
                      ],
                    });
                    setSaved(id.id);
                  }}
                >
                  <BookPlus />
                  存入研究日誌
                </button>
                {p.logs.some((l) => l.id === saved) && (
                  <small role="status">
                    已新增一筆分析紀錄，可從證據地圖連結。
                  </small>
                )}
              </>
            )}
        </>
      )}
    </section>
  );
}
