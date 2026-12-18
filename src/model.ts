import { z } from "zod";
export const methods = [
  "觀察研究",
  "實驗研究",
  "調查研究",
  "文獻分析",
  "工程設計",
  "數學推理",
  "資訊分析",
] as const;
export const tracks = ["科學展覽", "小論文"] as const;
export const stages = [
  "主題探索",
  "文獻探究",
  "方法設計",
  "研究紀錄",
  "分析詮釋",
  "成果發表",
];
export const desc = [
  "把好奇變成問題",
  "比較觀點與來源",
  "規劃研究步驟",
  "留下第一手資料",
  "用證據說明發現",
  "檢核與口試練習",
];
export type Method = (typeof methods)[number];
const short = z.string().max(300),
  note = z.string().max(40000),
  id = z.string().uuid();
const source = z.object({
  id,
  title: note,
  author: note,
  year: short,
  doi: note,
  references: z.array(z.string().max(250)).max(6).optional(),
  kind: z.enum([
    "待分類",
    "期刊",
    "書籍",
    "學位論文",
    "網路相關資源",
    "其他出版品",
  ]),
  finding: note,
  limit: note,
  relation: note,
  cited: z.boolean(),
  locator: short.optional(),
  credibility: note.optional(),
  checked: z.boolean().optional(),
  approach: note,
});
const draft = z
  .object({
    id,
    date: short,
    method: z.enum(methods),
    kind: z.enum(["問題", "設計"]),
    reason: short,
    topic: z.tuple([note, note, note, note, note, note, note, note]),
    plan: z.tuple([note, note, note, note, note]).optional(),
  })
  .refine((v) => (v.kind === "設計") === !!v.plan);
