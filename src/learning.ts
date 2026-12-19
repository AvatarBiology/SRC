import {
  nonempty as ok,
  planKey,
  type Project,
  type Method,
  type Comparison,
} from "./model";
import { linked, oral } from "./guide";
import { excerpt, overclaim, sensitive } from "./mentor";
import type { Analysis, View } from "./data";

type Probe = [string, RegExp, string];
const probes: Record<Method, Probe[]> = {
  觀察研究: [
    [
      "取樣範圍",
      /時|週|日|午|早|晚|天|月|季|年|期間|頻率/,
      "同一地點換個時段，觀察結果可能不同嗎？寫出觀察時段和選點依據。",
    ],
    [
      "測量一致性",
      /單位|公[分尺斤]|次|度|秒|分鐘|百分|比例|%|℃|°|cm|mm|kg|標準|量表/,
      "同學能根據這一欄判讀同一件事嗎？核對單位、判準與紀錄頻率。",
    ],
    [
      "混淆因素",
      /記錄|紀錄|分層|固定|相同|控制|配對|分開|一致/,
      "兩組除了你關心的條件，還有哪裡不同？說明如何保留這些差異的紀錄。",
    ],
  ],
  實驗研究: [
    [
      "比較基準",
      /基準|原始|未改|對照|不變|基線/,
      "若結果改變，能跟哪個明確的基準比較？",
    ],
    [
      "結果判準",
      /測量|量測|單位|指標|讀值|判準|定義|計算/,
      "同樣一份觀察紀錄，兩人會如何得到相同的結果值？",
    ],
    [
      "獨立重複",
      /獨立|不同樣本|不同個體|重複測量|實驗單位/,
      "對同一對象讀值多次，與多個獨立對象有何差別？先釐清哪個才是研究單位。",
    ],
  ],
  調查研究: [
    [
      "代表性",
      /抽樣|分層|隨機|未回|偏差|母群/,
      "只收到方便接觸的對象回覆時，哪一群人的意見容易消失？",
    ],
    [
      "提問中立性",
      /誘導|中立|中性|定義|選項|多義/,
      "哪些用語暗示了理想答案？如何讓持反對看法的人也能表達？",
    ],
    [
      "參與者權益",
      /退出|撤回|拒答/,
      "請與老師確認同意、匿名和退出方式。確認前不要開始調查。",
    ],
  ],
  文獻分析: [
    [
      "檢索可追溯性",
      /關鍵字|關鍵詞|檢索式|搜尋詞|搜尋式/,
      "別人可否依你的資料庫、檢索式和搜尋日期找到相近的資料？",
    ],
    [
      "篩選偏差",
      /排除|剔除|不納入|不含/,
      "寫出一個預先決定的排除條件。若結果剛好反駁自己，也會適用嗎？",
    ],
    [
      "共同判準",
      /相同|一致|定義|判準|編碼|指標|比較|面向/,
      "兩篇研究用同一個詞時，測量的概念真的相同嗎？",
    ],
  ],
  工程設計: [
    [
      "需求邊界",
      /限制|需求|情境|成本|重量|時間|預算/,
      "先定義使用情境，哪些限制不能為了新功能而犧牲？",
    ],
    [
      "公平測試",
      /原型|原版|基準|現有|舊版|對照/,
      "拿哪個現有方案當基準？兩個版本的判準能否相同？",
    ],
    [
      "迭代證據",
      /版本|迭代|失敗|紀錄|記錄/,
      "如何從版本紀錄追查某次修正帶來的優點與代價？",
    ],
  ],
  數學推理: [
    [
      "定義域",
      /範圍|條件|整數|實數|正數|集合|定義|假設/,
      "命題適用哪些對象？檢查每個變數的範圍。",
    ],
    [
      "反例檢查",
      /邊界|反例|極端|特例|零|等號/,
      "在哪一個邊界情況，命題最可能失敗？",
    ],
    [
      "論證完整性",
      /推論|證明|定理|引理|充分|必要|邏輯|依據/,
      "舉例是否涵蓋所有情形？找出最需要說明依據的一步。",
    ],
  ],
  資訊分析: [
    [
      "資料來源",
      /授權|開放資料|同意|許可|隱私/,
      "先查明使用許可、更新日期和資料代表的對象。",
    ],
    [
      "評估基準",
      /基準|基線|簡單模型|baseline|對照/i,
      "跟最簡單的方案比較，這個指標能公平衡量改善嗎？",
    ],
    [
      "資料洩漏",
      /洩漏|外洩|獨立|分割|切分|拆分|留出|重疊/,
      "是否有同一對象同時出現在不同資料集？這會如何影響評估？",
    ],
  ],
};
export function designAudit(p: Project) {
  const rows = probes[p.method].map(([name, pattern, prompt], i) => {
    const key = planKey(p, i),
      v = p.f[key]?.trim() || "";
    const repeat = [0, 1, 2, 3].some(
      (j) => i !== j && v === p.f[planKey(p, j)]?.trim(),
    );
    const state = !v
      ? "待規劃"
      : repeat
        ? "內容重複"
        : /^(無|沒(有)?|不知道|待定|略|同上|不適用)[。.]?$/.test(v) ||
            !pattern.test(v)
          ? "待釐清"
          : "有線索";
    return { name, key, state, prompt, v };
  });
  const flags: string[] = [];
  if (sensitive(p) && p.f[planKey(p, 4)] !== "yes")
    flags.push("先暫停蒐集，與老師確認安全、倫理及所需許可。");
  if (overclaim(p, p.f.question || ""))
    flags.push("題目有因果語氣。現有設計能排除其他解釋嗎？");
  if (p.method === "文獻分析" && p.sources.length < 2)
    flags.push("目前不到兩份來源，尚無法對照不同研究。");
  if (p.method === "調查研究" && /同學|朋友|自願|社群/.test(rows[0].v))
    flags.push("檢查便利取樣的限制，勿直接把結果推廣至所有學生。");
  if (p.method === "數學推理" && /舉例|代入|試算/.test(rows[2].v))
    flags.push("逐一代入可找反例，若未窮盡定義域，仍需一般性的論證。");
  return { rows, flags };
}
export const compared = (v: Comparison) =>
  !v.stale && ok(v.lens) && ok(v.reason) && v.verdict !== "待判斷";
