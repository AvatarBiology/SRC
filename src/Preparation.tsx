import { useState } from "react";
import { type Edit, Field } from "./common";
import { readiness, type Finding } from "./precheck";
import { warnings, paperLabels, fairLabels } from "./guide";
import { defenseNames } from "./learning";
import { today } from "./model";
export function CompareFiles({
  items,
  count,
}: {
  items: Finding[];
  count: number;
}) {
  const [previous, keep] = useState<{
    count: number;
    state: Record<string, string>;
  }>();
  const state: Record<string, string> = {};
  for (const v of items)
    if (!state[v.label] || v.status === "核對") state[v.label] = v.status;
  return (
    <details className="versions">
      <summary>比較兩次 PDF 預檢</summary>
      <p>
        只在本頁暫存前一版頁數與項目狀態。保留後按上方「重新選取
        PDF」。請使用相同篇名設定，未再出現的提醒仍需人工核對。
      </p>
      {previous && (
        <>
          <b>
            前版 {previous.count} 頁 → 本版 {count} 頁
          </b>
          {Array.from(
            new Set([...Object.keys(previous.state), ...Object.keys(state)]),
          ).map((k) => (
            <p key={k}>
              {k}　{previous.state[k] || "未列出"} → {state[k] || "未列出"}
            </p>
          ))}
          <button onClick={() => keep(undefined)}>清除前版摘要</button>
        </>
      )}
      <button className="secondary" onClick={() => keep({ count, state })}>
        保留本次預檢摘要
      </button>
    </details>
  );
}
export function Preparation({ p, set }: Edit) {
  const labels = p.track === "小論文" ? paperLabels : fairLabels;
  const missing = labels.filter((_, i) => p.f["check" + i] !== "yes");
  const rounds = defenseNames.filter(
    (_, i) =>
      !(
        p.f["archived" + i] === "yes" ||
        (p.f["oral" + i]?.trim() && p.f["reply" + i]?.trim())
      ),
  );
  const tasks = [...warnings(p), ...readiness(p).map(([s]) => s), ...missing];
  const lines = [
    "SRC · " + p.track + " · " + today(),
    "準備用清單，非正式認證。另請重查最新版 PDF 與當屆簡章。",
    "待核對",
    ...(tasks.length ? tasks.map((x) => "□ " + x) : ["未觸發提醒"]),
    "尚待練習的答辯面向",
    rounds.join("、") || "已練習各面向",
    "下一次修訂",
    p.f.revisiontask || "未填",
  ];
  return (
    <details className="versions">
      <summary>
        參賽準備清單 · 人工核對剩 {missing.length} 項 · 答辯剩 {rounds.length}{" "}
        題
      </summary>
      <small>
        依本專案的欄位與作答整理。PDF 只在文件檢查頁暫讀，未列入此清單。
      </small>
      {rounds.length > 0 && (
        <button
          className="textlink"
          onClick={() => set("reviewtab", "口試練習")}
        >
          前往口試練習 →
        </button>
      )}
      <Field
        label="下一次修訂的具體行動"
        value={p.f.revisiontask}
        limit={500}
        on={(v) => set("revisiontask", v)}
      />
      <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {lines.join("\n")}
      </pre>
      <button
        className="secondary"
        onClick={() => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob(["\uFEFF" + lines.join("\r\n")], {
              type: "text/plain;charset=utf-8",
            }),
          );
          a.download = "SRC-參賽準備-" + today() + ".txt";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        }}
      >
        下載準備清單
      </button>
    </details>
  );
}
