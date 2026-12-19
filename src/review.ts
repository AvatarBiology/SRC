import { priorityLabel, priorities, visibleIssues } from "./priorities";
import { conceptSummary, summaryLabel } from "./concepts";
import { reflection, helpLabel } from "./study";
import { z } from "zod";
import { openDB } from "idb";
import { planKey, uuid, type Project } from "./model";
import { learning } from "./learning";
import { plans } from "./guide";

const id = z.string().uuid(),
  code = z.string().trim().min(1).max(36),
  note = z.string().max(4000);
export const outcomes = ["待審閱", "請修訂", "安排討論", "本輪完成"] as const;
export const packet = z
  .object({
    type: z.literal("SRC-review-1"),
    key: id,
    project: id,
    alias: code,
    title: z.string().trim().min(1).max(100),
    track: z.enum(["小論文", "科學展覽"]),
    method: code,
    date: z.string().datetime(),
    question: note,
    help: note,
    levels: z.array(z.number().int().min(0).max(3)).length(6),
    sections: z
      .array(z.object({ name: code, text: z.string().max(16000) }).strict())
      .max(13),
  })
  .strict();
export type Packet = z.infer<typeof packet>;
import { feedback as response } from "./model";
export { response };
export type Response = z.infer<typeof response>;
const entry = z.object({ packet, reply: response.optional() });
export type Entry = z.infer<typeof entry>;
export const attempt = z.object({
  id,
  date: z.string().datetime(),
  alias: code,
  topic: code,
  round: z.enum(["初次", "再試"]),
  seconds: z.number().int().min(0).max(3600),
  repeats: z.number().int().min(0).max(100),
  result: z.enum(["能獨立說明", "提示後能說明", "仍需協助"]),
  note: z.string().max(200),
});
export type Attempt = z.infer<typeof attempt>;
export const book = z.object({
  rooms: z.array(
    z.object({
      id,
      name: code,
      roster: z.array(code),
      entries: z.array(entry),
      attempts: z.array(attempt).max(3000).optional(),
    }),
  ),
});
export type Book = z.infer<typeof book>;
export type Room = Book["rooms"][number];
export function evidenceSummary(p: Project) {
  const names = new Map([
    ...p.sources.map((s) => [s.id, s.title] as const),
    ...p.logs.map((l) => [l.id, l.date + " " + l.goal] as const),
  ]);
  return p.claims
    .flatMap((c, i) => {
      const h = p.ideas?.find((v) => v.id === c.ideaId);
      if (!h && !c.support.length && !c.against.length && !c.response)
        return [];
      return [
        [
          i +
            1 +
            " · " +
            (c.statement || "未命名主張") +
            (c.stale ? "（需重查）" : ""),
          c.observation ? "對應結果　" + c.observation : "",
          h
            ? h.timing +
              " · " +
              h.text +
              " · " +
              (c.verdict || "待判斷") +
              (h.stale ? "（依據需重查）" : "")
            : "",
          ...[...c.support, ...c.against].map(
            (id) =>
              (c.support.includes(id) ? "支持" : "反證") +
              " · " +
              names.get(id) +
              "　" +
              (c.links?.[id] || "待補說明"),
          ),
          c.response ? "回應反證　" + c.response : "",
        ]
          .filter(Boolean)
          .join("\n"),
      ];
    })
    .join("\n\n");
}
export const oralLabel = "最近一次完整答辯";
export function sections(p: Project, includePriorities = true) {
  const f = p.f;
  return [
    { name: "研究問題", text: f.question || "" },
    {
      name: priorityLabel,
      text:
        includePriorities && p.f.hide_audit !== "yes"
          ? priorities(visibleIssues(p))
              .map((v) => v.topic)
              .join("\n")
          : "",
    },
    { name: helpLabel, text: reflection(p) },
    { name: summaryLabel, text: conceptSummary(p) },
    {
      name: "研究動機與範圍",
      text: [f.why, f.scope, f.indicator].filter(Boolean).join("\n"),
    },
    { name: "文獻綜合比較", text: f.compare || "" },
    {
      name: "方法與設計修正",
      text: [...plans[p.method], "選擇理由", "", "設計修正"]
        .map((q, i) =>
          q && f[planKey(p, i)]?.trim() ? q + "\n" + f[planKey(p, i)] : "",
        )
        .filter(Boolean)
        .join("\n\n"),
    },
    { name: "統計選法", text: f.stat_reason || "" },
    { name: "客觀結果", text: f.result || "" },
    {
      name: "主張與限制",
      text: p.claims
        .map((c) => [c.statement, c.reason, c.limit].filter(Boolean).join("\n"))
        .filter(Boolean)
        .join("\n\n"),
    },
    { name: "證據關聯摘要", text: evidenceSummary(p) },
    {
      name: oralLabel,
      text: p.decisions.find((d) => d.kind === "defense")?.text || "",
    },
    { name: "學習反思", text: f.reflect || "" },
    {
      name: "最近一次修訂紀錄",
      text: p.reviews?.find((r) => r.revision?.trim())?.revision || "",
    },
  ].filter((v) => v.text.trim());
}
export function buildPacket(
  p: Project,
  alias: string,
  help: string,
  names: string[],
): Packet {
  const selected = sections(p).filter((v) => names.includes(v.name));
  return {
    type: "SRC-review-1",
    project: p.f.reviewkey || p.id,
    key: uuid(),
    title: p.title,
    track: p.track,
    method: p.method,
    alias: alias.trim(),
    help: help.trim(),
    question: selected.find((v) => v.name === "研究問題")?.text || "",
    sections: selected.filter((v) => v.name !== "研究問題"),
    levels: learning(p).map((v) => v.level),
    date: new Date().toISOString(),
  };
}
export function rows(v: Packet) {
  return [
    { name: "專案名稱", text: v.title },
    { name: "研究方法", text: v.method },
    { name: "需要協助", text: v.help },
    { name: "研究問題", text: v.question },
    ...v.sections,
  ].filter((x) => x.text);
}
export function differences(now: Packet, before?: Packet) {
  const a = rows(now),
    b = before ? rows(before) : [];
  return [...new Set([...a, ...b].map((v) => v.name))].map((name) => {
    const current = a.find((v) => v.name === name)?.text,
      old = b.find((v) => v.name === name)?.text;
    return { name, current, old, changed: before && current !== old };
  });
}
export function insert(room: Room, v: Packet) {
  if (!room.roster.includes(v.alias))
    throw Error("此代號不在本班名單，請先確認班級與代號。");
  if (room.entries.some((e) => e.packet.key === v.key))
    throw Error("這一版已經匯入。");
  if (
    room.entries.some(
      ({ packet: p }) => p.project === v.project && p.alias !== v.alias,
    )
  )
    throw Error("這份專案已使用另一個代號，請核對來源。");
  return {
    ...room,
    entries: [{ packet: v }, ...room.entries].sort((a, b) =>
      b.packet.date.localeCompare(a.packet.date),
    ),
  };
}
export function latest(room: Room) {
  return [
    ...new Map(
      room.entries
        .slice()
        .reverse()
        .map((e) => [e.packet.project, e]),
    ).values(),
  ].reverse();
}
export const stamp = (s: string) =>
  new Date(s).toLocaleString("zh-TW", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export function sendFile(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export async function readFile(file: File, max = 900000) {
  if (file.size > max) throw Error("檔案過大");
  return JSON.parse(await file.text());
}
const enc = new TextEncoder();
function b64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192)
    s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
const unpack = (v: string) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0));
export const envelope = z.object({
  type: z.literal("SRC-class-1"),
  salt: z.string().length(24),
  iv: z.string().length(16),
  data: z.string().max(16000000),
});
export type Locked = z.infer<typeof envelope>;
export async function derive(
  password: string,
  salt = b64(crypto.getRandomValues(new Uint8Array(16))),
) {
  const raw = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: unpack(salt), iterations: 600000, hash: "SHA-256" },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { key, salt };
}
export type Access = Awaited<ReturnType<typeof derive>>;
export async function lock(data: Book, a: Access): Promise<Locked> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = enc.encode(JSON.stringify(book.parse(data)));
  if (plain.length > 11500000) throw Error("容量已滿，請先備份並精簡班級。");
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    a.key,
    plain,
  );
  return {
    type: "SRC-class-1",
    salt: a.salt,
    iv: b64(iv),
    data: b64(new Uint8Array(cipher)),
  };
}
export async function unlock(v: Locked, a: Access) {
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: unpack(v.iv) },
    a.key,
    unpack(v.data),
  );
  return book.parse(JSON.parse(new TextDecoder().decode(plain)));
}
async function db() {
  return openDB("src-teaching", 1, {
    upgrade(d) {
      d.createObjectStore("books");
    },
  });
}
export async function stored(): Promise<Locked | undefined> {
  const d = await db();
  try {
    return await d.get("books", "main");
  } finally {
    d.close();
  }
}
export async function persistBook(v: Locked | undefined, last?: string) {
  const d = await db();
  try {
    const tx = d.transaction("books", "readwrite");
    if ((await tx.store.get("main"))?.iv !== last) {
      await tx.done;
      throw Error("其他分頁已更改工作台，請重新開啟。");
    }
    if (v) await tx.store.put(v, "main");
    else await tx.store.delete("main");
    await tx.done;
  } finally {
    d.close();
  }
}
