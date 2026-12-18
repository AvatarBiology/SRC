import type { Project } from "./model";
import { linked } from "./guide";
import { excerpt } from "./mentor";
import { planKey, nonempty as ok } from "./model";
export type Sheet = { body: string; top: string; bottom: string; a4: boolean };
export type Finding = {
  label: string;
  detail: string;
  status: "核對" | "讀取" | "人工";
};
const check = (label: string, detail: string, ok?: boolean): Finding => ({
  label,
  detail,
  status: ok === undefined ? "人工" : ok ? "讀取" : "核對",
});
const norm = (s: string) =>
  s.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
const cn = [
  "壹、前言",
  "貳、文獻探討",
  "參、研究方法",
  "肆、研究分析與結果",
  "伍、研究結論與建議",
  "陸、參考文獻",
];
const en = [
  "I. Introduction",
  "II. Literature Review",
  "III. Research Methods",
  "IV. Analysis and Results",
  "V. Conclusion and Suggestions",
  "VI. References",
];
const pagesOf = (s: Sheet[], fn: (p: Sheet, i: number) => boolean) =>
  s.flatMap((p, i) => (fn(p, i) ? [i + 1] : []));
const list = (pages: number[]) =>
  "第 " +
  pages.slice(0, 12).join("、") +
  (pages.length > 12 ? " 等" : "") +
  " 頁";
