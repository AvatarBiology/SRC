import { defineConfig } from "vite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const headers = Object.fromEntries(
  [
    ...readFileSync("netlify.toml", "utf8").matchAll(
      /^\s+([A-Za-z-]+) = "([^"]+)"/gm,
    ),
  ]
    .filter(([, key]) => key.includes("-"))
    .map(([, key, val]) => [key, val]),
);
// Only these reviewed static files may be copied into the website.
const allowed = ["privacy.html", "src-config.json"];
for (const entry of readdirSync(resolve("public"), { withFileTypes: true })) {
  if (!entry.isFile() || !allowed.includes(entry.name))
    throw new Error("public/ 內有尚未核可的檔案，已停止發布。");
}
const config = JSON.parse(readFileSync("public/src-config.json", "utf8"));
if (
  Object.keys(config).some((key) => key !== "googleClientId") ||
  typeof config.googleClientId !== "string" ||
  (config.googleClientId &&
    !/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(
      config.googleClientId,
    ))
)
  throw new Error("src-config.json 只接受公開的 Google Client ID。");
export default defineConfig({
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem,key,p12,pfx,cer,der}",
        ".npmrc",
        ".yarnrc.yml",
        "**/.git/**",
        "**/client_secret*.json",
        "**/*.gguf",
        "**/credentials*.json",
      ],
    },
  },
  preview: { host: "localhost", port: 5173, strictPort: true, headers },
});
