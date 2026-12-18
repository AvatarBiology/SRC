import { expect, test } from "vitest";
import { demo, restore, planKey, newLog, methods, dropEvidence } from "./model";
import {
  availablePlan,
  alignment,
  capture,
  differences,
  gapInLog,
  logMatches,
  logQuestions,
  methodQuestions,
  reasonToWait,
  topicQuestions,
} from "./phase";
import { mentor, diagnose } from "./mentor";
import { buildPacket, sections } from "./review";
function example() {
  const p = demo(false);
  for (const [i, text] of ["校園操場", "攝氏度", "日照", "探討相關"].entries())
    p.f[planKey(p, i)] = text;
  return p;
}
test("讀取早期備份，改題僅列出變動處，辨識範圍過廣及重複判準", () => {
  const p = restore(JSON.stringify(demo(false)));
  const d = capture(p, "問題", "留存");
  p.drafts = [d];
  expect(reasonToWait(p, "問題")).toContain("相同");
  expect(reasonToWait(p, "設計")).toContain("三項");
  p.f.question = "全國學生的閱讀習慣有何差異？";
  expect(differences(d, p).map((v) => v.name)).toEqual(["研究問題"]);
  expect(diagnose(p)[0].ready).toBe(false);
  p.f.question = d.topic[0];
  p.f.indicator = p.f.scope;
  expect(diagnose(p)[0].target).toBe("indicator");
});
test("設計連結需符合目前內容和安全確認，修改或切換方法不改寫舊版本", () => {
  const p = example(),
    d = capture(p, "設計", "保留理由");
  p.drafts = [d];
  expect(availablePlan(p)).toBeUndefined();
  p.f[planKey(p, 4)] = "yes";
  expect(availablePlan(p)).toEqual(d);
  p.logs = [{ ...newLog(), draftId: d.id }];
  p.f[planKey(p, 1)] = "另一單位";
  expect(availablePlan(p)).toBeUndefined();
  p.method = "工程設計";
  const copy = restore(JSON.stringify(p));
  expect(copy.drafts?.[0].plan?.[1]).toBe("攝氏度");
  expect(copy.logs[0].draftId).toBe(d.id);
  expect(differences(d, copy)[0].name).toBe("研究方法");
  for (const drafts of [[], [d, d], [{ ...d, kind: "問題", plan: undefined }]])
    expect(() => restore(JSON.stringify({ ...p, drafts }))).toThrow();
});
test("送審全選也不會帶入歷史版本、草稿或日誌原文，移除日誌一併移除對應草稿", () => {
  const p = example(),
    l = newLog();
  p.drafts = [capture(p, "設計", "機密理由")];
  p.logs = [{ ...l, draftId: p.drafts[0].id, raw: "機密筆記" }];
  p.f.question = "改過的問題？";
  const key = "thought3_0_" + l.id;
  p.f[key] = "機密思考";
  p.f[key + "h"] = "保留舊提示";
  const packet = buildPacket(
    p,
    "組別",
    "提問",
    sections(p).map((s) => s.name),
  );
  expect(JSON.stringify(packet)).not.toMatch(/機密|不同鋪面|保留舊提示/);
  const clean = dropEvidence(p, l.id);
  expect(clean.f[key]).toBeUndefined();
  expect(clean.f[key + "h"]).toBeUndefined();
  expect(clean.drafts).toEqual(p.drafts);
});
test("33 題依任務切換，安全提醒優先，方法能定位實際欄位", () => {
  expect(
    new Set([
      ...topicQuestions.flat(),
      ...Object.values(methodQuestions).flat(),
      ...logQuestions,
    ]).size,
  ).toBe(33);
  const p = example();
  expect(mentor(p, 0, "", 1, 2).question).toBe(topicQuestions[2][0]);
  p.stage = 2;
  for (const method of methods) {
    p.method = method;
    if (method === "調查研究") expect(mentor(p, 0, "", 1).count).toBe(1);
    p.f[planKey(p, 4)] = "yes";
    expect(mentor(p, 0, "", 3).question).toBe(methodQuestions[method][2]);
    expect([0, 1, 2]).toContain(alignment[method][0]);
  }
});
test("指定日誌才是追問對象，表格可查且不會誤搜內部編號", () => {
  const p = example(),
    l = {
      ...newLog(),
      goal: "查核來源",
      table: { mode: "分布" as const, x: 0, y: 0, raw: "ABC,123" },
    };
  p.stage = 3;
  p.logs = [newLog(), l];
  expect(logMatches(l, "abc")).toBe(true);
  expect(logMatches(l, l.id)).toBe(false);
  expect(gapInLog(l)).toBe("raw");
  expect(mentor(p, 0, l.id).focus).toContain("查核來源");
  expect(mentor(p, 0, l.id).question).toContain("哪一頁");
  l.raw = "筆記";
  expect(mentor(p, 0, l.id).question).toContain("當時的設計");
});
