import { CompareFiles } from "./Preparation";
import { useEffect, useRef, useState } from "react";
import { FileSearch, ArrowRight, Upload } from "lucide-react";
import { type Edit, Field } from "./common";
import { inspect, readiness, type Sheet } from "./precheck";

export function Preflight({
  p,
  set,
  go,
}: Omit<Edit, "save"> & { go: (stage: number) => void }) {
  const [pages, show] = useState<Sheet[]>([]);
  const [busy, wait] = useState(false),
    [err, report] = useState(""),
    [title, name] = useState("");
  const input = useRef<HTMLInputElement>(null),
    pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const paper = p.track === "小論文";
  const gaps = readiness(p);
  const findings = pages.length ? inspect(p, pages, title) : [];
  async function read(file: File) {
    show([]);
    name("");
    report("");
    if (file.size > 12000000 || !file.name.toLowerCase().endsWith(".pdf"))
      return report("請選擇 12 MB 以內的 PDF。");
    const ctrl = new AbortController();
    pending.current = ctrl;
    wait(true);
    try {
      const { readPdf } = await import("./pdf");
      const sheets = await readPdf(await file.arrayBuffer(), ctrl.signal);
      if (!ctrl.signal.aborted) show(sheets);
    } catch (e) {
      if (!ctrl.signal.aborted)
        report(
          e instanceof Error && ["pages", "size"].includes(e.message)
            ? "超過 60 頁或文字量過大，請改用下方自評。"
            : "無法讀取。請用新版瀏覽器開啟未加密的 PDF，或改用下方自評。",
        );
    } finally {
      if (!ctrl.signal.aborted) wait(false);
    }
  }
  return (
    <>
      <section className="box precheck">
        <h3>
          <FileSearch />
          文件預檢
        </h3>
        <p>
          {paper ? "小論文 · 115 學年度" : "科展 · 作品說明書"}。在本機暫讀
          PDF，離開本階段就清除。僅檢視文字和版面線索，無法認定合格。
        </p>
        <input
          hidden
          type="file"
          ref={input}
          aria-label="選擇預檢檔案"
          accept="application/pdf,.pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void read(f);
          }}
        />
        <div className="bar">
          <button
            className="secondary"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <Upload />
            {busy
              ? "正在讀取…"
              : pages.length
                ? "重新選取 PDF"
                : "選取 PDF 預檢"}
          </button>
          {pages.length > 0 ? (
            <button
              onClick={() => {
                show([]);
                name("");
              }}
            >
              清除檢查
            </button>
          ) : busy ? (
            <button
              onClick={() => {
                pending.current?.abort();
                wait(false);
              }}
            >
              取消讀取
            </button>
          ) : (
            <small>上限 12 MB · 60 頁</small>
          )}
        </div>
        {err && (
          <p className="notice warn" role="alert">
            {err}
          </p>
        )}
        {!!pages.length && (
          <>
            {paper && (
              <Field
                small
                label="實際報名篇名（僅本次比對）"
                value={title}
                on={name}
                placeholder="依報名資料輸入完整篇名"
                limit={300}
              />
            )}
            <section className="findings" aria-label="文件比對結果">
              {findings.map((v) => (
                <div key={v.label}>
                  <span
                    className={"tag " + (v.status === "核對" ? "warn" : "")}
                  >
                    {v.status}
                  </span>
                  <div>
                    <b>{v.label}</b>
                    <p>{v.detail}</p>
                  </div>
                </div>
              ))}
            </section>
            {paper && Number(p.f.pages) !== pages.length && (
              <button
                className="secondary"
                onClick={() => set("pages", String(pages.length))}
              >
                帶入 {pages.length} 頁至下方自評
              </button>
            )}
            <small>
              圖像、分欄、字型編碼及外文縮寫可能影響辨識。請人工核對姓名、引文、字型、版面與圖片。預檢結果不會自動勾選自評。
            </small>
          </>
        )}
        <div hidden={!pages.length}>
          <CompareFiles items={findings} count={pages.length} />
        </div>
      </section>
      <details className="box" open={gaps.length > 0}>
        <summary>研究歷程回查 · {gaps.length} 項待補</summary>
        {gaps.length ? (
          gaps.map(([s, i]) => (
            <button className="gapJump" key={s} onClick={() => go(i)}>
              {s}
              <ArrowRight />
            </button>
          ))
        ) : (
          <p>研究欄位已填寫。請逐項確認內容與最後版本一致。</p>
        )}
        <small>供研究練習使用，與競賽評分分開。</small>
      </details>
    </>
  );
}
