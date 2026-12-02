// @ts-check
/**
 * Renders one frame of a Three.js scene page to a PNG for an OnCue image beat.
 * Run from the engine copy, which has three and Playwright:
 *   node <skill>/scripts/render.mjs <scene.html> <out.png> <width> <height> ["recipe=network&t=1.5"] [short.json]
 * short.json, a plain path (no URL encoding), is read with the engine's loader and fills bg (brand card), ink, accent,
 * hl (highlight), glow (theme.background) and lines (theme.stroke); any of those given in the query wins.
 * The scene folder is copied to a temporary folder with three beside it, so the plugin folder is never written to.
 * The page must set window.draw(t) and window.ready (or window.bootError); the frame drawn is the query's t, default 2.
 */
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [input, output, width, height, query = "", specFile] = process.argv.slice(2);
const W = Number(width), H = Number(height);
if (!input || !output || !Number.isInteger(W) || !Number.isInteger(H) || W < 1 || H < 1) {
  console.error("usage: node render.mjs <scene.html> <out.png> <width> <height> [query] [short.json]");
  process.exit(2);
}
const engine = process.cwd(), req = createRequire(join(engine, "package.json"));
/** @type {typeof import("playwright")} */
const { chromium } = req("playwright");
const { launchOptions } = req("./dist/capture.js");
const params = new URLSearchParams(query);
const tRaw = params.get("t") ?? "2", t = Number(tRaw);
// Number("") is 0, so an empty t= would silently draw the frame before anything has entered.
if (tRaw.trim() === "" || !Number.isFinite(t) || t < 0) { console.error(`t must be a number of seconds, 0 or more, got "${tRaw}"`); process.exit(2); }

// short.json: style the scene like the storyboard, through the engine's own loader. Explicit query values win.
if (specFile) {
  const { loadSpec, look } = req("./dist/spec.js");
  /** @type {any} */
  let spec;
  try { spec = loadSpec(resolve(specFile)).spec; } catch (e) { console.error(e instanceof Error ? e.message : e); process.exit(1); }
  const c = spec.brand.colors, L = look(spec);
  /** @type {Record<string, string>} */
  const style = {
    bg: c.card, ink: c.ink, accent: c.accent, hl: c.highlight,
    glow: String(L.background), // 0 flat, 0.4 subtle, 1 glow: the engine's own multiplier
    lines: L.stroke.border > 1 ? "0.95" : "0.5", // WebGL lines are 1px, so stroke weight is their strength
  };
  for (const [k, v] of Object.entries(style)) if (!params.has(k)) params.set(k, v.replace(/^#/, ""));
}

/** @type {string | undefined} */
let build;
/** @type {import("playwright").Browser | undefined} */
let browser;
try {
  // Inside the try, so a browser that will not launch still reports in one line and leaves no temporary folder.
  build = mkdtempSync(join(tmpdir(), "oncue-three-"));
  browser = await chromium.launch(launchOptions(process.env, true));
  cpSync(dirname(resolve(input)), build, { recursive: true });
  for (const f of ["three.module.js", "three.core.js"]) copyFileSync(join(dirname(req.resolve("three")), f), join(build, f));
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  /** @type {string[]} */
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${pathToFileURL(join(build, basename(input))).href}?${params}`);
  await page.waitForFunction(() => /** @type {any} */ (window).ready || /** @type {any} */ (window).bootError, undefined, { timeout: 15000 })
    .catch(() => { throw new Error(`scene did not start: ${errors.join("; ") || "timed out"}`); });
  const bootError = await page.evaluate(() => /** @type {any} */ (window).bootError);
  if (bootError) throw new Error(`scene failed to start: ${bootError}`);
  await page.evaluate((tt) => /** @type {any} */ (window).draw(tt), t);
  mkdirSync(dirname(resolve(output)), { recursive: true });
  await page.screenshot({ path: output, type: "png" });
  console.log(`wrote ${output} (${W}x${H}, t=${t})`);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (build) rmSync(build, { recursive: true, force: true });
}
