import {
  nonempty as ok,
  planKey,
  today,
  type Project,
  type Method,
} from "./model";
import {
  logPrompt,
  logQuestions,
  topicQuestions,
  methodQuestions,
} from "./phase";
import { coachQuestion, linked, prompts, warnings } from "./guide";

export const excerpt = (v?: string, n = 40) => {
  const s = v?.trim().replace(/\s+/g, " ") || "";
  return s.length > n ? s.slice(0, n) + "…" : s;
};
export const lens: Record<Method, [string, string, string]> = {
  觀察研究: [
    "觀察指標與單位",
    "怎麼確認兩次觀察能公平比較？",
    "若兩組原本就不同，哪個環境條件也能解釋差異？",
  ],
  實驗研究: [
    "比較基準與結果指標",
    "如果不改變條件，你預期會看到什麼？",
    "重複讀取同一個樣本，和比較獨立樣本有什麼差別？",
  ],
  調查研究: [
    "概念與判讀標準",
    "不同人會怎麼理解同一個詞？",
    "沒有回應的人可能和回應者有哪些系統性差異？",
  ],
  文獻分析: [
    "文獻的共同比較面向",
    "兩篇研究用了相同的定義嗎？",
    "排除某一類文獻後，結論會偏向哪一方？",
  ],
  工程設計: [
    "基準方案與驗收指標",
    "同一個需求，要用什麼條件判定改善？",
    "若改善速度卻提高成本，原本的評量方式還公平嗎？",
  ],
  數學推理: [
    "命題的成立條件",
    "哪些詞需要先定義，別人才有辦法驗證？",
    "如果拿掉一個前提，哪一步最先失效？",
  ],
  資訊分析: [
    "資料單位與評估指標",
    "每一列代表什麼？哪些列可能來自同一對象？",
    "若改用不同來源或時段的資料，結果會如何改變？",
  ],
};
const causal = /造成|導致|使得|引起|影響|決定了|因果|因為|cause[sd]?|impact/i;
const broad =
  /全世界|全球所有|所有人|全人類|任何人|全台灣|全臺灣|全國學生|一定會|永遠/;
export const overclaim = (p: Project, q: string) =>
  ["觀察研究", "調查研究", "資訊分析"].includes(p.method) && causal.test(q);
export const sensitive = (p: Project) =>
  p.method === "調查研究" ||
  /問卷|訪談|受試|個資|錄音|動物|人體|人類參與|危險|高壓|病原|微生物|細菌/.test(
    [p.f.question, p.f.scope, p.f.resource].join(" "),
  );
