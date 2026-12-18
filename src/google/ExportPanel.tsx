import { useState, useMemo } from "react";
import {
  FileText,
  Sheet,
  CheckCircle2,
  ArrowRight,
  Download,
  CloudUpload,
  ExternalLink,
} from "lucide-react";
import { Modal } from "../common";
import type { Project } from "../model";
import {
  createExtract,
  extractTables,
  docContent,
  downloadExtract,
  exportWorkspace,
  type Extract,
  type Format,
  type Completed,
} from "./workspace";
import type { Grant } from "./identity";
type Props = {
  project: Project;
  email?: string;
  drive?: Grant;
  disabled: boolean;
  perform: (
    label: string,
    fn: (signal: AbortSignal) => Promise<void>,
  ) => Promise<void>;
};
function Preview({ data }: { data: Extract }) {
  if (data.format === "Docs")
    return <pre className="docPreview">{docContent(data).text}</pre>;
  return (
    <div className="tablePreview">
      {data.tables.map((table) => (
        <div key={table.name}>
          <h4>{table.name}</h4>
          <table>
            <thead>
              <tr>
                {table.headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
export function ExportPanel({
  project,
  drive,
  email,
  disabled,
  perform,
}: Props) {
  const tables = useMemo(() => extractTables(project), [project]);
  const [format, choose] = useState<Format>("Docs");
  const [picked, tick] = useState<string[]>([]);
  const selected = tables.filter(
    (t) => t.rows.length && picked.includes(t.name),
  );
  const [draft, preview] = useState<Extract>();
  const [result, finish] = useState<Completed>();
  function send(data: Extract) {
    if (!drive || disabled) return;
    preview(undefined);
    finish(undefined);
    void perform("建立 Google " + data.format + " 中", async (signal) => {
      const file = await exportWorkspace(drive, signal, data);
      if (!signal.aborted) finish(file);
    });
  }
  return (
    <div className="outputSection">
      <div className="bar">
        <h3>匯出研究紀錄</h3>
        <small>只包含勾選的項目和專案名稱</small>
      </div>
      <div className="outputTypes">
        {(["Docs", "Sheets"] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === format}
            onClick={() => {
              choose(name);
              finish(undefined);
            }}
          >
            <span>{name === "Docs" ? <FileText /> : <Sheet />}</span>
            <div>
              Google {name}
              <small>
                {name === "Docs"
                  ? "整理成一份分節文件"
                  : "每個項目獨立成一張工作表"}
              </small>
            </div>
            {format === name && <CheckCircle2 />}
          </button>
        ))}
      </div>
      <div className="outputChoices">
        {tables.map((t) => (
          <label key={t.name} className="check">
            <input
              type="checkbox"
              disabled={!t.rows.length}
              checked={!!t.rows.length && picked.includes(t.name)}
              onChange={(e) => {
                tick(
                  e.target.checked
                    ? [...picked, t.name]
                    : picked.filter((k) => k !== t.name),
                );
                finish(undefined);
              }}
            />
            {t.name}
            <small>{t.rows.length || "未填"}</small>
          </label>
        ))}
      </div>
      {!tables.some((t) => t.rows.length) && (
        <p>先到工作室寫下研究問題或新增日誌，就能在這裡選取內容。</p>
      )}
      <div className="bar">
        <small>
          {drive
            ? "每次確認後建立新檔，不會自動分享或同步。"
            : "可先下載本機檔案。建立 Google 檔案需在網頁版連結 Drive。"}
        </small>
        <button
          className="secondary"
          disabled={disabled || !selected.length}
          onClick={() => preview(createExtract(project, selected, format))}
        >
          預覽匯出
          <ArrowRight />
        </button>
      </div>
      {result && (
        <div className="notice" role="status">
          已建立新檔　
          <a href={result.url} target="_blank" rel="noreferrer">
            {result.name}
            <ExternalLink />
          </a>
        </div>
      )}
      {draft && (
        <Modal
          title={"匯出預覽 · Google " + draft.format}
          close={() => preview(undefined)}
        >
          <div className="exportTitle">{draft.title}</div>
          {drive && <small>儲存帳號　{email}</small>}
          <Preview data={draft} />
          <small>
            以上內容來自你的研究工作室。確認沒有個資再匯出。請使用 JSON
            備份保存完整專案。
          </small>
          <div className="localFiles">
            {draft.format === "Docs" ? (
              <button
                className="secondary"
                onClick={() => downloadExtract(draft)}
              >
                <Download />
                下載文字檔
              </button>
            ) : (
              draft.tables.map((t) => (
                <button
                  key={t.name}
                  className="secondary"
                  onClick={() =>
                    downloadExtract(createExtract(project, [t], draft.format))
                  }
                >
                  <Download />
                  {t.name} CSV
                </button>
              ))
            )}
          </div>
          <div className="bar">
            <button onClick={() => preview(undefined)}>返回</button>
            {drive && (
              <button
                className="primary"
                disabled={disabled}
                onClick={() => send(draft)}
              >
                <CloudUpload />
                建立 Google {draft.format}
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
