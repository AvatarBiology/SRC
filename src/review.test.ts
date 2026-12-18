import { expect, test } from "vitest";
import { demo, restore, uuid } from "./model";
import {
  buildPacket,
  insert,
  differences,
  latest,
  lock,
  derive,
  unlock,
  packet,
  type Room,
} from "./review";
test("送審限指定欄位，排除私密草稿和原表", () => {
  const p = demo(false);
  p.f.memo0 = "私人";
  p.f.result = "結果";
  const v = buildPacket(p, "A01", "請協助", ["客觀結果"]);
  expect(JSON.stringify(v)).not.toContain("私人");
  expect(v.question).toBe("");
  expect(v.sections[0].text).toBe("結果");
  expect(packet.safeParse({ ...v, logs: [] }).success).toBe(false);
  p.f.reviewkey = v.project;
  expect(buildPacket(restore(JSON.stringify(p)), "A01", "", []).project).toBe(
    v.project,
  );
});
test("班級隔離、重複送審與反向匯入版本排序", () => {
  const p = demo(false),
    a = buildPacket(p, "A01", "第一輪", ["研究問題"]);
  a.date = "2025-01-01T00:00:00.000Z";
  const b = buildPacket(p, "A01", "第二輪", []);
  const room: Room = {
    id: uuid(),
    name: "測試班",
    roster: ["A01", "A02"],
    entries: [],
  };
  const next = insert(insert(room, b), a);
  expect(latest(next)[0].packet.help).toBe("第二輪");
  expect(differences(b, a).filter((v) => v.changed)).toHaveLength(2);
  expect(() => insert(next, a)).toThrow();
  expect(() => insert(room, { ...a, alias: "A03" })).toThrow();
  expect(() => insert(next, { ...a, alias: "A02", key: uuid() })).toThrow();
});
test("密碼錯誤與竄改不能解開班級備份", async () => {
  const a = await derive("demo password for tests"),
    book = {
      rooms: [{ name: "測試班", roster: ["A01"], entries: [], id: uuid() }],
    };
  const v = await lock(book, a);
  expect(JSON.stringify(v)).not.toContain("測試班");
  expect(await unlock(v, a)).toEqual(book);
  await expect(unlock(v, await derive("wrong", v.salt))).rejects.toThrow();
  await expect(
    unlock(
      { ...v, data: (v.data[0] === "a" ? "b" : "a") + v.data.slice(1) },
      a,
    ),
  ).rejects.toThrow();
});
