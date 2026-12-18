import { practice } from "./data";
import { units, scales, goals } from "./learning";
import type { Project } from "./model";
const levels =
  "組別,清晰度等級（1 到 5）\n甲,1\n甲,2\n甲,3\n甲,2\n甲,3\n乙,4\n乙,3\n乙,4\n乙,5\n乙,2";
const samples = {
  original: practice,
  three:
    "紙材,承重（克）\n甲,22\n甲,25\n甲,26\n甲,28\n甲,29\n甲,32\n乙,24\n乙,26\n乙,28\n乙,29\n乙,30\n乙,33\n丙,29\n丙,31\n丙,35\n丙,36\n丙,38\n丙,41",
  ranks: levels,
  threeRanks: levels + "\n丙,5\n丙,4\n丙,3\n丙,4\n丙,5",
  sign: "前測等級,後測等級\n2,3\n3,3\n1,2\n2,5\n4,3\n3,4\n2,2\n2,4\n3,NA",
  before:
    "前測照度（lx）,後測照度（lx）\n310,315\n312,320\n299,304\n325,328\n310,317\n312,314\n300,301\n309,NA",
};
export function sampleFor({ f }: Project) {
  const ordered = f.stat_scale === scales[1];
  if (f.stat_scale === scales[2]) return practice;
  if (f.stat_aim === goals[2])
    return ordered ? samples.threeRanks : samples.three;
  if (f.stat_aim === goals[1]) {
    if (f.stat_unit === units[2])
      return ordered ? samples.sign : samples.before;
    if (ordered) return samples.ranks;
  }
  return practice;
}
export function sampleMode(raw: string) {
  const x = raw.trim();
  if (!Object.values(samples).includes(x)) return;
  return x === samples.sign || x === samples.before
    ? ("散布" as const)
    : ("分組" as const);
}
