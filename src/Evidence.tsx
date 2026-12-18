import { Path, Notes, ClaimIdea, type Jump } from "./TraceTools";
import { useState } from "react";
import {
  Plus,
  Trash2,
  TriangleAlert,
  Network,
  BookOpen,
  NotebookPen,
  FileSpreadsheet,
} from "lucide-react";
import { newClaim, nonempty as ok, type Project } from "./model";
import { type Edit, Field } from "./common";
import { linked } from "./guide";
import { excerpt, overclaim } from "./mentor";

export type Selection = { active: string; activate: (id: string) => void };
export function Evidence({
  p,
  save,
  active: chosen,
  activate: choose,
  replay,
  jump,
}: Edit & Selection & { jump: Jump; replay: (id: string) => void }) {
  const [selected, focus] = useState(""),
    [filter, find] = useState(""),
    [side, limit] = useState(""),
    [page, move] = useState(0);
  const c = p.claims.find((c) => c.id === chosen) || p.claims[0];
  const all = [
    ...p.sources.map((s) => ({
      id: s.id,
      name: "文獻 · " + (s.title || "未命名"),
      description: [s.author, s.year, s.finding, s.limit]
        .filter(Boolean)
        .join("\n"),
      valid: ok(s.title) && ok(s.finding),
      icon: BookOpen,
    })),
    ...p.logs.map((l) => ({
      id: l.id,
      name: l.date + " · " + (l.goal || l.raw || "未命名").slice(0, 80),
      description: [l.raw, l.change].filter(Boolean).join("\n"),
      valid: ok(l.raw),
      icon: l.table ? FileSpreadsheet : NotebookPen,
    })),
  ];
  const relation = (id: string) =>
    c?.support.includes(id)
      ? "support"
      : c?.against.includes(id)
        ? "against"
        : "";
  const visible = all.filter(
    (e) =>
      (!side || side === (relation(e.id) || "none")) &&
      (e.name + " " + e.description)
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  );
  const start =
    Math.min(page, Math.max(0, Math.ceil(visible.length / 8) - 1)) * 8;
  const selectedItem = all.find((e) => e.id === selected);
  const back = selectedItem
    ? p.claims.filter((v) => [...v.support, ...v.against].includes(selected))
    : [];
  function edit(patch: Partial<Project["claims"][number]>) {
    save({
      claims: p.claims.map((v) => (v.id === c.id ? { ...v, ...patch } : v)),
    });
  }
  function switchTo(id: string) {
    choose(id);
    find("");
    limit("");
    move(0);
    focus("");
  }
  function connect(id: string, val: string) {
    if (val === relation(id)) return;
    if (c.links?.[id] && !confirm("變更關係將移除這筆證據的個別說明。繼續嗎？"))
      return;
    edit({
      links:
        c.links &&
        Object.fromEntries(Object.entries(c.links).filter(([k]) => k !== id)),
      support: c.support
        .filter((i) => i !== id)
        .concat(val === "support" ? [id] : []),
      against: c.against
        .filter((i) => i !== id)
        .concat(val === "against" ? [id] : []),
    });
    focus(id);
  }
  const branches = [
    { label: "支持", ids: c?.support || [], type: "support" },
    { label: "反證", ids: c?.against || [], type: "against" },
  ];
  return (
    <section className="evidenceMap" id="map" tabIndex={-1}>
      <div className="bar">
        <h3>
          <Network />
          研究證據地圖
        </h3>
        <button
          className="primary"
          onClick={() => {
            const v = newClaim();
            save({ claims: [v, ...p.claims] });
            switchTo(v.id);
          }}
        >
          <Plus />
          新增主張
        </button>
      </div>
      <p>
        {p.claims.length
          ? "選擇一則主張，點選證據查看原始內容與其他關聯。"
          : "先寫一個能被檢驗的主張，再連結支持它或挑戰它的資料。"}
      </p>
      {p.claims.length > 1 && (
        <label className="field">
          切換主張
          <select value={c.id} onChange={(e) => switchTo(e.target.value)}>
            {p.claims.map((v, i) => (
              <option key={v.id} value={v.id}>
                {i + 1} · {excerpt(v.statement) || "未命名"}（
                {linked(p, v) ? "已有依據" : "待連結"}）
              </option>
            ))}
          </select>
        </label>
      )}
      {c && (
        <Field
          label="我的主張"
          id="claim-text"
          value={c.statement}
          on={(statement) => edit({ statement })}
        />
      )}
      {c && p.f.hide_ideas !== "yes" && <ClaimIdea p={p} c={c} edit={edit} />}
      {c && (p.claims.length > 1 || c.observation) && (
        <Field
          label="對應這項主張的客觀觀察"
          id="claim-observation"
          value={c.observation}
          on={(observation) => edit({ observation })}
          placeholder="指出哪一組結果對應這個主張，先不解釋原因。"
        />
      )}
      <div className="tree">
        <div className="rootNode">
          <small>研究問題</small>
          {excerpt(p.f.question, 82) || "回到主題探索補上研究問題"}
        </div>
        {c && <Path p={p} c={c} />}
        <div className="claimNode">
          {excerpt(c?.statement, 68) || "待填主張"}
        </div>
        <svg
          viewBox="0 0 100 28"
          className="fork"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M50 0 V5 Q50 14 44 14 H31 Q25 14 25 22 V28" />
          <path
            d="M50 0 V5 Q50 14 56 14 H69 Q75 14 75 22 V28"
            strokeDasharray="4 3"
          />
        </svg>
        <div className="branches">
          {branches.map((b) => {
            const nodes = all.filter((e) => b.ids.includes(e.id));
            return (
              <div key={b.type} className={b.type}>
                <b>
                  {b.label} · {nodes.length}
                </b>
                {nodes.slice(0, 4).map((e) => (
                  <button
                    key={e.id}
                    aria-pressed={selected === e.id}
                    onClick={() => focus(selected === e.id ? "" : e.id)}
                  >
                    <e.icon />
                    {excerpt(e.name, 26)}
                    {!e.valid && <TriangleAlert />}
                  </button>
                ))}
                {!nodes.length && (
                  <small>
                    {b.type === "support" ? "尚無支持來源" : "有哪些不同觀點？"}
                  </small>
                )}
                {nodes.length > 4 && (
                  <button
                    onClick={() => {
                      limit(b.type);
                      move(0);
                      find("");
                    }}
                  >
                    列出全部 {nodes.length} 筆
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {c && (
        <>
          {selectedItem && (
            <div className="evidenceDetail">
              <div className="bar">
                <b>{selectedItem.name}</b>
                <button onClick={() => focus("")}>收合</button>
              </div>
              {p.logs.some((l) => l.id === selected && l.table) && (
                <button className="secondary" onClick={() => replay(selected)}>
                  <FileSpreadsheet />
                  重開這份原始表格
                </button>
              )}
              <button
                className="textlink"
                onClick={() => {
                  const isLog = p.logs.some((l) => l.id === selected);
                  jump({
                    stage: isLog ? 3 : 1,
                    target: isLog ? "log-raw" : "source-" + selected,
                    log: isLog ? selected : undefined,
                    section: "證據",
                    message: "查閱",
                  });
                }}
              >
                回到這筆原始紀錄 ↗
              </button>
              <p>{selectedItem.description || "原始內容尚未填寫。"}</p>
              {!selectedItem.valid && (
                <small>請補上文獻名稱及筆記，或日誌原始資料。</small>
              )}
              <div className="tabs">
                {["", "support", "against"].map((v, i) => (
                  <button
                    key={i}
                    aria-pressed={relation(selected) === v}
                    onClick={() => connect(selected, v)}
                  >
                    {["未連結", "支持", "反證"][i]}
                  </button>
                ))}
              </div>
              {back.length > 1 && <small>這份資料也連到其他主張</small>}
              {back
                .filter((x) => x.id !== c.id)
                .map((x) => (
                  <button
                    key={x.id}
                    className="textlink"
                    onClick={() => switchTo(x.id)}
                  >
                    {x.support.includes(selected) ? "支持" : "反證"} ·{" "}
                    {excerpt(x.statement, 38) || "未命名主張"}
                  </button>
                ))}
            </div>
          )}
          {!linked(p, c) && (
            <div className="notice warn">
              <TriangleAlert />
              缺少有效支持。請連結有原始資料的紀錄或有閱讀筆記的具名文獻。
            </div>
          )}
          {overclaim(p, c.statement) && (
            <div className="notice warn">
              這句話帶有因果語氣。請說明目前的研究方法能否排除其他因素。
            </div>
          )}
          {!all.length ? (
            <p>先到文獻探究或研究紀錄新增一筆證據。</p>
          ) : (
            <>
              <div className="bar">
                <h4>可用資料 · {all.length}</h4>
                <small>
                  本主張未連結 {all.filter((e) => !relation(e.id)).length} 筆
                </small>
              </div>
              {all.length > 4 && (
                <div className="pair">
                  <input
                    type="search"
                    aria-label="搜尋證據"
                    placeholder="搜尋證據"
                    value={filter}
                    onChange={(e) => {
                      find(e.target.value);
                      move(0);
                    }}
                  />
                  <select
                    aria-label="篩選連結"
                    value={side}
                    onChange={(e) => {
                      limit(e.target.value);
                      move(0);
                    }}
                  >
                    <option value="">全部關係</option>
                    <option value="none">未連結</option>
                    <option value="support">支持</option>
                    <option value="against">反證</option>
                  </select>
                </div>
              )}
              {visible.slice(start, start + 8).map((e) => (
                <div key={e.id} className="bar evidence">
                  <button
                    className="sourceName"
                    onClick={() => focus(selected === e.id ? "" : e.id)}
                    aria-pressed={selected === e.id}
                  >
                    <e.icon />
                    {excerpt(e.name, 52)}
                  </button>
                  <select
                    aria-label={e.name + " 關聯"}
                    value={relation(e.id)}
                    onChange={(ev) => connect(e.id, ev.target.value)}
                  >
                    <option value="">未連結</option>
                    <option value="support">支持</option>
                    <option value="against">反證</option>
                  </select>
                </div>
              ))}
              {!visible.length && <p>沒有符合的資料。</p>}
              {visible.length > 8 && (
                <div className="bar">
                  <button disabled={!start} onClick={() => move(start / 8 - 1)}>
                    上一批
                  </button>
                  <small>
                    {start + 1}–{Math.min(start + 8, visible.length)} /{" "}
                    {visible.length}
                  </small>
                  <button
                    disabled={start + 8 >= visible.length}
                    onClick={() => move(start / 8 + 1)}
                  >
                    下一批
                  </button>
                </div>
              )}
            </>
          )}
          <Field
            id="claim-reason"
            label="這些證據如何支持或挑戰主張？"
            value={c.reason}
            on={(reason) => edit({ reason })}
          />
          <Field
            id="claim-limit"
            label="有哪些限制或其他可能解釋？"
            value={c.limit}
            on={(limit) => edit({ limit })}
          />
          <Notes p={p} c={c} edit={edit} />
          <button
            className="danger"
            onClick={() => {
              if (confirm("確定刪除主張？")) {
                save({ claims: p.claims.filter((v) => v.id !== c.id) });
                switchTo("");
              }
            }}
          >
            <Trash2 />
            刪除主張
          </button>
        </>
      )}
    </section>
  );
}
