// Browser smoke test of the main flows. Serves the repo with a tiny static server,
// drives the app in headless Chromium and fails on any page error.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";
import assert from "node:assert/strict";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  try { const body = await readFile(join(process.cwd(), path.endsWith("/") ? path + "index.html" : path)); res.writeHead(200, { "content-type": TYPES[extname(path) || ".html"] || "application/octet-stream" }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
}).listen(0);
const URL0 = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const errors = [];
let step = "";
const run = async (name, fn) => { step = name; await fn(); console.log("✓ " + name); };
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem("sudoku-v2")));

try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });

  await run("migrates old best-times records into history", async () => {
    await page.goto(URL0);
    await page.evaluate(() => localStorage.setItem("sudoku-v2", JSON.stringify({ state: "", level: 1, records: { "1-4242": { level: 1, seed: 4242, best: 300, plays: 2, at: Date.now() } } })));
    await page.reload();
    await page.click("#histBtn");
    assert.match(await page.textContent("#histList"), /Medel #4242.*5:00/s);
    await page.click("#sheetClose");
  });

  await run("launch screen goes away once the game has rendered", async () => {
    await page.waitForSelector("#boot", { state: "detached", timeout: 3000 });
  });

  await run("page cannot zoom or scroll", async () => {
    assert.match(await page.getAttribute('meta[name="viewport"]', "content"), /maximum-scale=1/);
    for (const sel of ["#pad button", "#hintBtn", "#startBtn"])
      assert.equal(await page.$eval(sel, el => getComputedStyle(el).touchAction), "manipulation", sel);
    assert.equal(await page.$eval("#board", el => getComputedStyle(el).touchAction), "none");
  });

  await run("starts a game and gives up", async () => {
    await page.click('[data-act="start"][data-l="0"]');
    assert.equal(await page.getAttribute("#status", "data-p"), "active");
    await page.click("#giveupBtn"); await page.click("#giveupBtn");
    assert.equal(await page.getAttribute("#status", "data-p"), "gaveup");
  });

  await run("retries an unsolved board from history and solves it", async () => {
    await page.click("#histBtn");
    await page.click('#histFilter [data-f="open"]');
    await page.click('#histList [data-act="play"]');
    const st = JSON.parse((await saved(page)).state);
    for (let i = 0; i < 81; i++) if (!st.puz[i]) await page.evaluate(([i, d]) => {
      // select the cell through the real pointer handlers, then type the digit
      const c = document.querySelector(`.cell[data-i="${i}"]`), r = c.getBoundingClientRect(), o = { bubbles: true, clientX: r.x + 5, clientY: r.y + 5, pointerId: 1 };
      if (!c.classList.contains("sel")) { c.dispatchEvent(new PointerEvent("pointerdown", o)); c.dispatchEvent(new PointerEvent("pointerup", o)); }
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: String(d), bubbles: true }));
    }, [i, st.sol[i]]);
    assert.equal(await page.getAttribute("#status", "data-p"), "won");
    const b = (await saved(page)).boards[`0-${st.seed}`];
    assert.equal(b.n, 2); assert.equal(b.wins, 1); assert.deepEqual(b.tries.map(t => t.r), ["won", "gaveup"]);
  });

  await run("a shared link during a game asks first, 'Senare' keeps it in history", async () => {
    await page.click('[data-act="replay"]');
    await page.evaluate(() => { location.hash = "#expert-1234"; });
    await page.waitForSelector('[data-act="linkskip"]');
    assert.equal(new URL(page.url()).hash, "", "link hash is cleared");
    await page.click('[data-act="linkskip"]');
    assert.equal(await page.getAttribute("#status", "data-p"), "paused");
    assert.ok((await saved(page)).boards["3-1234"].shared);
  });

  await run("opening a shared link with no game starts that board", async () => {
    const p2 = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    p2.on("pageerror", e => errors.push(e.message));
    await p2.goto(URL0 + "#medel-4242");
    assert.match(await p2.textContent("#puzzleNo"), /Medel · Bräde #4242/);
    assert.equal(await p2.getAttribute("#status", "data-p"), "active");
  });

  assert.deepEqual(errors, [], "page errors");
  console.log("✓ smoke test passed");
} catch (e) {
  console.error(`✗ ${step}\n`, e.message, errors.length ? "\npage errors: " + errors.join("\n") : "");
  process.exitCode = 1;
} finally {
  await browser.close(); server.close();
}
