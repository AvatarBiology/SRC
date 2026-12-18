import { useState } from "react";
import { Field, Modal } from "./common";
import { restore, stages, today, type Project } from "./model";
import { sendFile } from "./review";
import fair from "../教師演練/teacher-fair.json?raw";
import paper from "../教師演練/teacher-paper.json?raw";
export function Cases({ add }: { add: (p: Project) => void }) {
  return (
    <div className="notice">
      <b>教師測試站 · 一鍵演練</b>
      <p>使用虛構教材，每次建立獨立副本。正式站的本機專案不會自動帶入。</p>
      <div className="row" style={{ flexWrap: "wrap" }}>
        {[fair, paper].map((raw, i) => (
          <button
            key={i}
            className="secondary"
            onClick={() => {
              const v = restore(raw);
              v.title =
                (i ? "閱讀條件" : "鋪面溫差") +
                " · 教師演練（虛構資料） " +
                today() +
                " " +
                new Date().toTimeString().slice(0, 8);
              add(v);
            }}
          >
            {i ? "小論文 · 比較文獻" : "科展 · 檢查反證"}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Feedback({ area }: { area: string }) {
  const [open, show] = useState(false),
    [kind, choose] = useState("操作問題"),
    [steps, write] = useState(""),
    [wish, expect] = useState(""),
    [feature, set] = useState("");
  const browser =
    navigator.userAgent
      .match(/(Edg|Firefox|Chrome|Version)\/\d+/g)
      ?.at(-1)
      ?.replace("Version", "Safari") || "未辨識";
  const data = {
    版本: "SRC 2.9.1 BETA",
    日期: today(),
    位置: area,
    功能: feature,
    類型: kind,
    環境: location.protocol === "file:" ? "離線單檔" : "網站",
    瀏覽器: browser,
    視窗: innerWidth + " × " + innerHeight,
    現象: steps,
    建議: wish,
  };
  return (
    <>
      <button className="textlink" onClick={() => show(true)}>
        回報測試問題
      </button>
      {open && (
        <Modal title="回報測試問題" close={() => show(false)}>
          <p>只下載到本機，不會送出。請勿貼入個資、帳號、密碼或未公開資料。</p>
          <label className="field">
            問題類型
            <select value={kind} onChange={(e) => choose(e.target.value)}>
              {[
                "操作問題",
                "研究引導",
                "統計與圖表",
                "畫面顯示",
                "登入與備份",
                "改善建議",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <Field small label="使用的功能" value={feature} on={set} limit={80} />
          <Field
            label="操作步驟與實際現象"
            value={steps}
            on={write}
            limit={2000}
          />
          <Field label="預期結果或建議" value={wish} on={expect} limit={1000} />
          <details>
            <summary>預覽完整回報內容</summary>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {JSON.stringify(data, null, 2)}
            </pre>
          </details>
          <small>
            會附上版本、日期、所在頁面、瀏覽器與視窗尺寸。請自行交付下載的
            JSON。
          </small>
          <button
            className="primary"
            disabled={!steps.trim()}
            onClick={() =>
              sendFile("SRC-beta-" + today() + "-" + Date.now(), data)
            }
          >
            下載回報檔
          </button>
          <button
            onClick={() => {
              write("");
              expect("");
              set("");
              choose("操作問題");
            }}
          >
            清空表單
          </button>
        </Modal>
      )}
    </>
  );
}
export function areaName(name: string, p?: Project) {
  return (
    name +
    (p
      ? " · " +
        stages[p.stage] +
        (p.stage === 5
          ? " · " +
            (["送審回饋", "口試練習", "學習回顧"].includes(p.f.reviewtab)
              ? p.f.reviewtab
              : "文件檢查")
          : "")
      : "")
  );
}
