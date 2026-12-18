import { useState } from "react";
import { Field, type Edit } from "./common";
import { type Draft, type Project } from "./model";
import {
  availablePlan,
  capture,
  differences,
  entries,
  reasonToWait,
  recent,
} from "./phase";
import "./history.css";

export function versionName(p: Project, d: Draft) {
  return (
    d.kind +
    "第 " +
    (p.drafts?.slice(p.drafts.indexOf(d)).filter((v) => v.kind === d.kind)
      .length ?? 1) +
    " 版 · " +
    d.date +
    " · " +
    d.method
  );
}
export function Original({ d }: { d: Draft }) {
  return (
    <dl className="snapshot">
      {entries(d)
        .filter(([, v]) => v.trim())
        .map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      {d.reason && (
        <div>
          <dt>保留理由</dt>
          <dd>{d.reason}</dd>
        </div>
      )}
    </dl>
  );
}
export function Changes({ d, p }: { d: Draft; p: Project }) {
  const diff = differences(d, p);
  if (!diff.length) return <p>目前內容與此版本相同。</p>;
  return (
    <>
      <p>與現在相較，有 {diff.length} 項不同。</p>
      {diff.map(({ name, label, before, after }) => (
        <div className="draftDiff" key={name}>
          <div>
            <small>保留時 · {name}</small>
            <div>{before || "尚未填寫"}</div>
          </div>
          <div>
            <small>現在 · {label}</small>
            <div>{after || "尚未填寫"}</div>
          </div>
        </div>
      ))}
    </>
  );
}
export function History({
  p,
  save,
  set,
  kind,
}: { kind: Draft["kind"] } & Edit) {
  const list = p.drafts?.filter((d) => d.kind === kind) || [];
  const [selected, select] = useState("");
  const d = list.find((d) => d.id === selected) || list[0];
  const reason = kind === "問題" ? "topicnote" : "plannote";
  const wait = reasonToWait(p, kind);
  return (
    <details className="versions">
      <summary>
        {kind === "問題" ? "對照改題前後" : "保留與比較研究設計"}
        {list.length ? " · " + list.length + " 版" : ""}
      </summary>
      <p>
        {kind === "問題"
          ? "先保留自己的想法，再修改上方問題或下方範圍。對照前後，想想縮小範圍後，哪些問題變得能回答？"
          : "保留當下的問題、資源與方法。調整一項條件後，哪些結果就無法和原計畫直接比較？"}
      </p>
      {d && (
        <>
          <label className="field">
            對照版本
            <select value={d.id} onChange={(e) => select(e.target.value)}>
              {list.map((v) => (
                <option key={v.id} value={v.id}>
                  {versionName(p, v)}
                  {v.reason ? " · " + v.reason.slice(0, 30) : ""}
                </option>
              ))}
            </select>
          </label>
          {d.reason && <div className="decision">{d.reason}</div>}
          <Changes p={p} d={d} />
          <details>
            <summary>查看保留內容</summary>
            <Original d={d} />
          </details>
        </>
      )}
      {!wait && (
        <Field
          small
          limit={300}
          label="為什麼保留這一版？（選填）"
          value={p.f[reason]}
          on={(v) => set(reason, v)}
        />
      )}
      <div className="bar">
        <button
          className="secondary"
          disabled={!!wait}
          onClick={() => {
            const draft = capture(p, kind, p.f[reason] || "");
            save({
              drafts: [draft, ...(p.drafts || [])],
              f: { ...p.f, [reason]: "" },
            });
            select(draft.id);
          }}
        >
          保留這版{kind}
        </button>
        <small role="status">
          {wait || "保留後可在完整備份和列印歷程中查看。"}
        </small>
      </div>
    </details>
  );
}
export function JournalPlan({ p, id }: { p: Project; id: string }) {
  const d = p.drafts?.find((v) => v.id === id);
  if (!d) return null;
  const changed = differences(d, p).length;
  return (
    <details className="versions">
      <summary>
        {versionName(p, d)}
        {changed ? " · 設計已變動" : ""}
      </summary>
      {!!changed && <Changes d={d} p={p} />}
      <h4>建立紀錄時的設計</h4>
      <Original d={d} />
    </details>
  );
}
export function PlanNotice({ p, go }: { p: Project; go: (i: number) => void }) {
  const d = recent(p, "設計");
  if (availablePlan(p) && d)
    return (
      <small>新增紀錄會連結{versionName(p, d)}，日後改題仍可查回原計畫。</small>
    );
  if (!d) return null;
  return (
    <div className="notice warn">
      {differences(d, p).length
        ? "設計已有變動，請保留新版並重新核對安全與倫理。"
        : "請先與老師確認安全與倫理。"}
      新增的日誌不會連結舊設計。
      <button className="textlink" onClick={() => go(2)}>
        回到方法設計
      </button>
    </div>
  );
}
