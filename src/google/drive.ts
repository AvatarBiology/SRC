import { z } from "zod";
import { GoogleIssue, type Grant } from "./identity";
import { restore, type Project } from "../model";
const base = "https://www.googleapis.com";
const files = base + "/drive/v3/files";
const uploadPath = "/upload/drive/v3/files";
const max = 10_000_000;
const fileId = z.string().regex(/^[\w-]+$/);
const backup = z.object({
  id: fileId,
  name: z.string(),
  modifiedTime: z.string(),
  size: z.string().regex(/^\d+$/),
});
const page = z.object({
  files: z.array(backup),
  nextPageToken: z.string().optional(),
});
export type Snapshot = z.infer<typeof backup>;
export function snapshotName(p: Project) {
  const date = new Date()
    .toISOString()
    .replaceAll(":", "-")
    .replace("T", " ")
    .slice(0, 19);
  return (
    "SRC · " +
    p.title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-") +
    " · " +
    date +
    " UTC.json"
  );
}
function expired() {
  return new GoogleIssue("Drive 授權已到期，請重新連結。", true);
}
export async function request(
  grant: Grant,
  signal: AbortSignal,
  url: string,
  options: RequestInit = {},
) {
  signal.throwIfAborted();
  const origin = new URL(url).origin;
  if (
    ![
      base,
      "https://docs.googleapis.com",
      "https://sheets.googleapis.com",
    ].includes(origin)
  )
    throw new GoogleIssue("無法驗證 Google 服務網址。");
  if (Date.now() >= grant.expires) throw expired();
  const headers = new Headers(options.headers);
  headers.set("Authorization", "Bearer " + grant.access);
  const r = await fetch(url, {
    ...options,
    headers,
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
  });
  if (r.status === 401) throw expired();
  if (!r.ok && origin !== base && r.status !== 429) {
    const service = origin.includes("sheets.")
      ? "Google Sheets"
      : "Google Docs";
    const reason = await r.json().catch(() => null);
    const disabled = reason?.error?.details?.some?.(
      (item: { reason?: string }) => item.reason === "SERVICE_DISABLED",
    );
    if (disabled)
      throw new GoogleIssue(
        "請由網站管理員在同一 Google Cloud 專案啟用 " +
          service +
          " API，稍後再試。",
      );
    if (r.status === 403)
      throw new GoogleIssue(
        service + " 拒絕存取，請核對學校設定、API 啟用狀態與檔案權限。",
      );
    throw new GoogleIssue(
      service +
        " 未能完成匯出。請檢查內容長度，並到 Drive 確認是否已產生檔案。",
    );
  }
  if (r.status === 403)
    throw new GoogleIssue("Drive 拒絕請求。請確認校方設定、授權與可用容量。");
  if (r.status === 404)
    throw new GoogleIssue("找不到備份或已無存取權，請重新整理清單。");
  if (r.status === 429) throw new GoogleIssue("請求過於頻繁，請稍後重試。");
  if (!r.ok) throw new GoogleIssue("Drive 暫時無法完成請求，請稍後重試。");
  return r;
}
export async function listBackups(
  grant: Grant,
  signal: AbortSignal,
  cursor?: string,
) {
  const q = new URLSearchParams({
    q: "trashed = false and 'me' in owners and mimeType = 'application/json' and appProperties has { key='srcFormat' and value='research-v2' }",
    fields: "nextPageToken,files(id,name,size,modifiedTime)",
    orderBy: "modifiedTime desc",
    pageSize: "20",
    spaces: "drive",
  });
  if (cursor) q.set("pageToken", cursor);
  return page.parse(
    await (await request(grant, signal, files + "?" + q)).json(),
  );
}
export async function upload(
  grant: Grant,
  signal: AbortSignal,
  p: Project,
  name: string,
) {
  const raw = JSON.stringify(p);
  try {
    restore(raw);
  } catch {
    throw new GoogleIssue("專案格式無法驗證，請先下載本機副本。");
  }
  const body = new Blob([raw], { type: "application/json" });
  if (body.size > max) throw new GoogleIssue("備份超過 10 MB，請減少內容。");
  const start = await request(
    grant,
    signal,
    base + uploadPath + "?uploadType=resumable&fields=id",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": "application/json",
        "X-Upload-Content-Length": String(body.size),
      },
      body: JSON.stringify({
        name,
        mimeType: "application/json",
        appProperties: { srcFormat: "research-v2" },
      }),
    },
  );
  const location = start.headers.get("Location");
  if (!location) throw new GoogleIssue("Drive 未回傳上傳位置，請稍後重試。");
  const url = new URL(location);
  if (
    url.origin !== base ||
    url.pathname !== uploadPath ||
    url.username ||
    url.password ||
    !url.searchParams.has("upload_id")
  )
    throw new GoogleIssue("無法驗證上傳位置，已停止備份。");
  const result = await request(grant, signal, url.href, {
    method: "PUT",
    body,
  });
  return fileId.parse((await result.json()).id);
}
export async function importSnapshot(
  grant: Grant,
  signal: AbortSignal,
  s: Snapshot,
) {
  if (Number(s.size) > max) throw new GoogleIssue("檔案超過 10 MB，無法匯入。");
  const response = await request(
    grant,
    signal,
    files + "/" + fileId.parse(s.id) + "?alt=media",
  );
  if (!response.body) throw new GoogleIssue("空白檔案，無法匯入。");
  const reader = response.body.getReader(),
    decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0,
    raw = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > max) {
        await reader.cancel();
        throw Error();
      }
      raw += decoder.decode(value, { stream: true });
    }
    return restore(raw + decoder.decode());
  } catch {
    throw new GoogleIssue(
      "備份下載不完整、格式不符或超過 10 MB。未修改本機專案。",
    );
  } finally {
    reader.releaseLock();
  }
}