export type Cue = { name: string; tip: string; target: string; ready: boolean };
export function diagnose(p: Project): Cue[] {
  const { f } = p,
    q = f.question?.trim() || "",
    metric = f.indicator?.trim(),
    cue = (name: string, target: string, tip: string, ready = false) => ({
      name,
      target,
      tip,
      ready,
    });
  const scope = () =>
    cue(
      "問題清晰度",
      "scope",
      "哪些對象、地點或時段屬於你的問題？也寫出一個不包含的例子。",
    );
  const clear = !q
    ? cue("問題清晰度", "question", coachQuestion({ ...p, stage: 0 }))
    : overclaim(p, q)
      ? cue(
          "問題清晰度",
          "question",
          "題目帶有因果語氣。" +
            p.method +
            "能排除其他解釋嗎？先區分共變與因果。",
        )
      : broad.test(q)
        ? cue(
            "問題清晰度",
            ok(f.scope) ? "question" : "scope",
            ok(f.scope)
              ? "題目的說法很廣。和你寫的範圍「" +
                  excerpt(f.scope, 24) +
                  "」相比，哪些對象其實沒有資料？"
              : "這個問題涵蓋的範圍很廣。你實際能取得哪些對象的資料？",
          )
        : !/[？?]|是否|如何|差異|關係|相關|比較|為何|程度|能否|驗證|證明|設計|何種|哪些|多少|改變|差別|規律|何者/.test(
              q,
            )
          ? cue(
              "問題清晰度",
              "question",
              "目前較像主題名稱。試著問出要比較的條件、要解釋的現象或可驗證的命題。",
            )
          : !ok(f.scope)
            ? scope()
            : !metric ||
                [q, f.scope?.trim()].includes(metric) ||
                /^(待定|不知道|無|同上|略)[。.]?$/.test(metric)
              ? cue("問題清晰度", "indicator", lens[p.method][1])
              : cue(
                  "問題清晰度",
                  "indicator",
                  "已列出範圍及「" +
                    excerpt(metric, 22) +
                    "」。別人只讀這些條件，會做出相同判讀嗎？",
                  true,
                );
  const feasible =
    sensitive(p) && f[planKey(p, 4)] !== "yes"
      ? cue(
          "可行性",
          "method",
          "可能涉及研究安全或參與者權益。先和指導老師確認審查與許可，再開始蒐集。",
        )
      : !ok(f.resource)
        ? cue(
            "可行性",
            "resource",
            "手上的時間、資料來源與設備，哪一項最可能限制研究？",
          )
        : !f.deadline || f.deadline < today()
          ? cue(
              "可行性",
              "deadline",
              f.deadline
                ? "原訂日期已過。縮小比較範圍或調整時程。"
                : "先訂一個可完成的日期，為整理紀錄和修正保留時間。",
            )
          : !ok(f.fallback)
            ? cue(
                "可行性",
                "fallback",
                "如果「" +
                  excerpt(f.resource, 20) +
                  "」有一項拿不到，你會保留哪一部分？",
              )
            : cue(
                "可行性",
                "fallback",
                "已有期限與備案。試著從交件日倒推，標出最晚要完成的里程碑。",
                true,
              );
  const src = p.sources.find((s) => ok(s.title) && ok(s.finding));
  const value = !ok(f.why)
    ? cue(
        "研究價值",
        "why",
        "這個問題來自什麼具體觀察？知道答案後，誰可以據此做決定？",
      )
    : !src
      ? cue(
          "研究價值",
          "literature",
          "找一份最接近的研究，記下它能回答什麼，再判斷你的新問題。",
        )
      : !ok(f.gap) ||
          [q, f.why?.trim(), src.finding.trim()].includes(f.gap.trim())
        ? cue(
            "研究價值",
            "gap",
            "相較於「" +
              excerpt(src.title, 20) +
              "」，你能檢查哪個尚未釐清的條件？",
          )
        : cue(
            "研究價值",
            "gap",
            "已寫下差異。回到「" +
              excerpt(src.title, 20) +
              "」核對原文是否真的留下這個問題。",
            true,
          );
  return [clear, feasible, value];
}
export function mentor(
  p: Project,
  mode: number,
  active?: string,
  angle = 0,
  axis?: number,
) {
  const s = p.stage,
    f = p.f,
    [_, hint, challenge] = lens[p.method];
  const item =
    p.sources.find((v) => !ok(v.finding) || !ok(v.limit)) || p.sources[0];
  const other = p.sources.find((v) => v.id !== item?.id);
  const log = p.logs.find((l) => l.id === active) || p.logs[0];
  const claim =
    (s === 4
      ? p.claims.find((c) => c.id === active) || p.claims[0]
      : undefined) ||
    p.claims.find((c) => !linked(p, c) || !ok(c.reason) || !ok(c.limit)) ||
    p.claims[0];
  const cues = diagnose(p);
  const issue = axis === undefined ? cues.find((c) => !c.ready) : cues[axis];
  const context = [
    f.question,
    item?.title,
    f.indicator || f.question,
    log && [log.date, log.goal].filter(Boolean).join(" · "),
    claim?.statement || f.result,
    claim?.statement || p.title,
  ][s];
  const focus = excerpt(context, 34);
  let question = coachQuestion(p);
  if (s === 0 && issue) {
    if (!ok(f.question)) question = issue.tip;
    else if (issue.name === "問題清晰度")
      question = overclaim(p, f.question) ? challenge : hint;
    else if (issue.name === "可行性")
      question =
        issue.target === "method"
          ? "在取得指導老師確認前，哪些工作需要先暫停？"
          : "如果只剩原先一半的時間，你最想保留哪一項比較？";
    else
      question =
        "如果只能向一位同學說明為什麼值得研究，你會提到哪個還沒解決的問題？";
  }
  if (s === 1 && item && ok(item.finding)) {
    if (!ok(item.limit))
      question =
        "你記下「" +
        excerpt(item.finding, 30) +
        "」。原文對哪些對象或條件沒有提供證據？";
    else if (other)
      question =
        "對照「" +
        excerpt(other.title, 22) +
        "」，兩篇的對象與判準可以直接比較嗎？先找出一個差異。";
  }
  if (s === 2 && sensitive(p) && f[planKey(p, 4)] !== "yes")
    question = "請先暫停資料蒐集。你需要和老師確認哪些許可、隱私或安全問題？";
  else if (s === 2 && [0, 1, 2].every((i) => ok(f[planKey(p, i)])))
    question = hint;
  if (s === 3 && log) question = logPrompt(log);
  if (s === 4 && claim) {
    const analysis = p.logs.find(
      (l) => l.table && claim.support.includes(l.id),
    );
    const against =
      p.sources.find((v) => claim.against.includes(v.id))?.title ||
      p.logs.find((v) => claim.against.includes(v.id))?.goal;
    if (overclaim(p, claim.statement))
      question = "主張使用了因果語氣。" + challenge;
    else if (!linked(p, claim))
      question =
        "哪一份紀錄或文獻能直接檢驗這句話？請在地圖中連上它，再指出對應的內容。";
    else if (against)
      question =
        "若有人用「" +
        excerpt(against, 24) +
        "」質疑你，你要如何界定主張適用的範圍？";
    else if (analysis?.table)
      question =
        analysis.table.mode === "散布"
          ? "回看散布圖。若遮住最遠的一個點，觀察到的趨勢還在嗎？"
          : "回到「" +
            excerpt(analysis.goal, 24) +
            "」。被排除的列是否集中在某一組？這會改變你的主張嗎？";
    else
      question = "拿掉最強的一筆支持後，還剩什麼理由？哪種結果會讓你改變判斷？";
  }
  if (s === 5 && warnings(p).length)
    question = p.claims.some((c) => !linked(p, c))
      ? "如果評審要查證這句話，你能指出哪筆原始紀錄？先補上證據連結。"
      : p.track === "小論文"
        ? "打開最後版本，從一處引註倒查文末書目和原文。三者指向同一份資料嗎？"
        : "哪一本原始紀錄能呈現研究過程中的修正？";
  const pause =
    [0, 2, 3].includes(s) && sensitive(p) && f[planKey(p, 4)] !== "yes";
  const extra =
    mode !== 0 || pause
      ? []
      : s === 0 && ok(f.question)
        ? topicQuestions[Math.max(0, cues.indexOf(issue || cues[0]))]
        : s === 2
          ? methodQuestions[p.method]
          : s === 3 && log
            ? logQuestions
            : [];
  if (pause && mode === 0)
    question = "開始蒐集前，還有哪些安全、隱私或許可問題要先與指導老師確認？";
  if (extra[angle - 1]) question = extra[angle - 1];
  const next =
    mode === 0
      ? question
      : mode === 1
        ? prompts[s][0]
        : s === 0 || s === 2 || s === 4
          ? challenge
          : prompts[s][2];
  return {
    focus,
    question: next,
    count: extra.length + 1,
    hint:
      pause && mode === 0
        ? "先列出需要老師判斷的部分，尚未確認前先暫停蒐集。"
        : angle && extra.length
          ? s === 2
            ? [
                "先說明資料或條件是怎麼選的，再提出一個可能遺漏的情況。",
                "把判準寫給另一個人看，他需要再問什麼才能做出相同判斷？",
                "從一個例外開始，寫出結論需要保留的限制。",
              ][angle - 1]
            : prompts[s][0]
          : mode === 0 && s === 0
            ? hint
            : mode === 2
              ? prompts[s][0]
              : prompts[s][mode === 0 ? 0 : 1],
  };
}
export function followUp(answer: string, stage: number) {
  if (/不知道|不確定|沒想法|不懂/.test(answer))
    return "先寫下你確定的一件事，再把最不確定的地方圈出來。可以回去哪裡查證？";
  if (causal.test(answer))
    return "你提到了因果。哪個因素可能同時改變兩邊，卻沒有被記錄？";
  if (broad.test(answer))
    return "這句話涵蓋的對象比你實際研究的範圍大嗎？試著說出一個例外。";
  if (/\d/.test(answer))
    return "這個數字的單位、分母或出處在哪裡？另一個人能從原始紀錄還原它嗎？";
  return [
    "如果只能保留一項判準，你會選哪一項？",
    "哪一頁能佐證這個解讀？",
    "哪個條件一改變，你就得重新評估方法？",
    "這段話裡哪些是直接觀察，哪些是推論？",
    "換一個立場，哪筆資料最可能推翻你的解釋？",
    "如果要求你當場展示依據，你會翻到哪裡？",
  ][stage];
}
