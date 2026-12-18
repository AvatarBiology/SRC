import { useState } from "react";
import { type Edit, Field, Check, Ext } from "./common";
import { type Source, today, uuid } from "./model";
import { sourceStatus, duplicates, normalizedDoi } from "./trace";
import { excerpt } from "./mentor";
export function openAt(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  for (let node: HTMLElement | null = el; node; node = node.parentElement)
    if (node instanceof HTMLDetailsElement) node.open = true;
  const target =
    el instanceof HTMLDetailsElement ? el.querySelector("summary") || el : el;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "center" });
}
export function SearchLog({
  p,
  save,
  q,
}: Pick<Edit, "p" | "save"> & { q: string }) {
  const rows = p.searches || [];
  return (
    <details className="versions">
      <summary>保留檢索過程 · {rows.length}</summary>
      <p>
        記下查過的詞、資料庫和取捨理由，方便回頭檢查遺漏的觀點。只有按下記錄才會保留。
      </p>
      <button
        className="secondary"
        disabled={!q.trim() || rows.length >= 200}
        onClick={() =>
          save({
            searches: [
              {
                id: uuid(),
                query: q.trim(),
                date: today(),
                place: "",
                decision: "",
              },
              ...rows,
            ],
          })
        }
      >
        記下目前關鍵字
      </button>
      {rows.map((v, i) => {
        const change = (k: "query" | "place" | "decision", x: string) =>
          save({ searches: rows.map((r) => (r === v ? { ...r, [k]: x } : r)) });
        return (
          <details key={v.id} open={i === 0 || undefined}>
            <summary>
              {v.date} · {v.place} · {excerpt(v.query, 40)}
            </summary>
            <Field
              small
              limit={300}
              label="查詢式"
              value={v.query}
              on={(x) => change("query", x)}
            />
            <Field
              small
              limit={300}
              label="使用的資料庫"
              value={v.place}
              on={(x) => change("place", x)}
            />
            <Field
              label="納入、排除與下次改查的理由"
              value={v.decision}
              on={(x) => change("decision", x)}
            />
            <button
              className="danger"
              onClick={() =>
                confirm("移除此筆檢索紀錄？") &&
                save({ searches: rows.filter((r) => r !== v) })
              }
            >
              移除搜尋紀錄
            </button>
          </details>
        );
      })}
    </details>
  );
}
export function Index({ sources }: { sources: Source[] }) {
  const [term, find] = useState(""),
    [status, filter] = useState("");
  if (!sources.length) return null;
  const dupe = duplicates(sources);
  const shown = sources.filter(
    (s) =>
      (!status ||
        (status === "可能重複"
          ? dupe.has(s.id)
          : sourceStatus(s) === status)) &&
      [s.title, s.author, s.year, s.kind, s.doi, s.finding, s.relation]
        .join(" ")
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  return (
    <details className="versions">
      <summary>
        查找與核對書目 · 已引註 {sources.filter((s) => s.cited).length} 篇
        {dupe.size ? " · 可能重複 " + dupe.size + " 篇" : ""}
      </summary>
      <div className="pair">
        <input
          type="search"
          aria-label="查找已收錄文獻"
          placeholder="搜尋篇名、作者、筆記"
          value={term}
          onChange={(e) => find(e.target.value)}
        />
        <select
          aria-label="篩選查核狀態"
          value={status}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">所有狀態</option>
          {[
            "待補書目",
            "待讀原文",
            "待核對",
            "已核對",
            "已引註",
            "可能重複",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <small>符合 {shown.length} 篇。書目僅供核對，投稿請另依格式編排。</small>
      {shown.map((s) => (
        <button
          className="logChoice"
          key={s.id}
          onClick={() => openAt("source-" + s.id)}
        >
          <span>
            {excerpt(
              [s.author, s.year, s.title || "未命名", s.doi]
                .filter(Boolean)
                .join(" · "),
              120,
            )}
          </span>
          <small>
            {sourceStatus(s)}
            {dupe.has(s.id) ? " · 可能重複" : ""}
          </small>
        </button>
      ))}
    </details>
  );
}
export function SourceCheck({
  s,
  edit,
}: {
  s: Source;
  edit: (v: Partial<Source>) => void;
}) {
  const doi = normalizedDoi(s.doi);
  return (
    <details className="versions">
      <summary>來源查核 · {sourceStatus(s)}</summary>
      {doi ? (
        <Ext url={"https://doi.org/" + doi}>前往 DOI 核對</Ext>
      ) : (
        /^(doi:|10\.|https?:\/\/(?:dx\.)?doi\.org)/i.test(s.doi.trim()) && (
          <p className="notice warn">請核對 DOI 格式。</p>
        )
      )}
      <p>
        先看原文作者、出版者與更正資訊。書目相符仍需確認內文是否支持你的解讀。
      </p>
      <Field
        small
        label="原文定位（頁、表或段落）"
        value={s.locator}
        on={(locator) => edit({ locator })}
        limit={300}
      />
      <Field
        label="這份來源為何可用？有哪些利益衝突或適用限制？"
        value={s.credibility}
        on={(credibility) => edit({ credibility })}
      />
      {s.locator?.trim() && s.credibility?.trim() && (
        <Check
          value={!!s.checked}
          label="已對照原文位置、書目與限制"
          on={(checked) => edit({ checked })}
        />
      )}
      <small>改動書目或核心筆記後，要重新確認來源與引註。</small>
    </details>
  );
}
export function Synthesis({ p, set }: Edit) {
  const pairs = p.comparisons || [],
    map = new Map(p.sources.map((s) => [s.id, s]));
  const groups = new Map<string, typeof pairs>();
  for (const v of pairs) {
    const name = v.lens.trim() || "尚未命名";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(v);
  }
  return (
    <details id="synthesis" className="versions">
      <summary>從多篇對照找研究缺口 · {groups.size} 個面向</summary>
      <p>
        同名面向會排在一起。若判斷相反，先核對測量、條件和資料是否共用。尚未找到證據，不能推論沒有人研究過。
      </p>
      {[...groups.entries()].map(([name, items]) => (
        <section key={name} className="bridge">
          <b>
            {name} · {new Set(items.flatMap((v) => [v.left, v.right])).size} 篇
          </b>
          {items.map((v) => (
            <div key={pairs.indexOf(v)}>
              <small>
                {excerpt(map.get(v.left)?.title, 22)} ×{" "}
                {excerpt(map.get(v.right)?.title, 22)} · {v.verdict}
                {v.stale ? " · 需重查" : ""}
              </small>
              <p>{v.gap || v.reason || "回到對照補上依據"}</p>
            </div>
          ))}
        </section>
      ))}
      <Field
        label="我的研究缺口（與主題探索共用）"
        placeholder="哪些條件尚未被比較？為什麼值得研究？"
        value={p.f.gap}
        on={(v) => set("gap", v)}
      />
      <small>此處與「主題探索」的研究差異同步。請保留能追溯原文的判斷。</small>
    </details>
  );
}
