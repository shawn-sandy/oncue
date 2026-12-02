// @ts-check
/**
 * Renders one frame of a Three.js scene page to a PNG for an OnCue image beat.
 * Run from the engine copy, which has three and Playwright:
 *   node <skill>/scripts/render.mjs <scene.html> <out.png> <width> <height> ["recipe=network&t=1.5&accent=0b6070"]
 * The scene folder is copied to a temporary folder with three beside it, so the plugin folder is never written to.
 * The page must set window.draw(t) and window.ready (or window.bootError); the frame drawn is the query's t, default 2.
 */
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [input, output, width, height, query = ""] = process.argv.slice(2);
const W = Number(width), H = Number(height);
if (!input || !output || !Number.isInteger(W) || !Number.isInteger(H) || W < 1 || H < 1) {
  console.error("usage: node render.mjs <scene.html> <out.png> <width> <height> [query]");
  process.exit(2);
}
const engine = process.cwd(), req = createRequire(join(engine, "package.json"));
/** @type {typeof import("playwright")} */
const { chromium } = req("playwright");
const { launchOptions } = req("./dist/capture.js");
const t = Number(new URLSearchParams(query).get("t") ?? 2);
if (!Number.isFinite(t)) { console.error("t must be a number"); process.exit(2); }

const build = mkdtempSync(join(tmpdir(), "oncue-three-"));
const browser = await chromium.launch(launchOptions(process.env, true));
try {
  cpSync(dirname(resolve(input)), build, { recursive: true });
  for (const f of ["three.module.js", "three.core.js"]) copyFileSync(join(dirname(req.resolve("three")), f), join(build, f));
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  /** @type {string[]} */
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${pathToFileURL(join(build, basename(input))).href}?${query}`);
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
  await browser.close();
  rmSync(build, { recursive: true, force: true });
}
