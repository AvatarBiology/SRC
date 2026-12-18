import { type Method, type Project, nonempty as ok, planKey } from "./model";
export const plans: Record<Method, string[]> = {
  觀察研究: [
    "你要觀察哪些對象、地點與時段？",
    "指標的單位與紀錄頻率是什麼？",
    "哪些環境差異可能干擾比較？如何記錄？",
  ],
  實驗研究: [
    "你要比較什麼條件？對照基準為何？",
    "如何定義並測量應變變因？",
    "如何控制其他因素、記錄重複測量？",
  ],
  調查研究: [
    "母群體是誰？如何避免抽樣偏差？",
    "如何定義概念並避免誘導性問題？",
    "如何取得必要同意、保障匿名與退出權？請先與老師確認。",
  ],
  文獻分析: [
    "你要查哪些資料庫？使用哪些關鍵字？",
    "如何決定納入與排除的條件？",
    "用哪些共同面向比較不同觀點與證據？",
  ],
  工程設計: [
    "需求、使用情境和限制為何？",
    "用什麼指標比較原型與基準？",
    "如何保留每次迭代和測試結果？",
  ],
  數學推理: [
    "你使用的定義、已知條件和範圍是什麼？",
    "猜想是什麼？哪些邊界情形可能成為反例？",
    "每一步推論依據為何？如何檢查證明有無缺口？",
  ],
  資訊分析: [
    "資料從哪裡取得？授權、代表性與隱私如何確認？",
    "你選擇什麼基準與評估指標？",
    "如何避免資料洩漏，並讓他人重現比較？",
  ],
};
export const links = {
  fair: "https://twsf.ntsec.gov.tw/Article.aspx?a=38&lang=1",
  safe: "https://twsf.ntsec.gov.tw/Article.aspx?a=39&lang=1",
  judges: "https://twsf.ntsec.gov.tw/activity/race-1/65/pdf/commentary.pdf",
  paper:
    "https://klsh.lo-svc.tw/wp-content/uploads/2026/08/115學年度全國高級中等學校小論文寫作比賽實施計畫.pdf",
  student: "https://www.shs.edu.tw/",
  works: "https://twsf.ntsec.gov.tw/",
};
export const prompts = [
  [
    "研究問題要能指向可以蒐集的證據。先說出對象、範圍，以及想比較或理解的現象。",
    "如果只能觀察一件事，你最想弄清楚什麼？",
    "怎樣的發現會讓你改變原本的想法？",
  ],
  [
    "文獻回顧要比較資料的來源、方法和限制。研究缺口是現有證據仍無法回答的部分。",
    "哪兩個來源的看法不一樣？它們用的方法一樣嗎？",
    "最支持你的那篇文章，有哪些情境不能套用？",
  ],
  [
    "研究方法是從問題走向證據的計畫。清楚寫下比較基準，以及做出判斷的標準。",
    "如果同學照著你的計畫研究，哪一點還需要你說明？",
    "還有什麼因素可以解釋你預期看到的結果？",
  ],
  [
    "原始紀錄是在觀察當下留下的資料。把後來的解釋分開寫，保留失敗與更動的理由。",
    "哪次觀察最出乎意料？當時與平常有何不同？",
    "假如日後要重查一個數字，你能指出最初的紀錄嗎？",
  ],
  [
    "結果描述觀察到的事實，討論解釋意義。一起變動的兩件事，不一定有因果關係。",
    "哪筆資料和你的解釋最不一致？",
    "結論適用的範圍，是不是比你的資料涵蓋的範圍更大？",
  ],
  [
    "口頭報告可先談研究問題，再用一項有力的證據說明你的判斷，最後交代限制。",
    "假設只能帶一份紀錄去答辯，你會帶哪一份？",
    "若評審要求提出另一種解釋，你會怎麼回應？",
  ],
];
export const oral = [
  "請用三十秒說明你為什麼選擇這個問題。",
  "哪項方法最適合回答研究問題？你捨棄了什麼方案？",
  "請指出一筆支持你結論的原始證據，並解釋它的限制。",
  "如果有人不同意你的結論，哪一項反證最值得檢查？",
  "哪個決定是你親自做的？下一次會如何改進？",
];
export const safety =
  "若涉及人類參與者、動物或其他安全疑慮，請先停下來，與指導老師確認審查、許可及校方規定。勿輸入可辨識個人的資料。";
export const integrity =
  "115 學年度小論文可使用 AI 發想主題。文章、摘要、改寫、翻譯與圖表請自行完成，不可由 AI 生成。";
