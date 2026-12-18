import { plans } from "./guide";
import {
  type Draft,
  type Project,
  type Method,
  planKey,
  today,
  uuid,
  nonempty,
} from "./model";

type Log = Project["logs"][number];
export const topicLabels = [
  "研究問題",
  "研究範圍",
  "判斷依據",
  "研究動機",
  "與既有研究的差異",
  "時間與資源",
  "備案",
  "預計完成日期",
];
export function draftBody(
  p: Project,
  kind: Draft["kind"],
): Pick<Draft, "kind" | "method" | "topic" | "plan"> {
  const f = p.f,
    field = (i: number) => f[planKey(p, i)] || "";
  return {
    kind,
    method: p.method,
    topic: [
      f.question || "",
      f.scope || "",
      f.indicator || "",
      f.why || "",
      f.gap || "",
      f.resource || "",
      f.fallback || "",
      f.deadline || "",
    ],
    plan:
      kind === "設計"
        ? [field(0), field(1), field(2), field(3), field(5)]
        : undefined,
  };
}
export function entries(d: ReturnType<typeof draftBody>) {
  const labels = [...plans[d.method], "選擇理由", "設計修正"];
  return [
    ["研究方法", d.method],
    ...d.topic.map((v, i) => [topicLabels[i], v]),
    ...(d.plan || []).map((v, i) => [labels[i], v]),
  ];
}
export function differences(d: Draft, p: Project) {
  const current = entries(draftBody(p, d.kind));
  return entries(d).flatMap(([name, before], i) => {
    const [label, after] = current[i];
    return label === name && before === after
      ? []
      : [{ name, before, label, after }];
  });
}
export const recent = (p: Project, kind: Draft["kind"]) =>
  p.drafts?.find((v) => v.kind === kind);
export function reasonToWait(p: Project, kind: Draft["kind"]) {
  const last = recent(p, kind);
  if (!nonempty(p.f.question)) return "先寫下自己的研究問題。";
  if (
    kind === "設計" &&
    [0, 1, 2, 3].some((i) => !nonempty(p.f[planKey(p, i)]))
  )
    return "先完成三項規劃與選擇理由。";
  if (last && !differences(last, p).length) return "與最近保留的版本相同。";
  if ((p.drafts?.length || 0) >= 100) return "已達 100 版上限，請先備份專案。";
  return "";
}
export function capture(
  p: Project,
  kind: Draft["kind"],
  reason: string,
): Draft {
  if (reasonToWait(p, kind)) throw Error("暫時無法保留版本");
  return {
    ...draftBody(p, kind),
    date: today(),
    id: uuid(),
    reason: reason.trim().slice(0, 300),
  };
}
export function availablePlan(p: Project) {
  const d = recent(p, "設計");
  return d && p.f[planKey(p, 4)] === "yes" && !differences(d, p).length
    ? d
    : undefined;
}
export const journalFields = ["date", "goal", "raw", "change", "next"] as const;
export function gapInLog(l: Log) {
  return journalFields.find((k) => !nonempty(l[k]));
}
export const logSteps = {
  date: "補上紀錄日期",
  goal: "寫下本次工作目的",
  raw: "補上原始觀察與出處",
  change: "交代實際與計畫的差異",
  next: "寫下這次貢獻和下次調整",
};
export function logMatches(l: Log, search: string) {
  if (!search.trim()) return true;
  const title = [...journalFields.map((k) => l[k]), l.table?.mode, l.table?.raw]
    .join(" ")
    .toLowerCase();
  return title.includes(search.trim().toLowerCase());
}

