import { useState } from "react";
import { Check, Ext } from "./common";
import { today, type Project } from "./model";
import { links } from "./guide";
import { sections, oralLabel } from "./review";

export function RuleGuide({ p }: { p: Project }) {
  const paper = p.track === "小論文";
  const used = p.sources.filter((s) => s.cited);
  const missing = used.filter(
    (s) => !s.author.trim() || !s.year.trim() || !s.title.trim(),
  );
  const targets = paper
    ? [
        [
          "核對引註",
          "逐段找出借用的觀點，對照作者和年代，確認文末有對應書目。不要只用註腳代替內文引註。",
        ],
        [
          "追查圖表",
          "逐張標出自製、改繪或引用。若資料來自他人，確認讀者可以從圖表追到出處。",
        ],
        [
          "抽查原文",
          "從一段引文回到原文核對語意、引號及字數。訪談資料另查引註規定並去識別化。",
        ],
      ]
    : [
        [
          "原始紀錄",
          "任選一張海報圖表，翻到研究日誌對應的日期，說明資料來源、單位與計算方式。備妥日誌及參考文獻。",
        ],
        ["推論範圍", "請同伴挑一筆不符合預期的觀察，說明它會如何影響結論。"],
        [
          "分工與理解",
          "每位作者輪流說明自己做的決定，再解讀其他成員負責的圖表。",
        ],
      ];
  return (
    <details className="versions">
      <summary>
        {paper ? "115 學年度小論文 · 引註抽查" : "全國科展 · 評審前演練"}
      </summary>
      <p>
        {paper
          ? "已標記引用 " +
            used.length +
            " 筆，其中 " +
            missing.length +
            " 筆缺作者、年份或篇名。請到文獻筆記核對。"
          : "有原始紀錄或位置的日誌 " +
            p.logs.filter((l) => l.raw.trim()).length +
            " 筆。請確認到場能調閱原件。"}
      </p>
      {missing.length > 0 && paper && (
        <ul>
          {missing.slice(0, 5).map((s) => (
            <li key={s.id}>{s.title || "未填篇名"}</li>
          ))}
        </ul>
      )}
      {targets.map(([name, body]) => (
        <p key={name}>
          <b>{name}</b>　{body}
        </p>
      ))}
      <small>
        上述為練習建議，計數只反映工作室紀錄。請另查當屆公告、地方與校內要求。
      </small>
      <Ext
        url={
          paper
            ? "https://cmsh.tc.edu.tw/p/406-1065-634006,r2305.php"
            : links.safe
        }
      >
        {paper ? "115 學年度引註與參考文獻範例" : "科教館安全規則"}
      </Ext>
    </details>
  );
}
type Part = { name: string; text: string };
export function portfolioParts(p: Project): Part[] {
  const selected = [
    "研究問題",
    "文獻綜合比較",
    "方法與設計修正",
    "統計選法",
    "客觀結果",
    "主張與限制",
    "證據關聯摘要",
    oralLabel,
    "學習反思",
    "最近一次修訂紀錄",
  ];
  return [
    ...sections(p, false).filter((x) => selected.includes(x.name)),
    {
      name: "問題與設計版本",
      text: (p.drafts || [])
        .map((d) => [d.date, d.kind, d.reason].join(" · "))
        .join("\n"),
    },
    {
      name: "日誌中的調整",
      text: p.logs
        .filter((l) => l.change.trim())
        .map((l) => l.date + "　" + l.change)
        .join("\n"),
    },
    {
      name: "研究決策",
      text: p.decisions
        .filter((d) => d.kind === "decision")
        .map((d) => d.date + "　" + d.text)
        .join("\n"),
    },
    { name: "下一次修訂", text: p.f.revisiontask || "" },
  ].filter((s) => s.text.trim());
}
const escape = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export function portfolioHtml(parts: Part[]) {
  return (
    '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>研究歷程摘錄</title><style>body{max-width:44rem;margin:3em auto;padding:0 1rem;color:#183b40;font:16px/1.8 sans-serif;overflow-wrap:anywhere}h2{border-top:1px solid #8baba8;padding-top:1em;font-size:1.15em;break-after:avoid}p{white-space:pre-wrap}@page{size:A4;margin:20mm}@media print{body{margin:0;padding:0}}</style><h1>研究歷程摘錄</h1>SRC　·　' +
    today() +
    "　·　供討論使用，非正式投稿文件" +
    parts
      .map(
        (s) => "<h2>" + escape(s.name) + "</h2><p>" + escape(s.text) + "</p>",
      )
      .join("") +
    "</html>"
  );
}
export function Portfolio({ p }: { p: Project }) {
  const [active, open] = useState(false);
  return (
    <details className="versions" onToggle={(e) => open(e.currentTarget.open)}>
      <summary>製作研究歷程摘錄</summary>
      {active && <Picker parts={portfolioParts(p)} />}
    </details>
  );
}
function Picker({ parts }: { parts: Part[] }) {
  const [keys, pick] = useState<string[]>([]);
  const chosen = parts.filter((s) => keys.includes(s.name));
  return (
    <>
      <p>
        只列已有內容的段落。勾選後請逐段檢查個資。檔案未加密，開啟後可用瀏覽器列印或另存
        PDF。
      </p>
      {!parts.length && <small>先填寫研究問題，或保存一輪答辯。</small>}
      <div className="pair">
        {parts.map((s) => (
          <Check
            key={s.name}
            label={"收錄" + s.name}
            value={keys.includes(s.name)}
            on={(v) =>
              pick(v ? [...keys, s.name] : keys.filter((k) => k !== s.name))
            }
          />
        ))}
      </div>
      <div className="reviewPreview">
        {chosen.map((s) => (
          <div key={s.name}>
            <b>{s.name}</b>
            <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {s.text}
            </p>
          </div>
        ))}
      </div>
      <button
        className="secondary"
        disabled={!chosen.length}
        onClick={() => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob([portfolioHtml(chosen)], {
              type: "text/html;charset=utf-8",
            }),
          );
          a.download = "SRC-研究歷程-" + today() + ".html";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        }}
      >
        下載可列印摘錄
      </button>
    </>
  );
}
