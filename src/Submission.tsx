import { useState, useEffect } from "react";
import { Download, FileInput, Send } from "lucide-react";
import { Check, Field, type Edit } from "./common";
import { stages } from "./model";
import {
  buildPacket,
  packet,
  readFile,
  response,
  rows,
  sections,
  sendFile,
  stamp,
  type Packet,
  type Response,
} from "./review";

export function Preview({ v }: { v: Packet }) {
  return (
    <div className="reviewPreview">
      <small>
        {v.alias} · {v.track} · {stamp(v.date)} · 版本 {v.key.slice(0, 8)}
      </small>
      {rows(v).map((s) => (
        <div key={s.name}>
          <b>{s.name}</b>
          <p>{s.text}</p>
        </div>
      ))}
      <small>各階段已記錄的活動數（每階段 3 項）</small>
      <div className="miniLevels">
        {v.levels.map((n, i) => (
          <span key={i}>
            {stages[i]} {n}
          </span>
        ))}
      </div>
    </div>
  );
}
export function Comments({ v }: { v: Response }) {
  return (
    <div className="reviewPreview">
      <b>
        {v.status} · {v.due ? "期限 " + v.due : stamp(v.date)}
      </b>
      <p>{v.comment}</p>
      <b>下一步</b>
      <p>{v.action}</p>
    </div>
  );
}
export function Submission({ p, set, save }: Edit) {
  const [chosen, pick] = useState<string[]>([]),
    [v, preview] = useState<Packet>(),
    [reply, show] = useState<Response>(),
    [msg, tell] = useState("");
  const options = sections(p),
    f = p.f,
    received = p.reviews || [];
  const selectedText = JSON.stringify(
    options.filter((o) => chosen.includes(o.name)),
  );
  useEffect(() => preview(undefined), [selectedText]);
  async function receive(file: File) {
    show(undefined);
    tell("");
    try {
      const r = response.parse(await readFile(file));
      if (r.project !== (f.reviewkey || p.id) || !f["sent_" + r.key])
        return tell("找不到相符的送審紀錄。請開啟當初送審的專案。");
      if (received.some((x) => x.key === r.key && x.date === r.date))
        return tell("這份回饋已匯入。");
      show(r);
    } catch {
      tell("無法辨識，請選擇教師回覆的 JSON 檔。");
    }
  }
  return (
    <section id="submission" tabIndex={-1} className="box handin">
      <h3>
        <Send />
        送審與教師回饋
      </h3>
      <p>
        只交出想討論的片段。檔案包含專案名稱、代號、研究類別、方法、活動數及版本識別碼。請先移除個資。下載後由你自行交給老師。
      </p>
      <details>
        <summary>準備送審檔</summary>
        <Field
          small
          limit={36}
          label="老師分配的代號"
          value={f.alias}
          on={(x) => {
            set("alias", x);
            preview(undefined);
          }}
          placeholder="例如 A03，請勿填姓名"
        />
        <Field
          label="這次需要協助的地方"
          limit={4000}
          value={f.requesthelp}
          on={(x) => {
            set("requesthelp", x);
            preview(undefined);
          }}
        />
        <small>
          「優先核對方向」只附最多三個類別，沒有原文或筆記。最近一次完整答辯含已保存的所有追問與回答。2.9.2
          版在研究問題之外最多接收 12 段，2.9.1 版在研究問題之外最多接收 11
          段。「自評與提問」包含六階段的自評與提問。「觀念練習摘要」只列目前適用的觀念名稱與獨立題自評，不含作答。老師若用
          2.7 或 2.8 版，研究問題以外最多附 10 段。2.6 或 2.5 版最多各附 9 或 8
          段。勾選「證據關聯摘要」會分享相關主張、對應結果、假說、判斷、文獻篇名、日誌日期與目的、逐筆說明及反證回應，請先檢查是否含個資。
        </small>
        <div className="pair">
          {options.map((s) => (
            <Check
              key={s.name}
              label={"附上" + s.name}
              value={chosen.includes(s.name)}
              on={(x) => {
                pick(
                  x ? [...chosen, s.name] : chosen.filter((y) => y !== s.name),
                );
                preview(undefined);
              }}
            />
          ))}
        </div>
        <button
          className="secondary"
          disabled={
            !f.alias?.trim() || (!chosen.length && !f.requesthelp?.trim())
          }
          onClick={() => {
            const next = buildPacket(p, f.alias, f.requesthelp || "", chosen);
            if (!packet.safeParse(next).success) {
              tell("片段過長。研究問題限 4,000 字，其他各段限 16,000 字。");
              return;
            }
            tell("");
            preview(next);
          }}
        >
          預覽送審內容
        </button>
        {v && (
          <>
            <Preview v={v} />
            <small>
              以下載時的預覽版本為準。若已修改研究，請重新預覽。送審檔未加密。
            </small>
            <button
              className="primary"
              onClick={() => {
                save({
                  f: { ...f, reviewkey: v.project, ["sent_" + v.key]: v.date },
                });
                sendFile("SRC-送審-" + v.key.slice(0, 8), v);
                preview(undefined);
                tell("已建立送審檔。請保留此專案並備份，以便匯入回饋。");
              }}
            >
              <Download />
              確認下載送審檔
            </button>
          </>
        )}
      </details>
      <label className="field">
        <span>
          <FileInput /> 匯入教師回饋
        </span>
        <input
          type="file"
          accept=".json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void receive(file);
          }}
        />
      </label>
      {msg && (
        <div className="notice" role="status">
          {msg}
        </div>
      )}
      {reply && (
        <>
          <small>
            請確認回傳來源。系統只比對專案與版本，無法驗證教師身分。
          </small>
          <Comments v={reply} />
          <button
            className="secondary"
            onClick={() => {
              save({ reviews: [reply, ...received] });
              show(undefined);
            }}
          >
            加入本專案
          </button>
        </>
      )}
      {received.map((x) => (
        <details key={x.key + x.date} open={x === received[0] || undefined}>
          <summary>
            {x.status} · 送審版 {x.key.slice(0, 8)} · {stamp(x.date)}
          </summary>
          <Comments v={x} />
          <Field
            label="我的修訂紀錄"
            value={x.revision}
            on={(revision) =>
              save({
                reviews: received.map((r) =>
                  r === x ? { ...r, revision } : r,
                ),
              })
            }
          />
        </details>
      ))}
    </section>
  );
}