export type Draft = z.infer<typeof draft>;
const log = z.object({
  draftId: id.optional(),
  id,
  date: short,
  goal: note,
  raw: note,
  change: note,
  next: note,
  table: z
    .object({
      raw: z.string().max(250000),
      plan: z.tuple([short, short, short, short]).optional(),
      review: note.optional(),
      mode: z.enum(["分組", "分布", "散布"]),
      x: z.number().int().min(0).max(47),
      y: z.number().int().min(0).max(47),
    })
    .optional(),
});
export const testsOfIdea = [
  "尚待判斷",
  "符合預期",
  "不符預期",
  "證據不足",
] as const;
const idea = z.object({
  id,
  text: note,
  challenge: note,
  method: z.enum(methods),
  basis: z.array(id).max(1000),
  timing: z.enum(["事前預測", "事後探索"]),
  stale: z.boolean().optional(),
});
export type Idea = z.infer<typeof idea>;
const claim = z.object({
  observation: note.optional(),
  ideaId: id.optional(),
  verdict: z.enum(testsOfIdea).optional(),
  response: note.optional(),
  links: z.record(id, short).optional(),
  stale: z.boolean().optional(),
  id,
  statement: note,
  reason: note,
  limit: note,
  support: z.array(id),
  against: z.array(id),
});
const fields = z.record(z.string().regex(/^[a-z][a-z0-9_-]{0,70}$/), note);
export const verdicts = [
  "待判斷",
  "相互支持",
  "觀點相反",
  "條件不同",
  "證據不足",
] as const;
const comparison = z.object({
  gap: note.optional(),
  stale: z.boolean().optional(),
  left: id,
  right: id,
  lens: short,
  verdict: z.enum(verdicts),
  reason: note,
});
export type Comparison = z.infer<typeof comparison>;
const milestone = z.object({
  date: short,
  method: z.enum(methods),
  note: short,
  levels: z.array(z.number().int().min(0).max(3)).length(6),
});
const feedback = z.object({
  type: z.literal("SRC-feedback-1"),
  project: id,
  key: id,
  date: z.string().datetime(),
  status: z.enum(["請修訂", "安排討論", "本輪完成"]),
  comment: z.string().trim().min(1).max(4000),
  action: z.string().trim().min(1).max(4000),
  due: z.string().max(10),
  revision: note.optional(),
});
export { feedback };
const project = z
  .object({
    version: z.literal(2),
    reviews: z.array(feedback).optional(),
    id,
    title: z.string().trim().min(1).max(100),
    track: z.enum(tracks),
    method: z.enum(methods),
    updated: z.number().int().nonnegative().max(8640000000000000),
    stage: z.number().int().min(0).max(5),
    f: fields,
    ideas: z.array(idea).max(50).optional(),
    searches: z
      .array(
        z.object({
          id,
          date: short,
          place: short,
          query: short,
          decision: note,
        }),
      )
      .max(200)
      .optional(),
    comparisons: z.array(comparison).max(500).optional(),
    drafts: z.array(draft).max(100).optional(),
    milestones: z.array(milestone).max(100).optional(),
    sources: z.array(source).max(1000),
    logs: z.array(log).max(3000),
    claims: z.array(claim).max(1000),
    decisions: z
      .array(
        z.object({
          date: short,
          text: note,
          kind: z.enum(["decision", "defense", "mentor"]).optional(),
        }),
      )
      .max(2000),
  })
  .superRefine((p, ctx) => {
    const ids = [...p.sources, ...p.logs, ...p.claims].map((v) => v.id);
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: "custom", message: "項目編號重複" });
    const drafts = new Map(p.drafts?.map((d) => [d.id, d]));
    if (
      drafts.size !== (p.drafts?.length ?? 0) ||
      p.logs.some((l) => l.draftId && drafts.get(l.draftId)?.kind !== "設計")
    )
      ctx.addIssue({ code: "custom", message: "研究設計版本關聯有誤" });
    const sources = new Set(p.sources.map((v) => v.id));
    if (
      p.comparisons?.some(
        (c) =>
          c.left === c.right || !sources.has(c.left) || !sources.has(c.right),
      )
    )
      ctx.addIssue({ code: "custom", message: "文獻對照有誤" });
    const ideas = new Set(p.ideas?.map((h) => h.id));
    if (
      ideas.size !== (p.ideas?.length ?? 0) ||
      p.ideas?.some((h) => h.basis.some((k) => !sources.has(k))) ||
      p.claims.some(
        (c) =>
          (c.ideaId && !ideas.has(c.ideaId)) ||
          Object.keys(c.links || {}).some(
            (k) => ![...c.support, ...c.against].includes(k),
          ),
      ) ||
      new Set(p.searches?.map((v) => v.id)).size !== (p.searches?.length ?? 0)
    )
      ctx.addIssue({ code: "custom", message: "研究假說或證據註記關聯有誤" });
    const evidence = new Set([...p.sources, ...p.logs].map((v) => v.id));
    if (
      p.claims.some(
        (c) =>
          [...c.support, ...c.against].some((i) => !evidence.has(i)) ||
          c.support.some((i) => c.against.includes(i)),
      )
    )
      ctx.addIssue({ code: "custom", message: "證據關聯有誤" });
  });
export type Project = z.infer<typeof project>;
export type Source = z.infer<typeof source>;
export const uuid = () => crypto.randomUUID();
export const today = () => new Date().toLocaleDateString("sv-SE");
export function create(
  title: string,
  track: Project["track"],
  method: Method,
): Project {
  return {
    version: 2,
    id: uuid(),
    title,
    track,
    method,
    updated: Date.now(),
    stage: 0,
    f: {},
    sources: [],
    logs: [],
    claims: [],
    decisions: [],
  };
}
export function newSource(): Source {
  return {
    id: uuid(),
    title: "",
    author: "",
    year: "",
    doi: "",
    kind: "待分類",
    finding: "",
    limit: "",
    relation: "",
    cited: false,
    approach: "",
  };
}
export const newLog = () => ({
  id: uuid(),
  date: today(),
  goal: "",
  raw: "",
  change: "",
  next: "",
});
export const newClaim = (): Project["claims"][number] => ({
  id: uuid(),
  statement: "",
  reason: "",
  limit: "",
  support: [],
  against: [],
});
export const nonempty = (s?: string) => !!s?.trim();
export const planKey = (p: Project, i: number) =>
  "method" + methods.indexOf(p.method) + "_" + i;
