import { nonempty as ok, planKey, type Project, type Source } from "./model";
import { overclaim, excerpt, sensitive } from "./mentor";
import { validDoi } from "./crossref";
import { differences } from "./phase";
import { statKeys, designAudit } from "./learning";
import { linked } from "./guide";
export const planOf = (p: Project) =>
  statKeys.map((k) => (p.f["stat_" + k] || "").slice(0, 300)) as [
    string,
    string,
    string,
    string,
  ];
export const differentPlan = (
  p: Project,
  t: NonNullable<Project["logs"][number]["table"]>,
) => !!t.plan && t.plan.some((v, i) => v !== planOf(p)[i]);
export function normalizedDoi(v: string) {
  const key = v
    .trim()
    .replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, "")
    .toLowerCase();
  return validDoi(key) ? key : "";
}
export function duplicates(sources: Source[]) {
  const seen = new Map<string, string>(),
    out = new Set<string>();
  for (const s of sources) {
    const doi = normalizedDoi(s.doi),
      title = s.title.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
    for (const k of [doi && "d" + doi, title && "t" + title].filter(Boolean)) {
      const earlier = seen.get(k);
      if (earlier) {
        out.add(earlier);
        out.add(s.id);
      }
      seen.set(k, s.id);
    }
  }
  return out;
}
export function sourceStatus(s: Source) {
  if (
    !ok(s.title) ||
    !ok(s.author) ||
    !ok(s.year) ||
    !ok(s.doi) ||
    s.kind === "待分類"
  )
    return "待補書目";
  if (!ok(s.finding) || !ok(s.limit)) return "待讀原文";
  if (!s.checked || !ok(s.locator) || !ok(s.credibility)) return "待核對";
  return s.cited ? "已引註" : "已核對";
}
export function sourceEdit(s: Source, patch: Partial<Source>): Source {
  const next = { ...s, ...patch };
  if (
    Object.keys(patch).some(
      (k) => !["checked", "cited", "relation"].includes(k),
    )
  ) {
    next.checked = false;
    if (
      ["title", "author", "year", "doi", "kind", "finding", "locator"].some(
        (k) => k in patch,
      )
    )
      next.cited = false;
  }
  return next;
}
export function reconcile(old: Project, p: Project, newPlan: boolean) {
  const shared =
    newPlan ||
    [
      "gap",
      "compare",
      "result",
      "stat_reason",
      ...statKeys.map((k) => "stat_" + k),
    ].some((k) => p.f[k] !== old.f[k]);
  if (
    !shared &&
    old.logs === p.logs &&
    old.sources === p.sources &&
    old.ideas === p.ideas &&
    old.claims === p.claims
  )
    return;
  const changed = new Set<string>();
  function watch<T extends { id: string }>(before: T[], after: T[]) {
    if (before === after) return;
    const now = new Map(after.map((v) => [v.id, v]));
    for (const v of before) if (now.get(v.id) !== v) changed.add(v.id);
  }
  watch(old.sources, p.sources);
  watch(old.logs, p.logs);
  if (p.sources !== old.sources && p.comparisons)
    p.comparisons = p.comparisons.map((v) =>
      (changed.has(v.left) || changed.has(v.right)) &&
      (v.reason || v.gap || v.verdict !== "待判斷")
        ? { ...v, stale: true }
        : v,
    );
  if (p.ideas && (newPlan || changed.size || p.f.gap !== old.f.gap))
    p.ideas = p.ideas.map((h) =>
      newPlan || p.f.gap !== old.f.gap || h.basis.some((k) => changed.has(k))
        ? { ...h, stale: true }
        : h,
    );
  watch(old.ideas || [], p.ideas || []);
  const prior = new Map(old.claims.map((v) => [v.id, v]));
  p.claims = p.claims.map((c) => {
    const last = prior.get(c.id);
    const linkedChanged =
      last &&
      (last.statement !== c.statement ||
        last.ideaId !== c.ideaId ||
        last.observation !== c.observation ||
        last.support !== c.support ||
        last.against !== c.against);
    return (shared ||
      linkedChanged ||
      (c.ideaId && changed.has(c.ideaId)) ||
      [...c.support, ...c.against].some((k) => changed.has(k))) &&
      (c.reason ||
        c.limit ||
        c.response ||
        (c.verdict && c.verdict !== "尚待判斷"))
      ? { ...c, stale: true }
      : c;
  });
}
export type Issue = {
  section: string;
  message: string;
  stage: number;
  target: string;
  claim?: string;
  log?: string;
};
export function audit(p: Project) {
  const out: Issue[] = [];
  function add(
    section: string,
    message: string,
    stage: number,
    target: string,
    claim?: string,
    log?: string,
  ) {
    out.push({ section, message, stage, target, claim, log });
  }
  const { f } = p,
    ideas = p.ideas || [];
  if (sensitive(p) && f[planKey(p, 4)] !== "yes")
    add(
      "安全與倫理",
      "先暫停蒐集，請與老師確認許可及安全。",
      2,
      "safety-review",
    );
  if (!ok(f.question)) add("問題", "先寫出想回答的問題。", 0, "topic-question");
  else if (overclaim(p, f.question))
    add(
      "問題",
      "題目含因果語句，請核對目前方法可否排除其他解釋。",
      0,
      "topic-question",
    );
  if (!ok(f.scope)) add("範圍", "哪些對象或條件適用？", 0, "topic-scope");
  if (!ok(f.indicator))
    add("判準", "如何判斷觀察到的差異？", 0, "topic-indicator");
  const dupe = duplicates(p.sources);
  if (!p.sources.length) add("文獻", "找一份可供對照的來源。", 1, "keywords");
  for (const s of p.sources) {
    const name = excerpt(s.title, 20) || "未命名文獻",
      status = sourceStatus(s);
    if (dupe.has(s.id))
      add(
        "文獻",
        name + " 的 DOI 或篇名重複，請確認是否為同一份資料。",
        1,
        "source-" + s.id,
      );
    if (!s.checked || status.startsWith("待"))
      add(
        "文獻",
        name + " · " + status + "。確認原文位置和限制。",
        1,
        "source-" + s.id,
      );
  }
  if (p.comparisons?.some((v) => v.stale))
    add("對照", "來源已修改，請重查標記的對照。", 1, "matrix");
  if (p.sources.length >= 2 && (!ok(f.gap) || !ok(f.compare)))
    add("整合", "說明多篇研究的異同，界定未解決的部分。", 1, "synthesis");
  for (const h of ideas) {
    const name = excerpt(h.text, 18) || "尚未命名的假說";
    if (h.stale || h.method !== p.method)
      add("假說", name + " 的依據或方法有變，請重新核對。", 2, "idea-" + h.id);
    if (!ok(h.text) || !ok(h.challenge))
      add("假說", name + " 還需要預期與可能推翻它的觀察。", 2, "idea-" + h.id);
    if (!p.claims.some((c) => c.ideaId === h.id))
      add("假說", name + " 尚未連到主張，或須註明未能檢驗。", 4, "map");
  }
  for (const i of [0, 1, 2, 3])
    if (!ok(f[planKey(p, i)])) {
      add("方法", "補上方法規劃與選擇理由，對照研究問題。", 2, planKey(p, i));
      break;
    }
  if (p.logs.length || p.claims.length) {
    const duplicate = designAudit(p).rows.find((r) => r.state === "內容重複");
    if (duplicate)
      add(
        "方法",
        "已有日誌或主張，但兩個設計欄位內容相同。" + duplicate.prompt,
        2,
        duplicate.key,
      );
  }
  if (!ok(f.result)) add("結果", "先用自己的話記下觀察結果。", 4, "result");
  if (!p.claims.length) add("主張", "新增一項可檢驗的主張。", 4, "map");
  const src = new Map(p.sources.map((s) => [s.id, s])),
    logs = new Map(p.logs.map((l) => [l.id, l]));
  for (const [i, c] of p.claims.entries()) {
    const label =
      "主張 " + (i + 1) + " · " + (excerpt(c.statement, 12) || "未命名");
    const flag = (msg: string, id = "map") => add(label, msg, 4, id, c.id);
    if (!ok(c.statement)) flag("寫下你要檢驗的主張。", "claim-text");
    if (c.stale) flag("內容或依據已變動，請重讀理由與限制。", "claim-review");
    if (p.claims.length > 1 && !ok(c.observation))
      flag("有多個主張。哪一項結果對應這句話？", "claim-observation");
    if (overclaim(p, c.statement))
      flag("有因果語氣，請檢查能否排除其他解釋。", "claim-text");
    if (
      /證明沒有差異|證明無差異|顯著所以|不顯著所以|一定有效/.test(c.statement)
    )
      flag("統計顯著性不足以證明效果大小或完全沒有差異。", "claim-text");
    if (!linked(p, c)) flag("缺少可查的支持資料。");
    if (c.ideaId && (!c.verdict || c.verdict === "尚待判斷"))
      flag("比較原本預期和實際結果。", "claim-idea");
    if (!ok(c.reason) || !ok(c.limit))
      flag(
        "說明證據如何連到主張，還有哪些限制。",
        !ok(c.reason) ? "claim-reason" : "claim-limit",
      );
    if (c.against.length && !ok(c.response))
      flag("有反證。請說明是否需要縮小結論。", "claim-response");
    const ids = [...c.support, ...c.against];
    if (ids.some((k) => !ok(c.links?.[k])))
      flag("逐項註明證據位置及與主張的關係。", "link-notes");
    for (const id of ids) {
      const s = src.get(id),
        l = logs.get(id);
      if (s && (!ok(s.title) || !ok(s.finding)))
        add(label, "連結文獻缺少篇名或發現。", 1, "source-" + id);
      else if (s && (!s.checked || !ok(s.locator)))
        add(
          label,
          "已引用這份資料作為證據，請回到原文核對位置和適用範圍。",
          1,
          "source-" + id,
        );
      if (!l) continue;
      const d = p.drafts?.find((v) => v.id === l.draftId);
      if (!ok(l.raw))
        add(label, "連結日誌沒有原始紀錄。", 3, "log-raw", undefined, id);
      if (d && differences(d, p).length)
        add(
          label,
          "日誌採用先前版本。哪些條件仍可比較？",
          3,
          "log-design",
          undefined,
          id,
        );
      if (l.table && differentPlan(p, l.table))
        add(
          label,
          "此表保存時的統計設定與現在不同。請核對原分析。",
          3,
          "log-raw",
          undefined,
          id,
        );
    }
  }
  return out;
}
