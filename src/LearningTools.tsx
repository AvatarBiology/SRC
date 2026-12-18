import { useState } from "react";
import {
  ArrowRight,
  Columns2,
  ClipboardCheck,
  ChartNoAxesCombined,
  Trash2,
  Plus,
} from "lucide-react";
import { Field, Ext, type Edit } from "./common";
import { planKey, verdicts, type Source, type Comparison } from "./model";
import { excerpt } from "./mentor";
import {
  compared,
  designAudit,
  statKeys,
  statOptions,
  strategy,
} from "./learning";

export function DesignCheck({ p, set }: Edit) {
  const { rows, flags } = designAudit(p);
  const revision = planKey(p, 5);
  return (
    <section className="box learningCard">
      <div className="bar">
        <h3>
          <ClipboardCheck />
          設計盲點檢查
        </h3>
        <span className="tag">{p.method}</span>
      </div>
      <p>
        依文字線索找出值得追問的地方。點任一項回到你的規劃，請和老師判斷是否適用。
      </p>
      {flags.map((v) => (
        <div key={v} className="notice warn">
          {v}
        </div>
      ))}
      {rows.map((r) => (
        <button
          key={r.key}
          className="auditRow"
          onClick={() => document.getElementById(r.key)?.focus()}
        >
          <span className={"tag " + (r.state === "有線索" ? "" : "warn")}>
            {r.state}
          </span>
          <span>
            <b>{r.name}</b>
            <small>{r.prompt}</small>
          </span>
          <ArrowRight />
        </button>
      ))}
      <Field
        label="設計修正與理由"
        placeholder="哪一個盲點會改變你的解讀？你如何修正，仍有什麼限制？"
        value={p.f[revision]}
        on={(v) => set(revision, v)}
      />
    </section>
  );
}

