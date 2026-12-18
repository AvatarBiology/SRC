import { writeFileSync, readFileSync } from "node:fs";
import { build } from "vite";
// Keep the web reader on demand. The standalone file has no external chunks.
const { output } = await build({
  build: {
    write: false,
    chunkSizeWarningLimit: 4500,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const read = (path) => {
  const f = output.find((v) => v.fileName === path);
  return f.type === "chunk" ? f.code : f.source;
};
const html = read("index.html");
const js = html.match(/src="\/(assets\/[^"]+\.js)"/)[1];
const css = html.match(/href="\/(assets\/[^"]+\.css)"/)[1];
if (output.filter((f) => f.type === "chunk").length !== 1)
  throw Error("unexpected offline chunk");
const result = html
  .replace(
    /<script[^>]*><\/script>/,
    () =>
      '<script type="module">' +
      read(js).replaceAll(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet"[^>]*>/,
    () => "<style>" + read(css) + "</style>",
  );
const deps = JSON.parse(readFileSync("package.json", "utf8")).dependencies;
const notices = [...Object.keys(deps), "scheduler"]
  .map((name) => {
    const dir = "node_modules/" + name + "/";
    const pkg = JSON.parse(readFileSync(dir + "package.json", "utf8"));
    const license = readFileSync(
      dir + (name === "jose" ? "LICENSE.md" : "LICENSE"),
      "utf8",
    );
    return name + " " + pkg.version + "\n\n" + license;
  })
  .join("\n\n");
writeFileSync("dist/THIRD-PARTY-NOTICES.txt", notices);
const embedded = notices.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
writeFileSync(
  "SRC-Studio.html",
  result.replace(
    "</body>",
    () =>
      '<template id="third-party-notices">' + embedded + "</template></body>",
  ),
);