export function inspect(p: Project, sheets: Sheet[], title: string) {
  const paper = p.track === "小論文",
    n = sheets.length;
  const findings = [
    check(
      "檔案頁數",
      n +
        " 頁" +
        (paper
          ? "（含附錄，規定 4 至 10 頁）"
          : "，依當屆及地方簡章核對頁數。"),
      paper ? n >= 4 && n <= 10 : undefined,
    ),
  ];
  const missing = pagesOf(sheets, (v) => norm(v.body).length < 18);
  const wrong = pagesOf(sheets, (v) => !v.a4);
  if (paper)
    findings.push(
      check(
        "紙張尺寸",
        wrong.length
          ? list(wrong) + " 尺寸與直式 A4 不符。"
          : "各頁接近直式 A4。請另核對邊界及排版。",
        !wrong.length,
      ),
    );
  if (missing.length)
    findings.push(
      check(
        "文字不足",
        list(missing) + " 可能是掃描圖或文字過少。無法辨識時請以原稿逐項核對。",
      ),
    );
  if (missing.length === n) return findings;
  const pages = sheets.map((v) => norm(v.body));
  const text = pages.join("\n");
  const identity = pagesOf(sheets, (v) =>
    /學號[:：]|姓名[:：]|作者姓名|班級[:：]|指導老師[:：]|[\w.+-]+@[\w.-]+\.\w+/.test(
      norm(v.body),
    ),
  );
  findings.push(
    check(
      "匿名檢視",
      identity.length
        ? list(identity) + " 有疑似身分欄位或電子郵件，請查看原頁。"
        : "請人工排查姓名、照片、附錄與其他足以辨識作者的線索。",
      identity.length ? false : undefined,
    ),
  );
  if (paper) {
    const t = norm(title);
    const badTitle = pagesOf(sheets, (v) => !norm(v.top).includes(t));
    findings.push(
      check(
        "頁首篇名",
        !t
          ? "輸入實際報名篇名即可核對。"
          : badTitle.length
            ? list(badTitle) + " 頁首附近找不到完整篇名。"
            : "各頁上方均找到報名篇名文字。請核對標點、置中及字級。",
        t ? !badTitle.length : undefined,
      ),
    );
    const badPage = pagesOf(
      sheets,
      (v, i) =>
        !new RegExp("(^|\\D)" + (i + 1) + "(\\D|$)").test(
          v.bottom.normalize("NFKC"),
        ),
    );
    findings.push(
      check(
        "頁尾頁碼",
        badPage.length
          ? list(badPage) + " 下方找不到相對應數字。"
          : "各頁下方均找到相應數字。請核對位置及字級。",
        !badPage.length,
      ),
    );
    const hits = (headings: string[]) =>
      headings.map((h) => text.indexOf(norm(h)));
    const headings =
      hits(en).filter((i) => i >= 0).length >
      hits(cn).filter((i) => i >= 0).length
        ? en
        : cn;
    const positions = hits(headings);
    const absent = headings.filter((_, i) => positions[i] === -1);
    const ordered = positions.every(
      (v, i) => v >= 0 && (!i || positions[i - 1] < v),
    );
    findings.push(
      check(
        "六大架構",
        absent.length
          ? "未辨識到 " + absent.join("、") + "。請核對標號和文字。"
          : ordered
            ? "六個標題首次出現的次序相符。"
            : "標題順序可能不符，請對照簡章。",
        ordered,
      ),
    );
    if (!pages[0].includes(norm(headings[0])))
      findings.push(
        check("首頁", "第一頁未辨識到前言，請確認沒有封面或標題誤植。", false),
      );
    const split = positions[5];
    const refs = p.sources.filter((s) => s.cited);
    if (split < 0 || !refs.length)
      findings.push(
        check(
          "內文與書目",
          "請先在文獻探究標記引註，並確認檔案中有參考文獻標題，才能交叉比對。",
        ),
      );
    else {
      const body = text.slice(0, split),
        bibliography = text.slice(split);
      const mismatches: string[] = [];
      // Limit work on very large imported projects. Never infer coverage for unexamined items.
      const subset = refs.slice(0, 100);
      if (subset.length < refs.length)
        findings.push(
          check(
            "比對範圍",
            "此處只比對前 100 筆標記。其餘 " +
              (refs.length - subset.length) +
              " 筆請核對原稿。",
          ),
        );
      for (const ref of subset) {
        const name = norm(ref.author)
          .split(/[,、，;&；]/)[0]
          .slice(0, 60);
        const year = norm(ref.year),
          work = norm(ref.title);
        const reasons = [];
        if (!name || !year || !work) reasons.push("工作室資料未填齊");
        else {
          if (work.length < 3 || !bibliography.includes(work))
            reasons.push("文末篇名待查");
          let i = body.indexOf(name),
            matched = false;
          while (i !== -1) {
            const end = i + name.length;
            if (body.slice(end, end + 28).includes(year)) {
              matched = true;
              break;
            }
            i = body.indexOf(name, end);
          }
          if (!matched) reasons.push("內文作者與年份待查");
        }
        if (reasons.length)
          mismatches.push(
            "「" +
              excerpt(ref.title || "未命名", 24) +
              "」" +
              reasons.join("、"),
          );
      }
      findings.push(
        check(
          "內文與書目",
          "已比對 " +
            subset.length +
            " 筆，" +
            (mismatches.length
              ? mismatches.length +
                " 筆待核。" +
                mismatches.slice(0, 6).join("。")
              : "均找到篇名與作者年份線索。仍須核對原文及引註格式。"),
          !mismatches.length,
        ),
      );
    }
  } else {
    const groups = [
      ["研究目的", "研究問題", "動機"],
      ["研究過程", "方法", "研究設計"],
      ["結果", "發現"],
      ["討論", "分析"],
      ["結論", "結語"],
      ["參考資料", "參考文獻"],
    ];
    const absent = groups
      .filter((g) => !g.some((h) => text.includes(h)))
      .map((g) => g[0]);
    findings.push(
      check(
        "說明書內容線索",
        absent.length
          ? "未找到這些常見關鍵詞：" +
              absent.join("、") +
              "。請人工對照參賽類別。"
          : "找到目的、方法、結果、討論、結論與來源相關文字。請核對內容是否完整。",
        !absent.length,
      ),
    );
  }
  return findings;
}
export function readiness(p: Project): [string, number][] {
  const result: [string, number][] = [];
  if (!ok(p.f.question) || !ok(p.f.scope))
    result.push(["補上研究問題與範圍", 0]);
  if (!p.sources.some((s) => ok(s.title) && ok(s.finding)))
    result.push(["整理有出處的文獻筆記", 1]);
  if (![0, 1, 2, 3].every((i) => ok(p.f[planKey(p, i)])))
    result.push(["交代方法與選擇理由", 2]);
  if (p.f[planKey(p, 4)] !== "yes") result.push(["與老師核對安全和倫理", 2]);
  if (!p.logs.some((l) => ok(l.date) && ok(l.raw) && ok(l.goal)))
    result.push(["保留可追溯的日誌", 3]);
  if (
    !ok(p.f.result) ||
    !p.claims.length ||
    p.claims.some(
      (c) => !ok(c.statement) || !linked(p, c) || !ok(c.reason) || !ok(c.limit),
    )
  )
    result.push(["檢視主張的證據、推論與限制", 4]);
  return result;
}