export const methodQuestions: Record<Method, [string, string, string]> = {
  觀察研究: [
    "若只看最方便到達的位置，你可能漏看哪種情況？",
    "兩人對同一現象給出不同紀錄，怎麼判斷是觀察標準不同，還是現象改變？",
    "如果你比較的兩組出現在不同時段，哪一項解釋會變得難以排除？",
  ],
  實驗研究: [
    "若只有改變條件後的結果，你會失去哪一個比較基準？",
    "你的測量能區分真正的差異和讀值波動嗎？從哪份資料看得出來？",
    "同一物件量三次和三個物件各量一次，各能回答什麼問題？",
  ],
  調查研究: [
    "沒機會收到問卷的人和回覆者可能有何不同？",
    "同學對「常常」的理解不同，答案還能直接比較嗎？",
    "哪幾個看似無害的欄位，組合起來可能辨識出個人？先和老師討論如何減少蒐集。",
  ],
  文獻分析: [
    "只查一個用詞，會讓哪些不同觀點消失？",
    "如果結論相反，你還會用一樣的納入標準嗎？",
    "兩篇文章都說「成效」，各自在量什麼？",
  ],
  工程設計: [
    "誰會在什麼限制下使用你的作品？那個限制如何改變需求？",
    "若新設計更快卻更耗材，你原來的指標足以判斷改善嗎？",
    "若兩版同時改了兩項條件，如何界定你能主張的改進？",
  ],
  數學推理: [
    "去掉一個假設後，原來的命題仍然成立嗎？",
    "最靠近定義域邊界的例子，能揭露哪個被忽略的條件？",
    "哪一步用了尚未證明的結論？如何檢查有沒有循環論證？",
  ],
  資訊分析: [
    "同一對象留下多列資料，這會如何改變你對樣本量的解讀？",
    "若只猜最常見的類別，和你的方法相比會如何？",
    "如果評估資料中也出現練習過的對象，你能宣稱適用於新對象嗎？",
  ],
};
export const topicQuestions = [
  [
    "題目中哪一個詞最容易被兩位同學理解成不同意思？",
    "舉一個很像研究對象、卻應排除的例子。理由是什麼？",
    "什麼樣的結果會讓你改變原先的看法？",
  ],
  [
    "若只能使用現有資料，哪一部分問題仍能回答？",
    "哪一項工作需要先得到許可？等候期間可以先整理什麼？",
    "保留整理和修訂時間後，你在哪一天要決定是否縮小範圍？",
  ],
  [
    "你和最接近的研究，問的是同一個問題嗎？",
    "哪一段原文能支持你所說的研究缺口？",
    "如果結果與既有研究一致，你還學到了什麼？",
  ],
];
export function logPrompt(l: Log) {
  const missing = gapInLog(l);
  return missing
    ? {
        date: "回到原始檔案或筆記，哪一天留下了這筆紀錄？",
        goal: "這次要查證研究問題中的哪一部分？",
        raw: "另一個人要查證你的描述，該看哪一頁、哪一列或哪個檔案？",
        change: "回看當時的設計，哪些條件如期維持，哪些有變動？",
        next: "哪一部分是你完成的？下一次打算追查哪個疑點？",
      }[missing]
    : "如果只能把一筆原始紀錄交給同學，他會如何核對你今天的判斷？";
}
export const logQuestions = [
  "把這次的推測先遮住，還能直接看見哪些事實？",
  "這次和計畫不同的地方，會影響哪一項比較？",
  "下次若出現相反的結果，你會先回查哪一筆紀錄？",
];
export const alignment: Record<Method, [number, string]> = {
  觀察研究: [1, "同一個現象換個時段，單位和判讀標準還能一致嗎？"],
  實驗研究: [1, "你選的測量能顯示問題中要比較的差異嗎？"],
  調查研究: [1, "回答者對用語的理解，是否對應你想了解的概念？"],
  文獻分析: [2, "各篇研究對這個比較面向的定義相同嗎？"],
  工程設計: [1, "用這項指標做決定，會不會漏掉原先的使用需求？"],
  數學推理: [0, "每個需要驗證的情況，都涵蓋在目前的定義域內嗎？"],
  資訊分析: [1, "評估指標的計算單位，和問題中的研究對象一致嗎？"],
};
