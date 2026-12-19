import type { Project } from "./model";
import { audit, type Issue } from "./trace";
import { excerpt } from "./mentor";

export const priorityLabel = "優先核對方向";
export const coaching = {
  安全與倫理: "請先暫停蒐集，與老師核對需要的許可及安全條件。",
  問題與判準: "選一個觀察指標，說明看到什麼結果會讓你改變判斷。",
  方法與問題: "對照研究問題，指出方法能回答的部分和仍無法排除的解釋。",
  原始紀錄與分析: "請回到原始紀錄，指出紀錄位置並核對當時的設計與統計設定。",
  文獻與主張: "從主張回查一段原文，核對出處、研究情境及適用範圍。",
  證據與推論: "挑一筆支持資料，分開說明直接觀察和由此推論的內容。",
  反證與限制: "保留不符合預期的觀察，說明哪部分結論仍然成立。",
  假說與結果: "對照原本預期與實際結果，解釋是否需要改變判斷。",
  文獻整合: "用相同判準比較兩份來源，寫出仍待回答的問題。",
};
type Topic = keyof typeof coaching;
export const topics = Object.keys(coaching) as Topic[];
export function visibleIssues(p: Project) {
  return audit(p).filter(
    (v) =>
      !(
        p.f.hide_ideas === "yes" &&
        (v.section === "假說" || v.target === "claim-idea")
      ) && !(p.f.hide_synthesis === "yes" && v.target === "synthesis"),
  );
}
function classify(v: Issue): Topic {
  if (v.target === "safety-review") return "安全與倫理";
  if (v.stage === 0) return "問題與判準";
  if (v.stage === 3) return "原始紀錄與分析";
  if (v.stage === 1)
    return v.section.startsWith("主張 ") ? "文獻與主張" : "文獻整合";
  if (v.section === "假說" || v.target === "claim-idea") return "假說與結果";
  if (v.stage === 2) return "方法與問題";
  if (["claim-response", "claim-limit"].includes(v.target)) return "反證與限制";
  return "證據與推論";
}
export function priorities(issues: Issue[]) {
  const first = new Map<Topic, Issue>();
  for (const v of issues) {
    const topic = classify(v);
    if (!first.has(topic)) first.set(topic, v);
  }
  return topics
    .flatMap((topic) => {
      const issue = first.get(topic);
      return issue ? [{ topic, issue }] : [];
    })
    .slice(0, 3);
}
export function sharedTopics(sections: { name: string; text: string }[]) {
  const lines =
    sections.find((s) => s.name === priorityLabel)?.text.split("\n") || [];
  return topics.filter((k) => lines.includes(k)).slice(0, 3);
}
export function finalProbe(i: number, reply: string) {
  const cue = "你剛才提到「" + excerpt(reply, 38) + "」。";
  if (/不確定|不知道|無法判斷|資料不足|還缺/.test(reply))
    return cue + "先指出缺少的關鍵資料。取得它以前，你最多能說到哪裡？";
  if (/一定|必然|完全|全部|證明/.test(reply))
    return cue + "試著提出一個例外，再把原句改成證據能支持的說法。";
  if (/反例|例外|限制|僅限|只適用/.test(reply))
    return cue + "請舉出一個適用和一個不適用的情境，兩者差在哪個條件？";
  if (/%|％|比例|平均|樣本/.test(reply))
    return (
      cue + "這個比較以什麼為單位？如果同一對象被重複計入，解讀會怎樣改變？"
    );
  return (
    cue +
    [
      "如果只能再查一份資料，你會查什麼來判斷這個問題是否值得追下去？",
      "請說出另一種能產生相同結果的解釋。要比較什麼才能區分兩者？",
      "若拿掉最有力的一筆資料，請指出仍能成立的結論和必須撤回的部分。",
      "哪項新觀察會讓你接受相反的解釋？請用一句話修正結論。",
      "如果同伴要重現你的決定，應回到哪一筆紀錄核對？",
    ][i]
  );
}
