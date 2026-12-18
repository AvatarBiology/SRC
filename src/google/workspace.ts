import { plans } from "../guide";
import { nonempty, planKey, summarize, today, type Project } from "../model";
import { request } from "./drive";
import { GoogleIssue, type Grant } from "./identity";

export type Table = {
  name: string;
  headers: string[];
  rows: (number | string)[][];
};
export type Format = "Docs" | "Sheets";
export type Extract = { title: string; format: Format; tables: Table[] };
export type Completed = { url: string; name: string };
const rowFilter = (rows: string[][]) => rows.filter((r) => r.some(nonempty));
export function extractTables(p: Project): Table[] {
  const byId = new Map([
    ...p.sources.map((s) => [s.id, s.title] as const),
    ...p.logs.map((l) => [l.id, l.date + " " + l.goal] as const),
  ]);
  const sourceNames = (ids: string[]) =>
    ids.map((id) => byId.get(id)).join("\n");
  const fields = (items: [string, string | undefined][]) =>
    items.filter(([, v]) => nonempty(v)).map(([k, v]) => [k, v!]);
  const stats = summarize(p.f.values || "");
  return [
    {
      name: "研究問題",
      headers: ["項目", "我的紀錄"],
      rows: fields([
        ["研究問題", p.f.question],
        ["研究動機", p.f.why],
        ["對象與範圍", p.f.scope],
        ["判準與指標", p.f.indicator],
        ["可用資源", p.f.resource],
        ["資源備案", p.f.fallback],
        ["研究差異", p.f.gap],
        ["預計完成日期", p.f.deadline],
      ]),
    },
    {
      name: "方法設計",
      headers: [p.method, "我的規劃"],
      rows: fields([
        ...[...plans[p.method], "選擇理由"].map((k, i): [string, string] => [
          k,
          p.f[planKey(p, i)],
        ]),
        ["設計修正", p.f[planKey(p, 5)]],
      ]),
    },
    {
      name: "研究日誌",
      headers: [
        "日期",
        "目的與工作",
        "原始資料與觀察",
        "差異與意外",
        "貢獻與下次調整",
      ],
      rows: p.logs
        .filter((l) => [l.goal, l.raw, l.change, l.next].some(nonempty))
        .map((l) => [l.date, l.goal, l.raw, l.change, l.next])
        .sort((a, b) => a[0].localeCompare(b[0])),
    },
    {
      name: "文獻比較",
      headers: [
        "名稱",
        "作者",
        "年份",
        "類別",
        "出版資訊",
        "方法",
        "閱讀筆記",
        "限制",
        "研究關聯",
        "已核對引註",
      ],
      rows: p.sources
        .filter((s) =>
          [
            s.title,
            s.author,
            s.year,
            s.doi,
            s.approach,
            s.finding,
            s.limit,
            s.relation,
          ].some(nonempty),
        )
        .map((s) => [
          s.title,
          s.author,
          s.year,
          s.kind,
          s.doi,
          s.approach,
          s.finding,
          s.limit,
          s.relation,
          s.cited ? "是" : "否",
        ]),
    },
    {
      name: "觀點矩陣",
      headers: ["面向", "來源 A", "來源 B", "關係", "判斷依據"],
      rows: (p.comparisons || []).map((v) => [
        v.lens,
        byId.get(v.left) || "",
        byId.get(v.right) || "",
        v.verdict,
        v.reason,
      ]),
    },
    {
      name: "測量數值",
      headers: ["序號", "統計練習原始數值"],
      rows: stats?.values.map((v, i) => [i + 1, v]) ?? [],
    },
    {
      name: "主張與證據",
      headers: ["主張", "推論", "限制", "支持來源", "相反來源"],
      rows: rowFilter(
        p.claims.map((c) => [
          c.statement,
          c.reason,
          c.limit,
          sourceNames(c.support),
          sourceNames(c.against),
        ]),
      ),
    },
    {
      name: "分析與反思",
      headers: ["項目", "我的紀錄"],
      rows: fields([
        ["文獻綜合比較", p.f.compare],
        ["分析方法與理由", p.f.stat_reason],
        ["客觀結果", p.f.result],
        ["學習反思", p.f.reflect],
      ]),
    },
    {
      name: "決策歷程",
      headers: ["日期", "決策紀錄"],
      rows: p.decisions
        .slice()
        .reverse()
        .map((d) => [d.date, d.text]),
    },
  ];
}
export function createExtract(
  p: Project,
  tables: Table[],
  format: Format,
): Extract {
  return {
    title:
      p.title +
      " · " +
      (tables.length === 1 ? tables[0].name : "研究紀錄") +
      " · " +
      today(),
    format,
    tables,
  };
}
const clean = (value: string | number) =>
  String(value)
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b-\u001f\ue000-\uf8ff]/g, "");
export function docContent(data: Extract) {
  let text = "";
  const styles: unknown[] = [];
  function heading(s: string, namedStyleType: string) {
    const startIndex = 1 + text.length;
    text += clean(s).replace(/[\t\n]/g, " ");
    styles.push({
      updateParagraphStyle: {
        range: { startIndex, endIndex: startIndex + text.length },
        paragraphStyle: { namedStyleType },
        fields: "namedStyleType",
      },
    });
    text += "\n";
  }
  heading(data.title, "TITLE");
  for (const t of data.tables) {
    heading(t.name, "HEADING_1");
    for (const row of t.rows) {
      row.forEach((cell, i) => {
        if (cell !== "") text += t.headers[i] + "　" + clean(cell) + "\n";
      });
      text += "\n";
    }
  }
  return {
    text,
    requests: [{ insertText: { location: { index: 1 }, text } }, ...styles],
  };
}
export function sheetContent(data: Extract) {
  return {
    properties: { title: data.title, locale: "zh_TW" },
    sheets: data.tables.map((t, sheetId) => {
      const rows = [t.headers, ...t.rows];
      return {
        properties: {
          sheetId,
          title: t.name,
          gridProperties: {
            rowCount: Math.max(20, rows.length),
            columnCount: t.headers.length,
            frozenRowCount: 1,
          },
        },
        data: [
          {
            columnMetadata: t.headers.map((_, i) => ({
              pixelSize: i === 0 ? 175 : 240,
            })),
            rowData: rows.map((row, index) => ({
              values: row.map((v) => ({
                // Text stays literal, including student notes that begin with "=".
                userEnteredValue:
                  typeof v === "number"
                    ? { numberValue: v }
                    : { stringValue: v },
                userEnteredFormat:
                  index === 0
                    ? {
                        backgroundColor: { red: 0.06, green: 0.34, blue: 0.33 },
                        textFormat: {
                          bold: true,
                          foregroundColor: { red: 1, green: 1, blue: 1 },
                        },
                        verticalAlignment: "MIDDLE",
                        wrapStrategy: "WRAP",
                      }
                    : { wrapStrategy: "WRAP", verticalAlignment: "TOP" },
              })),
            })),
          },
        ],
      };
    }),
  };
}
const baseDocs = "https://docs.googleapis.com/v1/documents";
const baseSheets = "https://sheets.googleapis.com/v4/spreadsheets";
function checkedId(id: unknown) {
  if (typeof id !== "string" || !/^[-_a-zA-Z0-9]+$/.test(id))
    throw new GoogleIssue("未取得有效的檔案編號，請先到 Drive 查看。");
  return id;
}
export async function exportWorkspace(
  grant: Grant,
  signal: AbortSignal,
  data: Extract,
): Promise<Completed> {
  if (!data.tables.length || data.tables.some((t) => !t.rows.length))
    throw new GoogleIssue("請選擇至少一項有內容的紀錄。");
  const body = (content: unknown) => {
    const json = JSON.stringify(content);
    if (new Blob([json]).size > 2_000_000)
      throw new GoogleIssue(
        "內容超過單次匯出的 2 MB 限制。請減少項目，或分次下載本機資料。",
      );
    return {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json,
    };
  };
  if (data.format === "Sheets") {
    if (
      data.tables.some((t) =>
        t.rows.some((row) => row.some((v) => String(v).length > 50000)),
      )
    )
      throw new GoogleIssue(
        "有儲存格超過 50,000 字元，請改用文件或下載本機資料。",
      );
    const sheet = await request(
      grant,
      signal,
      baseSheets + "?fields=spreadsheetId",
      body(sheetContent(data)),
    );
    const id = checkedId((await sheet.json()).spreadsheetId);
    return {
      name: data.title,
      url: "https://docs.google.com/spreadsheets/d/" + id + "/edit",
    };
  }
  const content = body({ requests: docContent(data).requests });
  const doc = await request(
    grant,
    signal,
    baseDocs + "?fields=documentId",
    body({ title: data.title }),
  );
  const id = checkedId((await doc.json()).documentId);
  try {
    await request(grant, signal, baseDocs + "/" + id + ":batchUpdate", content);
  } catch (e) {
    throw new GoogleIssue(
      "已建立文件，但無法確認內容是否寫入。請先到 Drive 檢查「" +
        data.title +
        "」。" +
        (e instanceof GoogleIssue ? e.message : ""),
      e instanceof GoogleIssue && e.reconnect,
    );
  }
  return {
    name: data.title,
    url: "https://docs.google.com/document/d/" + id + "/edit",
  };
}
export function csvText(table: Table) {
  function escape(v: string | number) {
    let value = String(v);
    if (typeof v === "string" && /^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/.test(v))
      value = "'" + value;
    return '"' + value.replaceAll('"', '""') + '"';
  }
  return (
    "\ufeff" +
    [table.headers, ...table.rows]
      .map((row) => row.map(escape).join(","))
      .join("\r\n")
  );
}
export function downloadExtract(data: Extract) {
  const csv = data.format === "Sheets";
  const content = csv ? csvText(data.tables[0]) : docContent(data).text;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: csv ? "text/csv;charset=utf-8" : "text/plain;charset=utf-8",
    }),
  );
  a.download =
    data.title.replace(/[\\/:*?"<>|]/g, "-") + (csv ? ".csv" : ".txt");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
