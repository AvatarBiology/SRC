import { test, expect } from "vitest";
import { demo, newClaim, newSource, planKey } from "./model";
import {
  priorities,
  priorityLabel,
  visibleIssues,
  sharedTopics,
  finalProbe,
} from "./priorities";
import { buildPacket, latest, packet } from "./review";
test("安全先於一般缺漏，每個方向最多一次並保留入口", () => {
  const hits = visibleIssues(demo(true));
  const first = priorities([
    ...hits,
    {
      section: "安全與倫理",
      message: "確認",
      stage: 2,
      target: "safety-review",
    },
  ]);
  expect(first.map((x) => x.topic)).toEqual([
    "安全與倫理",
    "問題與判準",
    "方法與問題",
  ]);
  expect(first[1].issue.target).toBe("topic-indicator");
});
test("主張指向未核對的文獻，修改後消除對應提醒", () => {
  const p = demo(true),
    s = { ...newSource(), title: "私人文獻", finding: "私人研究發現" };
  p.sources = [s];
  p.claims = [{ ...newClaim(), support: [s.id] }];
  const hit = () =>
    visibleIssues(p).find(
      (v) => v.section.startsWith("主張 ") && v.stage === 1,
    );
  expect(hit()?.target).toBe("source-" + s.id);
  s.checked = true;
  s.locator = "p.3";
  expect(hit()).toBeUndefined();
  p.f[planKey(p, 0)] = p.f[planKey(p, 1)] = "完全相同";
  expect(visibleIssues(p).some((v) => v.message.includes("兩個設計欄位"))).toBe(
    true,
  );
});
test("只取學生勾選的固定類別，最新一版未附不沿用舊資料", () => {
  const p = demo(false);
  p.f.question = "不能分享的提問";
  const v = packet.parse(buildPacket(p, "A", "", [priorityLabel]));
  expect(sharedTopics(v.sections)).toHaveLength(3);
  expect(v.question).toBe("");
  expect(JSON.stringify(v.sections)).not.toContain("不能分享");
  const next = buildPacket(p, "A", "", []);
  const batch = latest({
    id: p.id,
    name: "班級",
    roster: ["A"],
    entries: [{ packet: next }, { packet: v }],
  });
  expect(batch).toHaveLength(1);
  expect(sharedTopics(batch[0].packet.sections)).toEqual([]);
  p.f.hide_audit = "yes";
  expect(buildPacket(p, "A", "", [priorityLabel]).sections).toEqual([]);
  expect(
    sharedTopics([
      { name: priorityLabel, text: "未知類別\n問題與判準\n問題與判準" },
    ]),
  ).toEqual(["問題與判準"]);
});
test("第二次追問回應不確定性與推論範圍，短摘錄保留原意", () => {
  expect(finalProbe(3, "資料不足")).toContain("缺少的關鍵資料");
  expect(finalProbe(3, "一定有差異")).toContain("例外");
  expect(finalProbe(2, "平均數不同")).toContain("重複計入");
  expect(finalProbe(1, "可再查日誌")).toContain("另一種");
});
