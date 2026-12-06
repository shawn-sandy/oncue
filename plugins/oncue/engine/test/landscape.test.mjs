// @ts-check
/**
 * Objective: a 1920×1080 short.json renders with every scene inside the frame.
 * Measured with a DOM Range per scene at its held moment, independent of the fit guard's own report.
 * Skips, with the reason, when Chromium can't launch (CI installs Playwright without a browser).
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import timeline from "../dist/timeline.js";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const src = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-landscape-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** @returns {Promise<import("playwright").Browser | string>} the browser, or why it can't start */
async function launch() {
  try {
    return await launchBrowser();
  } catch (e) {
    return `Chromium can't launch: ${String(e instanceof Error ? e.message : e).split("\n")[0]}`;
  }
}

/**
 * Writes the sample at 1920×1080 into its own folder and returns its scenes page and timeline.
 * @param {string} name
 */
async function build(name) {
  const folder = join(dir, name);
  mkdirSync(folder);
  writeFileSync(join(folder, "short.json"), JSON.stringify({ ...src, format: { width: 1920, height: 1080 } }));
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const loaded = spec.loadSpec(join(folder, "short.json"));
  const html = await scenes.writeScenes(loaded, join(folder, "scenes"), engine);
  const est = timeline.estimateWords(loaded.spec);
  return { html, tl: timeline.buildTimeline(loaded.spec, est.words, est.seconds) };
}

/**
 * Opens a scenes page the way capture.ts does and waits for it to report ready.
 * @param {import("playwright").Browser} browser @param {string} html @param {unknown} tl
 */
async function open(browser, html, tl) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.addInitScript(`window.TIMELINE = ${JSON.stringify(tl)};`);
  await page.goto(pathToFileURL(html).href);
  await page.waitForFunction(() => /** @type {any} */ (window).ready === true, undefined, { timeout: 15000 });
  return page;
}

test("every scene of the sample at 1920×1080 stays inside the frame", async (t) => {
  const browser = await launch();
  if (typeof browser === "string") { t.skip(browser); return; }
  try {
    const { html, tl } = await build("frame");
    const page = await open(browser, html, tl);
    const outside = [];
    for (const [i, s] of tl.scenes.entries()) {
      const r = await page.evaluate(({ i, at }) => {
        /** @type {any} */ (window).renderAt(at);
        const sc = /** @type {Element} */ (document.querySelectorAll("section.scene")[i]);
        // A Range counts text at any depth but only its top-level elements' boxes, so add every element's box too.
        // The hook's .poster is a full-bleed background whose stripes and rings bleed off the edges on purpose: skip it.
        const parts = [...sc.children].filter((e) => !e.matches(".poster"));
        const rects = parts.flatMap((p) => {
          const range = document.createRange();
          range.selectNodeContents(p);
          return [...range.getClientRects(), p.getBoundingClientRect(), ...[...p.querySelectorAll("*")].map((e) => e.getBoundingClientRect())];
        })
          .filter((r) => r.width > 0 || r.height > 0);
        return {
          left: Math.round(Math.min(...rects.map((r) => r.left))), top: Math.round(Math.min(...rects.map((r) => r.top))),
          right: Math.round(Math.max(...rects.map((r) => r.right))), bottom: Math.round(Math.max(...rects.map((r) => r.bottom))),
        };
      }, { i, at: s.start + 0.85 * (s.end - s.start) });
      if (r.left < 0 || r.top < 0 || r.right > 1920 || r.bottom > 1080) outside.push(`scene ${i + 1} (${src.lines[i].scene.kind}): ${JSON.stringify(r)}`);
    }
    assert.deepEqual(outside, []);
  } finally {
    await browser.close();
  }
});

test("the scenes page still starts when a font fails to load", async (t) => {
  const browser = await launch();
  if (typeof browser === "string") { t.skip(browser); return; }
  try {
    const { html, tl } = await build("bad-font");
    writeFileSync(join(dir, "bad-font", "scenes", "fonts", "mono-600.woff2"), "not a font");
    const page = await open(browser, html, tl);
    assert.equal(await page.evaluate(() => /** @type {any} */ (window).FIT?.length), src.lines.length);
  } finally {
    await browser.close();
  }
});
