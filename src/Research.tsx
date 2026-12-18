import type { Jump } from "./TraceTools";
import { Index, SourceCheck, SearchLog, Synthesis } from "./Library";
import { sourceEdit, normalizedDoi } from "./trace";
import { JournalPlan, PlanNotice } from "./History";
import { availablePlan, gapInLog, logMatches, logSteps } from "./phase";
import { crossref, validDoi, related, matches } from "./crossref";
import { Matrix, StatGuide } from "./LearningTools";
import { useState, useRef } from "react";
import { Plus, Trash2, Search, BookOpen } from "lucide-react";
import { type Edit, Check, Ext, Field } from "./common";
import {
  newSource,
  newLog,
  dropEvidence,
  type Source,
  summarize,
} from "./model";
import { Workbench } from "./Workbench";
import { Evidence, type Selection } from "./Evidence";

export function Literature({ p, save, set }: Edit) {
  const [q, query] = useState(""),
    [doi, code] = useState(""),
    [msg, tell] = useState(""),
    [busy, wait] = useState(false);
  const [candidate, preview] = useState<Source>();
  const [found, list] = useState<ReturnType<typeof matches>>([]);
  const last = useRef("");
  const exists = (id: string) =>
    !!id && p.sources.some((s) => normalizedDoi(s.doi) === id.toLowerCase());
  async function search() {
    const term = q.trim();
    if (!term || busy) return;
    list([]);
    wait(true);
    tell("");
    preview(undefined);
    try {
      const data = await crossref(
        "?" +
          new URLSearchParams({
            "query.bibliographic": term,
            rows: "5",
            select: "DOI,title,author,published",
          }),
      );
      if (last.current.trim() !== term) return;
      const items = matches(data.items);
      list(items);
      if (!items.length)
        tell("查無含 DOI 的書目。可縮短關鍵字，或試試其他資料庫。");
    } catch {
      tell("目前無法查詢 Crossref，仍可手動新增文獻。");
    } finally {
      wait(false);
    }
  }
  function add(s: Source) {
    save({ sources: [s, ...p.sources] });
    preview(undefined);
    code("");
    tell("");
  }
  async function lookup(value = doi) {
    const key = value.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
    preview(undefined);
    code(value);
    if (exists(key)) {
      tell("已收錄這筆 DOI，請查看文獻筆記。");
      return;
    }
    if (!validDoi(key)) {
      tell("請輸入有效的 DOI，例如 10.1038/nature12373。");
      return;
    }
    wait(true);
    tell("");
    try {
      const data = await crossref("/" + encodeURIComponent(key));
      if (!data.title?.[0] || data.DOI.toLowerCase() !== key.toLowerCase())
        throw Error();
      preview({
        ...newSource(),
        title: String(data.title[0]).slice(0, 500),
        author: (data.author ?? [])
          .slice(0, 20)
          .map(
            (a: { family: string; given: string; name: string }) =>
              a.name || [a.family, a.given].filter(Boolean).join(" "),
          )
          .join("、")
          .slice(0, 3000),
        year: String(data.published?.["date-parts"]?.[0]?.[0] ?? "").slice(
          0,
          4,
        ),
        doi: key,
        references: related(data.reference, key),
        kind: data.type === "journal-article" ? "期刊" : "待分類",
      });
    } catch {
      tell("查無資料或暫時無法連線。請確認 DOI，或手動新增文獻。");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div className="box">
        <h3>搜尋與核對來源</h3>
        <Field
          id="keywords"
          label="搜尋關鍵字"
          small
          value={q}
          limit={150}
          on={(v) => {
            query(v);
            last.current = v;
            list([]);
            tell("");
          }}
          placeholder="中英文主題詞，例如 urban heat"
        />
        <div className="row">
          <button
            className="secondary"
            disabled={busy || !q.trim()}
            onClick={search}
          >
            <Search />
            搜尋 Crossref
          </button>
          <Ext
            url={
              "https://scholar.google.com/scholar?q=" + encodeURIComponent(q)
            }
          >
            Google 學術搜尋
          </Ext>
          <Ext
            url={"https://openalex.org/works?search=" + encodeURIComponent(q)}
          >
            OpenAlex
          </Ext>
          <Ext url="https://ndltd.ncl.edu.tw/">臺灣博碩士論文</Ext>
        </div>
        <small>
          按搜尋才會將關鍵字交給所選網站。請勿包含個資或未公開的研究資料。
        </small>
        {p.f.hide_search !== "yes" && <SearchLog p={p} save={save} q={q} />}
        {!!found.length && (
          <div>
            <h4>選一篇核對 · 前 {found.length} 筆</h4>
            {found.map((r, i) => (
              <div key={i} className="referenceRow">
                <b>{r.title}</b>
                <small>
                  {r.author} {r.year} · {r.doi}
                </small>
                <button
                  className="textlink"
                  disabled={busy || exists(r.doi)}
                  onClick={() => {
                    void lookup(r.doi);
                    document
                      .getElementById("lookup")
                      ?.scrollIntoView({ block: "center" });
                  }}
                >
                  {exists(r.doi) ? "已收錄" : "核對這筆書目"}
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="inputRow" id="lookup">
          <input
            aria-label="DOI"
            maxLength={250}
            value={doi}
            onChange={(e) => {
              code(e.target.value);
              preview(undefined);
            }}
            disabled={busy}
            placeholder="貼上論文 DOI"
          />
          <button
            className="secondary"
            disabled={busy}
            onClick={() => lookup()}
          >
            <Search />
            {busy ? "查詢中" : "查書目"}
          </button>
        </div>
        <small>核對書目或追查引用只傳送 DOI 至 Crossref，請核對原文。</small>
        {msg && <p role="status">{msg}</p>}
        {candidate && (
          <div className="notice">
            {candidate.title} · {candidate.author} {candidate.year}
            <Ext url={"https://doi.org/" + candidate.doi}>前往原文核對</Ext>
            <button
              className="secondary"
              disabled={exists(candidate.doi)}
              onClick={() => add(candidate)}
            >
              加入文獻
            </button>
          </div>
        )}
      </div>
      <div className="bar">
        <h3>文獻筆記 · {p.sources.length}</h3>
        <button className="primary" onClick={() => add(newSource())}>
          <Plus />
          新增文獻
        </button>
      </div>
      <Index sources={p.sources} />
      {p.sources.map((s, i) => {
        function edit(patch: Partial<Source>) {
          save({
            sources: p.sources.map((v) =>
              v.id === s.id ? sourceEdit(s, patch) : v,
            ),
          });
        }
        return (
          <details
            id={"source-" + s.id}
            className="box"
            key={s.id}
            open={i === 0 || undefined}
          >
            <summary>
              <BookOpen />
              {s.title || "未命名文獻"}
            </summary>
            <Field
              label="文獻名稱"
              small
              value={s.title}
              on={(title) => edit({ title })}
            />
            <div className="pair">
              <Field
                small
                label="作者或出版機構"
                value={s.author}
                on={(author) => edit({ author })}
              />
              <Field
                small
                limit={100}
                label="出版年"
                value={s.year}
                on={(year) => edit({ year })}
              />
            </div>
            <label className="field">
              來源類別
              <select
                value={s.kind}
                onChange={(e) =>
                  edit({ kind: e.target.value as Source["kind"] })
                }
              >
                {[
                  "待分類",
                  "期刊",
                  "書籍",
                  "學位論文",
                  "網路相關資源",
                  "其他出版品",
                ].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <Field
              small
              label="DOI、網址或完整出版資訊"
              value={s.doi}
              on={(doi) => edit({ doi, references: undefined })}
            />
            {!!s.references?.length && (
              <details>
                <summary>追查引用 · {s.references.length} 筆</summary>
                <small>
                  這篇作品引用的早期研究，僅列出 Crossref 提供的前六個有效
                  DOI。被引用不代表支持作者的結論。
                </small>
                {s.references.filter(validDoi).map((v, i) => (
                  <div className="referenceRow" key={i}>
                    <small>{v}</small>
                    <button
                      className="textlink"
                      disabled={busy || exists(v)}
                      onClick={() => {
                        void lookup(v);
                        document
                          .getElementById("lookup")
                          ?.scrollIntoView({ block: "center" });
                      }}
                    >
                      {exists(v) ? "已收錄" : "查詢這筆引用"}
                    </button>
                  </div>
                ))}
              </details>
            )}
            <Field
              label="研究問題與方法"
              id={"approach-" + s.id}
              value={s.approach}
              on={(approach) => edit({ approach })}
            />
            <Field
              label="我的閱讀筆記與頁碼"
              id={"finding-" + s.id}
              value={s.finding}
              on={(finding) => edit({ finding })}
            />
            <Field
              label="這份資料的限制"
              id={"limit-" + s.id}
              value={s.limit}
              on={(limit) => edit({ limit })}
            />
            <Field
              label="與我研究的關係"
              id={"relation-" + s.id}
              value={s.relation}
              on={(relation) => edit({ relation })}
            />
            <SourceCheck s={s} edit={edit} />
            <Check
              label="已核對原文，內文與文末均有引註"
              value={s.cited}
              on={(cited) => edit({ cited })}
            />
            <button
              className="danger"
              onClick={() =>
                confirm("刪除此文獻及相關對照、假說連結與證據註記？") &&
                save(dropEvidence(p, s.id))
              }
            >
              <Trash2 />
              刪除文獻
            </button>
          </details>
        );
      })}
      <Matrix p={p} save={save} set={set} />
      {p.sources.length > 0 && (
        <details className="box">
          <summary>全部文獻比較表</summary>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {["來源", "方法", "發現", "限制", "關聯"].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {p.sources.map((s) => (
                  <tr key={s.id}>
                    {[s.title, s.approach, s.finding, s.limit, s.relation].map(
                      (v, i) => (
                        <td key={i}>{v || "待整理"}</td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {p.f.hide_synthesis !== "yes" && p.sources.length >= 2 && (
        <Synthesis p={p} set={set} save={save} />
      )}
      <Field
        label="綜合比較"
        placeholder="不同來源在哪些條件下得到相似或相反的發現？"
        value={p.f.compare}
        on={(v) => set("compare", v)}
      />
    </>
  );
}
export function Journal({
  p,
  save,
  active,
  activate,
  go,
}: Edit & Selection & { go: (i: number) => void }) {
  const [filter, find] = useState("");
  const [pending, onlyPending] = useState(false);
  const [page, move] = useState(0);
  const l = p.logs.find((v) => v.id === active) || p.logs[0];
  const shown = p.logs.filter(
    (v) => (!pending || gapInLog(v)) && logMatches(v, filter),
  );
  const start =
    Math.min(page, Math.max(0, Math.floor((shown.length - 1) / 6))) * 6;
  const missing = l && gapInLog(l);
  function edit(key: string, value: string) {
    save({
      logs: p.logs.map((v) => (v.id === l.id ? { ...v, [key]: value } : v)),
    });
  }
  function choose(id: string, field = "goal") {
    activate(id);
    requestAnimationFrame(() =>
      document.getElementById("log-" + field)?.focus(),
    );
  }
  function add(goal = "") {
    const entry = { ...newLog(), goal, draftId: availablePlan(p)?.id };
    find("");
    onlyPending(false);
    move(0);
    save({ logs: [entry, ...p.logs] });
    choose(entry.id);
  }
  return (
    <>
      <div className="bar">
        <h3>研究日誌 · {p.logs.length}</h3>
        <button id="journal-new" className="primary" onClick={() => add()}>
          <Plus />
          新增紀錄
        </button>
      </div>
      <p>
        保留原始紀錄與失敗過程。網站筆記可輔助整理，參展請依當屆規定攜帶原始日誌。
      </p>
      <PlanNotice p={p} go={go} />
      {!!p.logs.length && (
        <>
          <details
            className="versions"
            key={"index-" + p.logs.length}
            open={p.logs.length > 1 || undefined}
          >
            <summary>
              查找紀錄 · {p.logs.filter((v) => gapInLog(v)).length} 筆有空欄
            </summary>
            <div className="journalTools">
              <input
                type="search"
                aria-label="搜尋日誌"
                placeholder="搜尋日期、內容或表格"
                value={filter}
                onChange={(e) => {
                  find(e.target.value);
                  move(0);
                }}
              />
              <Check
                label="只看有空欄的紀錄"
                value={pending}
                on={(v) => {
                  onlyPending(v);
                  move(0);
                }}
              />
            </div>
            {shown.slice(start, start + 6).map((v) => {
              const gap = gapInLog(v);
              return (
                <button
                  key={v.id}
                  className="logChoice"
                  aria-pressed={v.id === l.id}
                  onClick={() => choose(v.id, gap)}
                >
                  <span>
                    <time>{v.date || "日期未填"}</time>
                    {v.goal.trim().slice(0, 36) || "新紀錄"}
                  </span>
                  <small>{gap ? logSteps[gap] : "欄位已填"}</small>
                </button>
              );
            })}
            {!shown.length ? (
              <p>沒有符合的紀錄。下方保留目前編輯中的內容。</p>
            ) : (
              !shown.slice(start, start + 6).includes(l) && (
                <small>選取上方任一筆即可切換。下方仍在編輯原紀錄。</small>
              )
            )}
            {shown.length > 6 && (
              <div className="bar">
                <button disabled={!start} onClick={() => move(start / 6 - 1)}>
                  較新紀錄
                </button>
                <small>
                  {start + 1}–{Math.min(start + 6, shown.length)} /{" "}
                  {shown.length}
                </small>
                <button
                  disabled={start + 6 >= shown.length}
                  onClick={() => move(start / 6 + 1)}
                >
                  較早紀錄
                </button>
              </div>
            )}
          </details>
          <section className="box" key={l.id}>
            <div className="bar">
              <h3>
                {l.date || "日期未填"}　{l.goal.slice(0, 36) || "新紀錄"}
              </h3>
              {missing && (
                <button
                  className="textlink"
                  onClick={() => choose(l.id, missing)}
                >
                  {logSteps[missing]} ↓
                </button>
              )}
            </div>
            {l.draftId && (
              <div id="log-design" tabIndex={-1}>
                <JournalPlan p={p} id={l.draftId} />
              </div>
            )}
            {l.table && (
              <div className="notice">
                {l.table.plan && (
                  <p>
                    保存時的設定　
                    {l.table.plan.filter(Boolean).join(" · ") || "未設定"}
                  </p>
                )}
                {l.table.review && <p>{l.table.review}</p>}此筆含原始資料表與
                {l.table.mode}
                圖設定，可在分析詮釋重開。修改文字不會改動已存的資料表。
              </div>
            )}
            <Field
              id="log-date"
              label="紀錄日期"
              type="date"
              value={l.date}
              on={(v) => edit("date", v)}
            />
            <Field
              small
              label="今天的目的與工作"
              id="log-goal"
              value={l.goal}
              on={(v) => edit("goal", v)}
            />
            <Field
              label="原始資料、觀察與紀錄位置"
              id="log-raw"
              value={l.raw}
              on={(v) => edit("raw", v)}
              placeholder="保留單位、條件與來源。請勿輸入個資。"
            />
            <Field
              label="與計畫的差異、失敗或意外"
              id="log-change"
              value={l.change}
              on={(v) => edit("change", v)}
            />
            <Field
              label="我的貢獻與下次調整"
              id="log-next"
              value={l.next}
              on={(v) => edit("next", v)}
            />
            {l.next.trim() && (
              <details className="versions">
                <summary>延續到下一筆</summary>
                <p>
                  這會複製整段「我的貢獻與下次調整」。建立後請用自己的話修訂目的，原紀錄會保留。
                </p>
                <button className="secondary" onClick={() => add(l.next)}>
                  複製下次調整為新紀錄目的
                </button>
              </details>
            )}
            <button
              className="danger"
              onClick={() => {
                if (confirm("刪除此日誌、其追問草稿及證據連結？")) {
                  save(dropEvidence(p, l.id));
                  activate("");
                }
              }}
            >
              <Trash2 />
              刪除紀錄
            </button>
          </section>
        </>
      )}
      {!p.logs.length && (
        <div className="notice">
          從今天的第一筆觀察開始。即使結果不如預期，也值得保留。
        </div>
      )}
    </>
  );
}
function Stats({ p, set }: Edit) {
  const stats = summarize(p.f.values || "");
  return (
    <details className="box">
      <summary>描述統計練習</summary>
      <p>輸入同一指標的一組數值，以空格、逗號或換行分隔。請先確認單位一致。</p>
      <Field
        label="原始數值"
        value={p.f.values}
        on={(v) => set("values", v)}
        placeholder="例如 12, 15, 16, 14"
      />
      {stats ? (
        <>
          <div className="stats">
            {[
              ["筆數", stats.values.length],
              ["平均值", stats.mean],
              ["中位數", stats.median],
              ["樣本標準差", stats.sd],
              ["最小值", stats.min],
              ["最大值", stats.max],
            ].map(([label, value]) => (
              <div key={label}>
                {label}
                <b>
                  {typeof value === "number"
                    ? Number(value.toPrecision(6))
                    : "需兩筆"}
                </b>
              </div>
            ))}
          </div>
          <p>平均值與中位數是否接近？極端值可能如何影響解讀？</p>
        </>
      ) : (
        p.f.values && <p role="alert">有無法辨識的數字，請檢查資料。</p>
      )}
    </details>
  );
}
export function Analysis(props: Edit & Selection & { jump: Jump }) {
  const viewer = useRef<{ replay: (id: string) => void }>(null);
  const { p, set } = props;
  return (
    <>
      <StatGuide {...props} />
      <Workbench {...props} ref={viewer} />
      <Stats {...props} />
      <Field
        id="result"
        label="客觀結果"
        value={p.f.result}
        on={(v) => set("result", v)}
        placeholder="先說明你看到了什麼，稍後再解釋原因。"
      />
      <Evidence
        key={props.active}
        {...props}
        replay={(id) => viewer.current?.replay(id)}
      />
    </>
  );
}
