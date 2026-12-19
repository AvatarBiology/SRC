import { priorities, visibleIssues, coaching } from "./priorities";
import { useState } from "react";
import { type Edit, Field, Check } from "./common";
import {
  type Project,
  type Idea,
  uuid,
  stages,
  testsOfIdea,
  planKey,
} from "./model";
import { type Issue, differentPlan } from "./trace";
import { excerpt } from "./mentor";
import { differences } from "./phase";
import { versionName } from "./History";
import "./trace.css";
type Claim = Project["claims"][number];
export function Ideas({ p, save }: Edit) {
  const list = p.ideas || [];
  return (
    <details className="versions" id="ideas">
      <summary>研究假說與檢驗依據 · 選填 {list.length || ""}</summary>
      <p>
        探索型研究可略過。先寫下預期，再想什麼觀察會讓你改變判斷。已看過結果才提出的想法請標為事後探索。
      </p>
      {p.f.gap && (
        <div className="notice">研究缺口　{excerpt(p.f.gap, 140)}</div>
      )}
      <button
        className="secondary"
        disabled={list.length >= 50}
        onClick={() =>
          save({
            ideas: [
              {
                id: uuid(),
                method: p.method,
                text: "",
                challenge: "",
                timing: "事後探索",
                basis: [],
              },
              ...list,
            ],
          })
        }
      >
        新增假說
      </button>
      {list.map((v, i) => {
        function edit(patch: Partial<Idea>) {
          save({ ideas: list.map((h) => (h === v ? { ...v, ...patch } : h)) });
        }
        return (
          <details
            className="bridge"
            id={"idea-" + v.id}
            key={v.id}
            open={i === 0 || undefined}
          >
            <summary>
              {v.timing} · {excerpt(v.text) || "新假說"}
              {v.stale ? " · 需重查" : ""}
            </summary>
            <label className="field">
              提出時機
              <select
                value={v.timing}
                onChange={(e) =>
                  edit({ timing: e.target.value as Idea["timing"] })
                }
              >
                <option>事前預測</option>
                <option>事後探索</option>
              </select>
            </label>
            <Field
              label="我預期看到的現象或差異"
              value={v.text}
              on={(text) => edit({ text })}
            />
            <Field
              label="什麼結果會讓我改變判斷？"
              value={v.challenge}
              on={(challenge) => edit({ challenge })}
            />
            {!!p.sources.length && (
              <details>
                <summary>連結假說的文獻依據 · {v.basis.length}</summary>
                {p.sources.map((s, j) => (
                  <Check
                    key={s.id}
                    value={v.basis.includes(s.id)}
                    label={j + 1 + " · " + (excerpt(s.title, 58) || "未命名")}
                    on={(yes) =>
                      edit({
                        basis: yes
                          ? [...v.basis, s.id]
                          : v.basis.filter((k) => k !== s.id),
                      })
                    }
                  />
                ))}
              </details>
            )}
            {(v.stale || v.method !== p.method) && (
              <div className="notice warn">
                原方法為{v.method}。請比對問題、來源與現在的設計。
                <button
                  className="textlink"
                  onClick={() => edit({ method: p.method, stale: false })}
                >
                  已核對目前的{p.method}
                </button>
              </div>
            )}
            <button
              className="danger"
              onClick={() => {
                if (confirm("移除假說及其對照判斷？主張及證據會保留。"))
                  save({
                    ideas: list.filter((h) => h !== v),
                    claims: p.claims.map((c) =>
                      c.ideaId === v.id
                        ? {
                            ...c,
                            ideaId: undefined,
                            verdict: undefined,
                            stale: true,
                          }
                        : c,
                    ),
                  });
              }}
            >
              移除假說
            </button>
          </details>
        );
      })}
    </details>
  );
}
type Args = { p: Project; c: Claim; edit: (v: Partial<Claim>) => void };
export function ClaimIdea({ p, c, edit }: Args) {
  if (!p.ideas?.length) return null;
  return (
    <div className="pair">
      <label className="field">
        對照研究假說
        <select
          id="claim-idea"
          value={c.ideaId || ""}
          onChange={(e) =>
            edit({ ideaId: e.target.value || undefined, verdict: undefined })
          }
        >
          <option value="">獨立主張</option>
          {p.ideas.map((h, i) => (
            <option value={h.id} key={h.id}>
              {i + 1} · {excerpt(h.text) || "未命名"}
            </option>
          ))}
        </select>
      </label>
      {c.ideaId && (
        <label className="field">
          結果與預期
          <select
            value={c.verdict || testsOfIdea[0]}
            onChange={(e) =>
              edit({ verdict: e.target.value as Claim["verdict"] })
            }
          >
            {testsOfIdea.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
export function Path({ p, c }: { p: Project; c: Claim }) {
  const h =
      p.f.hide_ideas === "yes"
        ? undefined
        : p.ideas?.find((v) => v.id === c.ideaId),
    basis = p.sources.filter((s) => h?.basis.includes(s.id));
  const logs = p.logs.filter(
    (l) => c.support.includes(l.id) || c.against.includes(l.id),
  );
  return (
    <div className="tracePath">
      {h && (
        <details>
          <summary>
            {h.timing} · {excerpt(h.text, 48) || "尚未填寫"} ·{" "}
            {c.verdict || "待判斷"}
          </summary>
          <p>{h.text}</p>
          <small>能推翻預期的觀察</small>
          <p>{h.challenge || "待補"}</p>
          {basis.map((s) => (
            <p key={s.id}>
              {s.title} · {s.locator || "待定位"}
              <br />
              {s.finding}
            </p>
          ))}
          {h.stale && <small>依據已變動，請回方法設計核對。</small>}
        </details>
      )}
      <details>
        <summary>
          {p.method} · {excerpt(p.f.indicator, 30) || "待補判準"}
        </summary>
        {[0, 1, 2, 3].map((i) => (
          <p key={i}>{p.f[planKey(p, i)]}</p>
        ))}
        {logs.map((l) => {
          const d = p.drafts?.find((v) => v.id === l.draftId);
          return (
            <p key={l.id}>
              {excerpt(l.goal) || l.date} ·{" "}
              {d
                ? versionName(p, d) +
                  (differences(d, p).length ? "（與現況不同）" : "")
                : "未連結設計版本"}
              {l.table && differentPlan(p, l.table) ? " · 統計設定有變" : ""}
            </p>
          );
        })}
      </details>
      <details>
        <summary>
          {c.observation?.trim() ? "對應結果" : "全案結果"} ·{" "}
          {excerpt(c.observation?.trim() || p.f.result, 44) || "待整理"}
        </summary>
        <p>
          {c.observation?.trim() ||
            p.f.result ||
            "先整理實際觀察，再說明能下的結論。"}
        </p>
      </details>
    </div>
  );
}
export function Notes({ p, c, edit }: Args) {
  const ids = [...c.support, ...c.against],
    evidence = [...p.sources, ...p.logs].filter((s) => ids.includes(s.id));
  return (
    <>
      {!!ids.length && (
        <details className="versions" id="link-notes">
          <summary>
            逐筆說明證據 · {ids.filter((k) => c.links?.[k]?.trim()).length} /{" "}
            {ids.length}
          </summary>
          {evidence.map((v) => (
            <div key={v.id} className="bridge">
              <b>
                {c.support.includes(v.id) ? "支持" : "反證"} ·{" "}
                {"title" in v ? v.title : v.goal || v.date}
              </b>
              <p>
                {"title" in v
                  ? [v.locator, v.finding].filter(Boolean).join(" · ")
                  : excerpt(v.raw, 180)}
              </p>
              <Field
                small
                label="哪一頁或哪一列？如何影響這項判斷？"
                value={c.links?.[v.id]}
                on={(x) => edit({ links: { ...c.links, [v.id]: x } })}
                limit={300}
              />
            </div>
          ))}
        </details>
      )}
      {(!!c.against.length || !!c.response) && (
        <Field
          label="如何回應反證或調整結論範圍？"
          id="claim-response"
          value={c.response}
          on={(response) => edit({ response })}
        />
      )}
      {c.stale && (
        <div className="notice warn" id="claim-review" tabIndex={-1}>
          內容或依據已變動。原判斷已保留，請重新核對證據方向、假說判斷和限制。
          <button className="textlink" onClick={() => edit({ stale: false })}>
            我已重查這項主張
          </button>
        </div>
      )}
    </>
  );
}
export type Jump = (issue: Issue) => void;
export function Audit({ p, jump }: { p: Project; jump: Jump }) {
  const issues = visibleIssues(p);
  const [group, select] = useState(-1),
    [max, more] = useState(6);
  const stage = issues.some((v) => v.stage === group) ? group : -1;
  const items = issues.filter((v) => stage < 0 || stage === v.stage);
  return (
    <details className="versions auditPanel">
      <summary>
        研究一致性檢查 ·{" "}
        {issues.length ? issues.length + " 項待核對" : "檢視推論"}
      </summary>
      <small>
        依欄位、關聯與用詞提供線索，不評分。系統無法判斷證據真偽或推論是否成立。
      </small>
      {issues.length > 0 ? (
        <>
          {stage === -1 && (
            <div className="mentorHint">
              <b>建議先核對</b>
              <small>
                優先檢查安全、問題與方法，再回查證據。每個方向先列一處，最多三項。
              </small>
              {priorities(issues).map(({ topic, issue }) => (
                <div key={topic}>
                  <button className="textlink" onClick={() => jump(issue)}>
                    前往核對 · {topic} ↗
                  </button>
                  <p>{coaching[topic]}</p>
                </div>
              ))}
            </div>
          )}
          {issues.length > 5 && (
            <label className="field">
              依階段查看
              <select
                value={stage}
                onChange={(e) => {
                  select(+e.target.value);
                  more(6);
                }}
              >
                <option value="-1">全部階段</option>
                {stages.map(
                  (v, i) =>
                    issues.some((x) => x.stage === i) && (
                      <option key={v} value={i}>
                        {v} · {issues.filter((x) => x.stage === i).length}
                      </option>
                    ),
                )}
              </select>
            </label>
          )}
          {items.slice(0, max).map((v, i) => (
            <button className="traceIssue" key={i} onClick={() => jump(v)}>
              <small>
                {v.section} · {stages[v.stage]} ↗
              </small>
              {v.message}
            </button>
          ))}
          {items.length > max && (
            <button className="textlink" onClick={() => more(max + 6)}>
              再看 6 項
            </button>
          )}
        </>
      ) : (
        <p>
          目前沒有觸發規則。試著拿掉一筆最有力的證據，剩下的資料還能支持同樣的結論嗎？
        </p>
      )}
    </details>
  );
}