export const paperLabels = [
  "投稿檔沒有封面，且每頁有正確篇名及頁碼",
  "依序具備前言、文獻探討、研究方法、研究分析與結果、研究結論與建議、參考文獻",
  "已核對內文引註、引用字數、圖表來源及文末書目",
  "全文與附錄已匿名，未以 AI 生成投稿內容",
  "依簡章核對 A4、字型、字級、單行間距及四邊 2 公分",
];
export const fairLabels = [
  "已與老師確認安全規定與必要文件",
  "保有原始日誌、失敗過程及資料，已準備攜至會場",
  "已檢查方法、可重現性與研究限制",
  "已核對說明書、海報、匿名與當屆規格",
  "所有作者都能說明原理、證據與個人貢獻",
];
export function warnings(p: Project) {
  const w: string[] = [];
  if (p.track === "小論文") {
    const n = Number(p.f.pages);
    if (!Number.isInteger(n) || n < 4 || n > 10)
      w.push("請確認投稿全文含附錄共 4 至 10 頁。");
    const used = p.sources.filter(
      (s) => s.cited && ok(s.title) && ok(s.author) && ok(s.year),
    );
    if (new Set(used.map((s) => s.title.trim().toLowerCase())).size < 3)
      w.push("請核對至少 3 篇有效且已引註的不同文獻，補齊書目資料。");
    if (!used.some((s) => s.kind !== "網路相關資源" && s.kind !== "待分類"))
      w.push("確認文獻並非全屬簡章所列的網路相關資源。");
  } else if (!p.logs.some((l) => ok(l.raw)))
    w.push("尚未記下原始資料或原始紀錄位置。");
  if (
    !p.claims.some((c) => ok(c.statement)) ||
    p.claims.some((c) => !linked(p, c))
  )
    w.push("仍有結論缺少可追溯的支持資料，請回到分析詮釋。");
  return w;
}
export function linked(p: Project, c: Project["claims"][number]) {
  return c.support.some(
    (id) =>
      p.logs.some((l) => l.id === id && ok(l.raw)) ||
      p.sources.some((s) => s.id === id && ok(s.title) && ok(s.finding)),
  );
}
export function tasks(p: Project): [string, boolean][][] {
  const f = p.f;
  return [
    [
      ["寫出研究問題", ok(f.question)],
      ["說明動機與範圍", ok(f.why) && ok(f.scope)],
      ["訂出可驗證的判準", ok(f.indicator)],
      ["盤點時間與資源", ok(f.resource) && ok(f.deadline) && ok(f.fallback)],
      ["說明與既有研究的差異", ok(f.gap)],
    ],
    [
      ["建立文獻資料", p.sources.some((s) => ok(s.title) && ok(s.author))],
      ["記下發現與限制", p.sources.some((s) => ok(s.finding) && ok(s.limit))],
      [
        "比較文獻觀點",
        p.sources.filter((s) => ok(s.title)).length >= 2 && ok(f.compare),
      ],
    ],
    [
      ["填寫三項方法規劃", [0, 1, 2].every((i) => ok(f[planKey(p, i)]))],
      ["說明選擇的理由", ok(f[planKey(p, 3)])],
      ["與老師確認安全及倫理", f[planKey(p, 4)] === "yes"],
    ],
    [
      [
        "寫下研究目的與原始紀錄",
        p.logs.some((l) => ok(l.date) && ok(l.goal) && ok(l.raw)),
      ],
      ["記錄變動與下一步", p.logs.some((l) => ok(l.change) && ok(l.next))],
    ],
    [
      ["描述觀察結果", ok(f.result)],
      [
        "替每個主張連結證據",
        p.claims.length > 0 &&
          p.claims.every((c) => ok(c.statement) && linked(p, c)),
      ],
      [
        "解釋推論及限制",
        p.claims.length > 0 &&
          p.claims.every((c) => ok(c.reason) && ok(c.limit)),
      ],
    ],
    [
      ["處理資料提醒", !warnings(p).length],
      ["完成投稿自評", [0, 1, 2, 3, 4].every((i) => f["check" + i] === "yes")],
      [
        "完成一次口試練習",
        oral.some((_, i) => ok(f["oral" + i]) || f["archived" + i] === "yes"),
      ],
      ["記錄學習反思", ok(f.reflect)],
    ],
  ];
}
export const percent = (p: Project) => {
  const all = tasks(p).flat();
  return Math.round((100 * all.filter((v) => v[1]).length) / all.length);
};

export function coachQuestion(p: Project) {
  const f = p.f;
  switch (p.stage) {
    case 0:
      if (!ok(f.question))
        return "最近生活中，有哪件常見的小事讓你覺得奇怪？先說出你看到的現象就好。";
      if (!ok(f.scope))
        return "如果只給你兩週，你會保留哪些研究對象，暫時捨棄哪些範圍？";
      if (!ok(f.resource))
        return "你最需要哪一項設備或資料？如果拿不到，有哪些替代方法？";
      if (!ok(f.gap)) return "與你看過最接近的作品相比，你想查證的差異在哪裡？";
      break;
    case 1:
      if (!p.sources.length)
        return "從你的問題挑出兩個名詞。試著替其中一個找同義詞，搜尋結果有什麼變化？";
      if (p.sources.some((s) => !ok(s.finding)))
        return "先關上原文，用自己的話說出最重要的發現，再回去核對頁碼。哪個地方最容易記錯？";
      if (p.sources.length === 1)
        return "如果要找一篇可能反駁第一份文獻的資料，你會換哪些搜尋詞？";
      break;
    case 2: {
      const i = [0, 1, 2].find((i) => !ok(f[planKey(p, i)]));
      if (i !== undefined)
        return "你選擇了" + p.method + "。" + plans[p.method][i];
      break;
    }
    case 3:
      if (!p.logs.some((l) => ok(l.raw)))
        return "哪一筆原始紀錄能讓一個月後的你重建今天的經過？";
      if (p.logs.some((l) => ok(l.raw) && !ok(l.change)))
        return "今天有偏離計畫的地方嗎？如果沒有，也可以記下哪些條件維持不變。";
      break;
    case 4:
      if (!ok(f.result))
        return "先不解釋原因。只看手上的資料，有什麼可以直接觀察到的差異？";
      if (!p.claims.length || p.claims.some((c) => !linked(p, c)))
        return "請找到最支持你解釋的那一筆原始紀錄或文獻。即使沒有這筆證據，你的主張仍然成立嗎？";
      break;
    case 5:
      if (warnings(p).length)
        return "投稿檢查還有提醒，哪一項需要回到原始資料才能確認？";
  }
  return prompts[p.stage][1];
}