export function restore(raw: string): Project {
  if (raw.length > 10000000) throw Error("檔案過大");
  const data = project.parse(JSON.parse(raw));
  return {
    ...data,
    id: uuid(),
    updated: Date.now(),
    title: data.title.slice(0, 94) + "（匯入）",
  };
}
export function fork(p: Project): Project {
  const now = new Date();
  const stamp = today() + " " + now.toTimeString().slice(0, 5);
  return {
    ...structuredClone(p),
    id: uuid(),
    updated: now.getTime(),
    title: p.title.slice(0, 76) + "（副本 " + stamp + "）",
  };
}
export function dropEvidence(p: Project, id: string) {
  const f = { ...p.f };
  for (const key of Object.keys(f))
    if (key.startsWith("thought3_") && key.includes("_" + id)) delete f[key];
  return {
    ...p,
    f,
    ideas: p.ideas?.map((h) =>
      h.basis.includes(id)
        ? { ...h, basis: h.basis.filter((k) => k !== id), stale: true }
        : h,
    ),
    comparisons: p.comparisons?.filter((c) => c.left !== id && c.right !== id),
    logs: p.logs.filter((x) => x.id !== id),
    sources: p.sources.filter((x) => x.id !== id),
    claims: p.claims.map((c) =>
      !c.support.includes(id) &&
      !c.against.includes(id) &&
      !p.ideas?.some((h) => h.id === c.ideaId && h.basis.includes(id))
        ? c
        : {
            ...c,
            links:
              c.links &&
              Object.fromEntries(
                Object.entries(c.links).filter(([k]) => k !== id),
              ),
            stale:
              c.stale ||
              c.support.includes(id) ||
              c.against.includes(id) ||
              !!p.ideas?.find((h) => h.id === c.ideaId && h.basis.includes(id)),
            support: c.support.filter((i) => i !== id),
            against: c.against.filter((i) => i !== id),
          },
    ),
  };
}
export function demo(paper: boolean) {
  const p = create(
    paper ? "紙本與螢幕閱讀的理解差異" : "校園鋪面與地表溫度的關係",
    paper ? "小論文" : "科學展覽",
    paper ? "文獻分析" : "觀察研究",
  );
  p.f = paper
    ? {
        question: "紙本與螢幕閱讀的理解差異，是否因閱讀任務而改變？",
        why: "同一篇文章在不同媒介上讀起來很不一樣。",
        scope: "比較有區分閱讀任務的實證研究。",
      }
    : {
        question: "在校園同一時段，不同鋪面的地表溫度有什麼差異？",
        why: "中午走過操場時，靠近草地的位置感覺比較涼。",
        scope: "比較相近日照條件下的草地與水泥地。",
        resource: "校園平面圖、溫度計、兩週的午休時間。",
      };
  p.f.sample = "yes";
  return p;
}
export function summarize(raw: string) {
  const items = raw
    .trim()
    .split(/[，,、\s]+/)
    .filter(Boolean);
  const values = items.map(Number);
  if (
    !values.length ||
    values.some(
      (v, i) =>
        !Number.isFinite(v) ||
        Math.abs(v) > 1e100 ||
        !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(items[i]),
    )
  )
    return null;
  const mean = values.reduce((a, v) => a + v, 0) / values.length;
  const sd =
    values.length > 1
      ? Math.sqrt(
          values.reduce((a, v) => a + (v - mean) ** 2, 0) / (values.length - 1),
        )
      : null;
  const sorted = values.slice().sort((a, b) => a - b);
  return {
    values,
    mean,
    sd,
    median:
      (sorted[Math.floor(values.length / 2)] +
        sorted[Math.floor((values.length - 1) / 2)]) /
      2,
    min: sorted[0],
    max: sorted.at(-1)!,
  };
}
