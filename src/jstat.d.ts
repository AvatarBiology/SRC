declare module "jstat" {
  const stats: {
    centralF: { cdf: (v: number, d1: number, d2: number) => number };
    normal: { cdf: (v: number, mu: number, sd: number) => number };
    chisquare: { cdf: (v: number, d: number) => number };
    ibeta: (x: number, a: number, b: number) => number;
    studentt: {
      cdf: (t: number, df: number) => number;
      inv: (p: number, df: number) => number;
    };
  };
  export default stats;
}
