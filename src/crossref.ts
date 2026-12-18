export function validDoi(v: unknown): v is string {
  return (
    typeof v === "string" && v.length <= 250 && /^10\.\d{4,9}\/\S+$/i.test(v)
  );
}
export function related(raw: unknown, key: string) {
  if (!Array.isArray(raw)) return [];
  return [
    ...new Set(
      raw
        .map((v) => v?.DOI)
        .filter(validDoi)
        .map((v) => v.toLowerCase())
        .filter((v) => v !== key.toLowerCase()),
    ),
  ].slice(0, 6);
}
export function matches(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((r) =>
      !validDoi(r?.DOI) || !r.title?.[0]
        ? []
        : [
            {
              doi: String(r.DOI),
              title: String(r.title[0]).slice(0, 300),
              author: String(
                r.author?.[0]?.family || r.author?.[0]?.name || "",
              ).slice(0, 80),
              year: String(r.published?.["date-parts"]?.[0]?.[0] ?? "").slice(
                0,
                4,
              ),
            },
          ],
    )
    .slice(0, 5);
}
export async function crossref(path: string) {
  const resp = await fetch("https://api.crossref.org/works" + path, {
    referrerPolicy: "no-referrer",
    credentials: "omit",
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) throw Error();
  return (await resp.json()).message;
}