export function Matrix({ p, save }: Edit) {
  const [idx, select] = useState(0),
    pairs = p.comparisons || [],
    i = Math.min(idx, Math.max(0, pairs.length - 1)),
    pair = pairs[i];
  const sources = p.sources;
  const get = (id: string) => sources.find((v) => v.id === id)!;
  const title = (s: Source) => excerpt(s.title, 34) || "未命名文獻";
  function update(patch: Partial<Comparison>) {
    save({
      comparisons: pairs.map((v, j) => (j === i ? { ...v, ...patch } : v)),
    });
  }
  function add() {
    save({
      comparisons: [
        {
          left: sources[1].id,
          right: sources[0].id,
          lens: "",
          verdict: "待判斷",
          reason: "",
        },
        ...pairs,
      ],
    });
    select(0);
  }
  function choose(side: "left" | "right", other: "left" | "right") {
    return (
      <label className="field">
        來源 {side === "left" ? "A" : "B"}
        <select
          value={pair[side]}
          onChange={(e) => {
            if (
              (pair.gap || pair.reason || pair.verdict !== "待判斷") &&
              !confirm(
                "改選來源會清除這組的判斷、缺口和理由。想保留原紀錄時，請新增對照。確定改選？",
              )
            )
              return;
            update({
              [side]: e.target.value,
              verdict: "待判斷",
              reason: "",
              gap: "",
              stale: false,
            });
          }}
        >
          {sources.map((s, j) => (
            <option key={s.id} value={s.id} disabled={pair[other] === s.id}>
              {j + 1} · {title(s)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const a = pair && get(pair.left),
    b = pair && get(pair.right);
  const dimensions = [
    ["方法", "approach"],
    ["發現", "finding"],
    ["限制", "limit"],
    ["關聯", "relation"],
  ] as const;
  const hints = {
    待判斷: "兩篇談的是同一件事嗎？先核對概念定義和測量單位。",
    觀點相反: "試著排除對象、時段或指標不同造成的表面矛盾。",
    相互支持: "兩篇是否共用同一份資料？先確認來源是否獨立。",
    條件不同: "把不同的條件逐一列出。哪些部分仍然可以比較？",
    證據不足: "回到原文，還要查哪張表、哪一頁或哪項判準？",
  };
  return (
    <section className="box learningCard" id="matrix" tabIndex={-1}>
      <div className="bar">
        <h3>
          <Columns2 />
          文獻觀點矩陣
        </h3>
        <button
          className="secondary"
          disabled={sources.length < 2 || pairs.length >= 500}
          onClick={add}
        >
          <Plus />
          新增對照
        </button>
      </div>
      {!pair ? (
        <p>
          準備兩份文獻後，選定同一個面向並排查閱。可以保留多組比較，逐步整理互相矛盾的發現。
        </p>
      ) : (
        <>
          <small>
            已整理 {pairs.filter(compared).length} / {pairs.length} 組 ·
            來源筆記會同步更新，請重新檢查自己的判斷。
          </small>
          {pairs.length > 1 && (
            <label className="field">
              切換對照
              <select value={i} onChange={(e) => select(+e.target.value)}>
                {pairs.map((v, j) => (
                  <option key={j} value={j}>
                    {j + 1} ·{" "}
                    {v.lens ||
                      title(get(v.left)) + " 和 " + title(get(v.right))}{" "}
                    · {v.verdict}
                    {v.stale ? " · 需重查" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Field
            label="共同討論的問題或指標"
            small
            limit={300}
            value={pair.lens}
            on={(lens) => update({ lens })}
            placeholder="例如「理解」在兩篇中怎麼測量？"
          />
          <div className="pair">
            {choose("left", "right")}
            {choose("right", "left")}
          </div>
          {((a.doi &&
            a.doi.trim().toLowerCase() === b.doi.trim().toLowerCase()) ||
            (a.title && a.title.trim() === b.title.trim())) && (
            <div className="notice warn">
              兩份書目可能重複，請先核對出版資訊。
            </div>
          )}
          <table className="matrixTable">
            <thead>
              <tr>
                <th>面向</th>
                <th>A · {title(a)}</th>
                <th>B · {title(b)}</th>
              </tr>
            </thead>
            <tbody>
              {dimensions.map(([name, key]) => (
                <tr key={key}>
                  <th scope="row">{name}</th>
                  {[a, b].map((s) => (
                    <td key={s.id}>
                      <div>
                        {s[key] || (
                          <button
                            className="textlink"
                            aria-label={"補上 " + title(s) + " 的" + name}
                            onClick={() => {
                              const el = document.getElementById(
                                "source-" + s.id,
                              ) as HTMLDetailsElement | null;
                              if (el) {
                                el.open = true;
                                el.querySelector<HTMLTextAreaElement>(
                                  "#" + key + "-" + s.id,
                                )?.focus();
                              }
                            }}
                          >
                            補筆記 ↑
                          </button>
                        )}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <label className="field">
            兩份文獻的關係
            <select
              value={pair.verdict}
              onChange={(e) =>
                update({ verdict: e.target.value as Comparison["verdict"] })
              }
            >
              {verdicts.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <div className="notice">{hints[pair.verdict]}</div>
          <Field
            label="判斷依據與相應頁碼"
            value={pair.reason}
            on={(reason) => update({ reason })}
            placeholder="寫出兩邊各一項證據，以及還不能下的結論。"
          />
          {pair.stale && (
            <div className="notice warn">
              來源筆記已修改，請回讀這組對照。
              <button
                className="textlink"
                onClick={() => update({ stale: false })}
              >
                已重新比對原文
              </button>
            </div>
          )}
          {pair.verdict !== "待判斷" && (
            <Field
              label="兩篇仍未回答什麼？"
              value={pair.gap}
              on={(gap) => update({ gap })}
            />
          )}
          <button
            className="danger"
            onClick={() => {
              if (confirm("只刪除這組對照，保留兩份文獻？")) {
                save({ comparisons: pairs.filter((_, j) => j !== i) });
                select(0);
              }
            }}
          >
            <Trash2 />
            刪除這組對照
          </button>
        </>
      )}
    </section>
  );
}

export function StatGuide({ p, save, set }: Edit) {
  const f = p.f,
    plan = strategy(p);
  const labels = [
    "研究目的",
    f.stat_aim === statOptions[0][3] ? "兩個變項的共同尺度" : "結果變項的尺度",
    "分析單位之間的關係",
    f.stat_unit === statOptions[2][2]
      ? "配對差值的分布"
      : "數值分布（比較時看各組）",
  ];
  const show = (i: number) =>
    i < 2 ||
    (i === 2
      ? f.stat_aim !== statOptions[0][0]
      : f.stat_scale === statOptions[1][0] && f.stat_aim !== statOptions[0][3]);
  return (
    <details className="box learningCard">
      <summary>
        <ChartNoAxesCombined />
        統計方法選擇指南
      </summary>
      <p>
        先釐清問題和資料結構。沒有數值比較需求的專案可以略過。需要估計平均數、比較組別或前後變化時，下方工作台會依資料與設定顯示適用的分析。
      </p>
      {f.indicator && <small>你的研究判準　{excerpt(f.indicator, 90)}</small>}
      <div className="pair statChoices">
        {statKeys.map(
          (k, i) =>
            show(i) && (
              <label className="field" key={k}>
                {labels[i]}
                <select
                  value={f["stat_" + k] || ""}
                  onChange={(e) => {
                    const fields = { ...f, ["stat_" + k]: e.target.value };
                    if (i < 3) fields.stat_shape = "";
                    if (i === 0) fields.stat_unit = "";
                    save({ f: fields });
                  }}
                >
                  <option value="">請選擇</option>
                  {statOptions[i].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ),
        )}
      </div>
      <div className="candidate" aria-live="polite">
        <small>可與老師討論的方向</small>
        <h3>{plan.name}</h3>
        <p>{plan.why}</p>
        {plan.plot && (
          <small>
            在下方工作台選「{plan.plot}」核對資料。
            {f.stat_scale === statOptions[1][1] && "有序等級請以數字依序編碼。"}
            {[statOptions[0][1], statOptions[0][2]].some(
              (goal) => goal === f.stat_aim,
            ) && "可先按「試用範例」練習。"}
          </small>
        )}
      </div>
      <Field
        label="我選擇的分析方法與理由"
        value={f.stat_reason}
        on={(v) => set("stat_reason", v)}
        placeholder="寫出研究單位、想比較的量與需要先確認的條件。調整上方選項後，請回頭核對這份草稿。"
      />
      <Ext url="https://stats.oarc.ucla.edu/other/mult-pkg/whatstat/">
        UCLA 統計方法選擇表
      </Ext>
    </details>
  );
}