export const goals = [
  "描述一個變項",
  "比較兩組",
  "比較三組以上",
  "研究兩個變項的關聯",
] as const;
export const scales = ["連續數值", "有序等級", "無序類別"] as const;
export const units = [
  "還不確定",
  "各筆來自獨立對象",
  "同一對象前後或成對",
  "同一對象多次或有群聚",
] as const;
export const shapes = [
  "尚未檢視",
  "大致對稱且無明顯極端值",
  "偏斜或有極端值",
] as const;
export const statKeys = ["aim", "scale", "unit", "shape"] as const;
export const statOptions = [goals, scales, units, shapes] as const;
export function strategy(p: Project) {
  const [goal, scale, unit, shape] = statKeys.map((k, i) =>
    statOptions[i].findIndex((value) => value === p.f["stat_" + k]),
  );
  const view: View =
    goal === 3 ? "散布" : goal === 1 || goal === 2 ? "分組" : "分布";
  const out = (name: string, why: string, plot: View | null = null) => ({
    name,
    why,
    plot,
  });
  if (goal < 0 || scale < 0)
    return out(
      "先界定想回答的問題",
      "兩個變項若型態不同，先判斷是否適合用一個類別來分組比較數值。",
    );
  if (goal === 0)
    return scale === 2
      ? out("次數與比例", "先列出各類別筆數，註明百分比的分母和缺失值。")
      : scale === 1
        ? out("次數分布與中位數", "等級間未必等距，保留原來的順序與各級次數。")
        : out(
            "分布與描述統計",
            shape === 2
              ? "比較中位數與四分位距，先查極端值的來歷。"
              : "並列平均、中位數與樣本標準差，觀察分布形狀。",
            view,
          );
  if (unit < 1)
    return out(
      "先確認分析單位",
      "同一人的多次讀值不能當成多名獨立對象。先寫出每一列代表什麼。",
    );
  if (unit === 3 || (unit === 2 && goal !== 1))
    return out(
      "保留重複與群聚結構",
      "先依對象或群組呈現軌跡。請和老師討論重複量測或多層次分析，勿套用一般獨立樣本檢定。",
    );
  if (scale === 2)
    return unit === 2
      ? out(
          "配對列聯表",
          "二分類配對可討論 McNemar 檢定，先檢視兩次分類改變的配對數。",
        )
      : out(
          "列聯表與類別比例",
          "若兩個變項均為類別，檢查期望次數再討論卡方檢定。稀疏的 2 × 2 表可討論 Fisher 精確檢定。",
        );
  if (goal === 3)
    return scale === 1
      ? out(
          "Spearman 等級相關",
          "兩欄必須能排序，先看是否呈單調關係及有無大量同名次。請在散布頁核對同列配對及名次。",
          "散布",
        )
      : out(
          "先看散布圖",
          "兩欄均為數值且大致線性時才解讀 Pearson r。看是否有離群、彎曲或分群，相關不代表因果。",
          view,
        );
  if (scale === 1)
    return out(
      unit === 2
        ? "配對等級變化"
        : goal === 1
          ? "Mann–Whitney U"
          : "Kruskal–Wallis",
      unit === 2
        ? "以同一列放前測及後測，先看上升、持平與下降的配對數。若只判斷方向，可討論符號檢定。"
        : "比較獨立組的秩次。分布形狀不同時，不能直接解釋為中位數差異。",
      unit === 2 ? "散布" : "分組",
    );
  if (shape < 1)
    return out(
      unit === 2 ? "先看配對差值" : "先看各組分布",
      unit === 2
        ? "每列放同一對象的前測與後測，在散布圖下方檢查差值與缺對。"
        : "分組查看每一組的樣本數、形狀與極端值。",
      unit === 2 ? "散布" : view,
    );
  if (shape === 2)
    return out(
      "先查偏斜與極端值",
      "請先核對資料。若問題可以改以分布或變化方向回答，下方可討論無母數檢定。不能為了顯著而改選方法或刪除資料。",
      unit === 2 ? "散布" : view,
    );
  if (unit === 2)
    return out(
      "配對 t 檢定",
      "每列放同一對象的前測與後測。檢查各對是否獨立、差值是否近似常態，再討論平均差。",
      "散布",
    );
  return out(
    goal === 1 ? "Welch 兩獨立樣本 t 檢定" : "Welch 單因子變異數分析",
    "目標是比較平均數。先核對獨立性、各組樣本量與近似常態條件。" +
      (goal === 2
        ? "整體差異不會告訴你哪兩組不同，後續比較需考慮多重比較。"
        : ""),
    view,
  );
}
export function dataWarnings(p: Project, mode: View, a: Analysis) {
  const msgs: string[] = [],
    plan = strategy(p);
  if (plan.plot && plan.plot !== mode)
    msgs.push("目前圖形與規劃不同，可切到「" + plan.plot + "」再核對。");
  if (p.f.stat_scale === scales[2])
    msgs.push("類別代碼不能當作數值解讀，請先整理類別次數。");
  if (mode === "分組") {
    if (
      (p.f.stat_aim === goals[1] && a.groups.length !== 2) ||
      (p.f.stat_aim === goals[2] && a.groups.length < 3)
    )
      msgs.push("有效組數與原定計畫不同。請檢查分組欄和缺值。");
    if (a.groups.some((g) => g.n === 1))
      msgs.push("有組別僅一筆資料，無法估計該組的樣本標準差。");
  }
  if (p.f.stat_unit === units[2] && mode === "散布")
    msgs.push("請核對每列確實來自同一對象，並確認 X 是前測、Y 是後測。");
  else if (p.f.stat_unit === units[2] || p.f.stat_unit === units[3])
    msgs.push("工作台依列描述，未處理配對或群聚，不可當成獨立樣本推論。");
  return msgs;
}
export const defenseNames = ["動機", "設計", "證據", "反證", "反思"];
function lastDecision(p: Project) {
  return p.decisions.find(
    (d) =>
      d.kind === "decision" ||
      (!d.kind &&
        !d.text.includes("\n我的思考　") &&
        !d.text.startsWith("口試練習 · ")),
  );
}
export function question(p: Project, i: number) {
  const c = p.claims.find((v) => v.id === p.f.defenseclaim) || p.claims[0];
  const names = (ids: string[]) =>
    p.sources.find((s) => ids.includes(s.id))?.title ||
    p.logs.find((l) => ids.includes(l.id))?.goal;
  const target = c && names(i === 3 ? c.against : c.support);
  const decision = lastDecision(p);
  const prompt = [
    ok(p.f.question)
      ? "你問「" +
        excerpt(p.f.question).replace(/[？?。]$/, "") +
        "」，哪一個具體觀察讓這件事值得查證？"
      : "",
    "你選擇" +
      p.method +
      "。" +
      (designAudit(p).rows.find((r) => r.state !== "有線索")?.prompt ||
        "與另一種方法相比，這個設計會漏掉哪些資訊？"),
    c?.statement
      ? "你主張「" +
        excerpt(c.statement) +
        "」。" +
        (target
          ? "請從「" + excerpt(target, 28) + "」指出直接依據，再說明推論。"
          : "哪筆紀錄能支持它？請指出可以核對的位置。")
      : "",
    c?.statement
      ? target
        ? "「" +
          excerpt(target, 28) +
          "」和你提出的「" +
          excerpt(c.statement, 28) +
          "」這項主張有何衝突？你會縮小哪個結論的範圍？"
        : "要推翻「" + excerpt(c.statement) + "」，最需要哪種反例？"
      : "",
    decision
      ? "回看「" +
        excerpt(decision.text) +
        "」。哪個決定是你做的？現在會改變嗎？"
      : "",
  ][i];
  return prompt || oral[i];
}
export function contextualProbe(p: Project, i: number) {
  const c = p.claims.find((v) => v.id === p.f.defenseclaim) || p.claims[0];
  if (!c || (i !== 2 && i !== 3)) return "";
  const h = p.ideas?.find((v) => v.id === c.ideaId);
  if (c.stale || h?.stale)
    return "研究依據已變更。哪一筆資料需要重新核對？在確認以前，你會暫時撤回哪一句推論？";
  if (i === 3) {
    if (c.against.length) {
      return c.response?.trim()
        ? "你寫過「" +
            excerpt(c.response) +
            "」。這項回應能排除其他解釋嗎？請說出一個仍無法排除的可能。"
        : "如果保留這筆反證，你會如何改寫原本的主張？請明確指出仍然適用的條件。";
    }
    if (h?.challenge.trim())
      return (
        "你曾提出「" +
        excerpt(h.challenge) +
        "」。觀察到這種情況時，會怎樣改變你對假說的判斷？"
      );
    return "找不到反例時，如何區分它真的很少見，還是你的取樣方式看不到它？";
  }
  if (!c.support.length)
    return "目前主張尚未連到支持資料。哪些部分只能先當作推測？你會回哪裡補查？";
  if (h?.timing === "事後探索")
    return "這個想法是在看過結果後才提出的。你會如何用另一批資料獨立檢驗？";
  if (c.limit.trim())
    return (
      "考慮你提到的「" + excerpt(c.limit) + "」，這筆證據無法支持哪種推論？"
    );
  return "";
}
export function probeAnswer(
  answer: string,
  i: number,
  p?: Project,
  context = p ? contextualProbe(p, i) : "",
) {
  if (/一定|證明|必然|全部|完全|造成/.test(answer))
    return "你的語氣很肯定。哪個限制或反例會讓你改變這個判斷？";
  if (context) return context;
  if (/\d/.test(answer))
    return "這個數字如何取得？指出原始紀錄與單位，若是比例也請交代分母。";
  if (p && i === 1)
    return (
      "若重做一次" +
      p.method +
      "，你會怎麼回應這項疑問？" +
      (designAudit(p).rows.find((r) => r.state !== "有線索")?.prompt ||
        "哪個設計選擇最影響結果？")
    );
  if (p && i === 2 && p.track === "小論文")
    return "哪段原文能支持你的說法？請指出頁碼，並說明你的解讀與作者的結論有何不同。";
  if (p && i === 2 && p.logs.length)
    return "請指出最能支持這個回答的一筆原始紀錄。若拿掉這筆資料，你的結論會改變嗎？";
  return [
    "如果答案與預想相反，研究還有什麼價值？",
    "哪個條件最容易干擾你的比較？",
    "請把直接觀察與推論分成兩句話。",
    "這個反例會改變全部結論，還是只有特定情境？",
    "如何讓下一位研究者知道你修正了什麼？",
  ][i];
}
export function learning(p: Project) {
  const f = p.f;
  const complete = p.claims.filter((c) => ok(c.statement) && linked(p, c));
  const sources = p.sources.filter((s) => ok(s.title) && ok(s.finding));
  const oralDone = oral.map(
    (_, i) =>
      f["archived" + i] === "yes" || (ok(f["oral" + i]) && ok(f["reply" + i])),
  );
  const rows: [string, [string, boolean][]][] = [
    [
      "提出問題",
      [
        ["寫出問題", ok(f.question)],
        ["界定範圍和判準", ok(f.scope) && ok(f.indicator)],
        ["說明研究差異", ok(f.gap)],
      ],
    ],
    [
      "比較文獻",
      [
        ["保留閱讀筆記", sources.length > 0],
        [
          "對照兩份具名筆記",
          !!p.comparisons?.some(
            (c) =>
              compared(c) &&
              [c.left, c.right].every((id) => sources.some((v) => v.id === id)),
          ),
        ],
        ["綜合比較不同條件", ok(f.compare)],
      ],
    ],
    [
      "設計方法",
      [
        ["完成三項規劃", [0, 1, 2].every((i) => ok(f[planKey(p, i)]))],
        ["說明方法選擇", ok(f[planKey(p, 3)])],
        ["寫下設計修正", ok(f[planKey(p, 5)])],
      ],
    ],
    [
      "追溯紀錄",
      [
        ["記下目的與原始資料", p.logs.some((l) => ok(l.raw) && ok(l.goal))],
        ["說明變動與下一步", p.logs.some((l) => ok(l.change) && ok(l.next))],
        ["留下一項研究決策", !!lastDecision(p)],
      ],
    ],
    [
      "證據推論",
      [
        ["描述客觀結果", ok(f.result)],
        ["連結可查的支持", !!complete.length],
        [
          "所有主張交代依據與限制",
          complete.length > 0 &&
            complete.length === p.claims.length &&
            complete.every((c) => ok(c.reason) && ok(c.limit)),
        ],
      ],
    ],
    [
      "表達反思",
      [
        [
          "完成初答",
          oral.some((_, i) => ok(f["oral" + i]) || f["archived" + i] === "yes"),
        ],
        ["回應一次評審追問", oralDone.some(Boolean)],
        ["回顧個人貢獻", ok(f.reflect)],
      ],
    ],
  ];
  return rows.map(([name, checks]) => ({
    name,
    checks,
    level: checks.filter((v) => v[1]).length,
    next: checks.find((v) => !v[1])?.[0],
  }));
}
