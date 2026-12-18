// Static checks, no browser: the inline script parses, every file the service worker
// caches exists, the manifest is valid JSON. With BASE=<git ref>, also require a
// VERSION bump in sw.js when any cached file changed since BASE.
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const fail = [];
const html = readFileSync("index.html", "utf8");

const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (!scripts.length) fail.push("index.html: no inline <script> found");
scripts.forEach((src, i) => { try { new Function(src); } catch (e) { fail.push(`index.html script ${i + 1}: ${e.message}`); } });

const sw = readFileSync("sw.js", "utf8");
try { new Function(sw); } catch (e) { fail.push(`sw.js: ${e.message}`); }
const files = JSON.parse("[" + sw.match(/const FILES = \[([\s\S]*?)\];/)[1] + "]");
for (const f of files) if (f !== "./" && !existsSync(f)) fail.push(`sw.js caches missing file ${f}`);
for (const m of html.matchAll(/(?:href|src)=["']?([^"' >)]+\.(?:png|woff2|webmanifest))/g))
  if (!files.includes("./" + m[1])) fail.push(`index.html uses ${m[1]} but sw.js does not cache it`);

try { JSON.parse(readFileSync("manifest.webmanifest", "utf8")); } catch (e) { fail.push(`manifest.webmanifest: ${e.message}`); }

if (process.env.BASE) {
  const changed = execSync(`git diff --name-only ${process.env.BASE}...HEAD`, { encoding: "utf8" }).split("\n").filter(Boolean);
  const cached = new Set(files.map(f => f.replace(/^\.\//, "")).concat("sw.js"));
  const touched = changed.filter(f => cached.has(f));
  const versionChanged = execSync(`git diff ${process.env.BASE}...HEAD -- sw.js`, { encoding: "utf8" }).match(/^\+const VERSION/m);
  if (touched.length && !versionChanged)
    fail.push(`Cached files changed (${touched.join(", ")}) but VERSION in sw.js was not bumped: phones would keep the old copy`);
}

if (fail.length) { console.error(fail.map(f => "✗ " + f).join("\n")); process.exit(1); }
console.log("✓ static checks passed");
