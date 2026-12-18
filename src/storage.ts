import { openDB } from "idb";
import type { Project } from "./model";
const open = () =>
  openDB("src-research-v2", 1, {
    upgrade(db) {
      db.createObjectStore("projects", { keyPath: "id" });
    },
  });
export async function list(): Promise<Project[]> {
  const db = await open();
  try {
    return await db.getAll("projects");
  } finally {
    db.close();
  }
}
// Compare versions within a single write transaction to catch simultaneous edits.
export async function commit(
  p: Project,
  previous: number | undefined,
  remove = false,
) {
  const db = await open();
  try {
    const tx = db.transaction("projects", "readwrite");
    const old = await tx.store.get(p.id);
    if (old?.updated !== previous) {
      await tx.done;
      throw Error("conflict");
    }
    if (remove) await tx.store.delete(p.id);
    else await tx.store.put(p);
    await tx.done;
  } finally {
    db.close();
  }
}
export function download(p: Project) {
  const blob = new Blob([JSON.stringify(p)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "SRC-" + p.title.replace(/[\\/:*?"<>|]/g, "-") + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
