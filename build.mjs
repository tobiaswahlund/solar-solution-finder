// Builds index.html from src/ — no dependencies, just Node 18+.
//   node build.mjs           write index.html
//   node build.mjs --check   fail if index.html is out of date (for CI)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const read = p => readFileSync(join(root, p), "utf8");

// Order matters: each file may use anything defined above it.
export const SOURCES = [
  "src/engine/assumptions.js",
  "src/data/live-data.js",
  "src/engine/data.js",
  "src/data/irradiance.js",
  "src/data/boundaries.js",
  "src/engine/location.js",
  "src/i18n.js",
  "src/engine/calculate.js",
  "src/engine/hourly.js",
  "src/engine/recommendation.js",
  "src/content-tips.js",
  "src/export.js",
  "src/ui/theme.js",
  "src/ui/components.js",
  "src/ui/nasa.js",
  "src/ui/steps.js",
  "src/ui/results.js",
  "src/ui/app.js"
];
const VENDOR = ["vendor/react.production.min.js", "vendor/react-dom.production.min.js"];

// A literal "</script" inside inlined code would end the <script> tag early.
const safe = code => code.replace(/<\/script/gi, "<\\/script");

export function build() {
  const app = SOURCES.map(f => `// ---- ${f} ----\n${read(f).trim()}\n`).join("\n");
  const vendor = VENDOR.map(f => `<script>${safe(read(f).trim())}</script>`).join("\n  ");
  return read("src/shell.html")
    .replace("<!-- @@VENDOR@@ -->", () => vendor)
    .replace("// @@APP@@", () => safe(app));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = build();
  const out = join(root, "index.html");
  if (process.argv.includes("--check")) {
    if (readFileSync(out, "utf8") !== html) {
      console.error("index.html is out of date: run `node build.mjs`");
      process.exit(1);
    }
    console.log("index.html is up to date");
  } else {
    writeFileSync(out, html);
    console.log(`wrote index.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);
  }
}
