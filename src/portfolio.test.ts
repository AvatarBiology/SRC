import { expect, test } from "vitest";
import { demo, newClaim } from "./model";
import { contextualProbe } from "./learning";
import { portfolioParts, portfolioHtml } from "./Portfolio";
import { oralLabel, buildPacket, packet } from "./review";
test("已保存答辯須主動選取，不帶草稿或舊輪次", () => {
  const p = demo(false);
  p.decisions = [
    { kind: "defense", date: "2026-12-19", text: "最新問答" },
    { kind: "defense", date: "2026-12-18", text: "舊問答" },
  ];
  p.f.oral2 = "草稿";
  expect(JSON.stringify(buildPacket(p, "A", "", ["研究問題"]))).not.toContain(
    "問答",
  );
  const v = packet.parse(buildPacket(p, "A", "", [oralLabel]));
  expect(v.sections).toEqual([{ name: oralLabel, text: "最新問答" }]);
  expect(portfolioHtml(portfolioParts(p))).not.toMatch(/舊問答|草稿/);
});
test("依反例、限制與變更優先順序追問", () => {
  const p = demo(true);
  const c = {
    ...newClaim(),
    limit: "單一學校",
    support: ["x"],
    against: ["y"],
    response: "限制範圍",
    stale: false,
  };
  p.claims = [c];
  expect(contextualProbe(p, 2)).toContain("單一學校");
  expect(contextualProbe(p, 3)).toContain("限制範圍");
  c.stale = true;
  expect(contextualProbe(p, 3)).toContain("重新核對");
});
test("匯出不執行筆記中的標記", () => {
  expect(
    portfolioHtml([{ name: "標題", text: "</p><script>alert(1)</script>" }]),
  ).not.toContain("<script>");
});
