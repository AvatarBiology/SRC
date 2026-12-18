import type { Attempt } from "./review";
export const second: Record<string, string> = {
  measure: "兩個網站哪個比較容易使用？請提出能重做的量法和比較條件。",
  cause: "參加課後社團的同學出席率較高，能說社團提高出席率嗎？請給另一種解釋。",
  synthesis: "一篇研究報告答對率，一篇報告作答速度。你還需要核對什麼才能比較？",
  cherry:
    "有一篇文章與你設想相反。請用一項與結果方向無關的條件決定去留，並說明如何記錄。",
  confound:
    "比較兩種窗簾的遮光效果時，甲裝在東向窗，乙裝在西向窗。如何改善比較？",
  repeat: "每款有四台風扇，每台測音量三次。如何整理和報告這些量測？",
  sampling: "在校門前只訪問騎車的同學，能描述全校通學距離嗎？如何改進？",
  criteria: "要回顧通學時間和睡眠的關係，說明哪些研究應納入、哪些應排除。",
  baseline: "新型檯燈號稱省電，怎麼驗證照明需求也達標？",
  proof: "已知任意整數可寫成偶數或奇數，如何論證三個連續整數的乘積必為偶數？",
  leak: "一首曲子切成多段，評估模型能否辨識新曲子時要如何切分資料？",
  outlier: "一筆通勤時間遠高於常態，想排除前要查什麼、留下什麼？",
  missing: "借書系統停機兩天。計算每日平均時，能把那兩天記成無人借書嗎？",
  pairs: "十座模型改造前後測試，其中兩座缺前測，有幾組完整差值？怎樣交代排除？",
  pvalue: "兩種燈具平均耗電差的區間為 −2 到 4 瓦，是否足以宣稱完全相同？",
  omnibus:
    "四款風扇噪音的整體檢定達顯著，能立刻認定最安靜的樣本優於其餘三款嗎？",
  ranks: "兩組排名資料的 U 檢定有差異。如何判斷是否可以用中位數解釋？",
  scope: "只記錄一週平日車流，能預測週末嗎？請說明限制和下一步。",
  counter: "大部分場地加裝窗簾後溫度降低，兩間卻升高。怎麼在結論處理？",
};
export function pairedRounds(list: Attempt[]) {
  const first = list.filter((v) => v.round === "初次"),
    last = list.filter((v) => v.round === "再試");
  return first.flatMap((v) => {
    const w = last.find((x) => x.alias === v.alias && x.topic === v.topic);
    return w ? [[v, w] as const] : [];
  });
}
export function metrics(rows: Attempt[]) {
  const n = rows.length;
  if (!n) return null;
  const sorted = rows.map((v) => v.seconds).sort((a, b) => a - b);
  return {
    median: (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2,
    repeats:
      Math.round((rows.reduce((s, x) => s + x.repeats, 0) * 10) / n) / 10,
    independent: rows.filter((x) => x.result === "能獨立說明").length,
    n,
  };
}
