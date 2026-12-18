// @ts-check
/**
 * The hook's headline swells word after word on its cue. Each word scales from its own centre, so a long word used to
 * grow into the space beside it: "Hand it over." read "Handitover." at the top of the swell. The swell is now capped so
 * the words keep a visible gap, and a short word still swells.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import capture from "../dist/capture.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-pulse-"));
after(() => rmSync(dir, { recursive: true, force: true }));

let browser = /** @type {import("playwright").Browser | undefined} */ (undefined);
let unavailable = "";
before(async () => { try { browser = await capture.launchBrowser(true); } catch (e) { unavailable = `Chromium can't launch: ${String(e).split("\n")[0]}`; } });
after(async () => { await browser?.close(); });

/** The headline cue fires at 1 s; the last of three words settles by 1 + 0.16 + 0.5. */
const TIMELINE = { lead: 0, duration: 3, scenes: [{ start: 0, end: 3, cues: { headline: 1, sub: 2 } }] };

/** For each frame of the swell: the narrowest visible gap between neighbouring words in em, and the largest word scale. */
const READ = `(() => {
  const h = document.querySelector(".hookline"), em = parseFloat(getComputedStyle(h).fontSize);
  const ps = [...h.querySelectorAll(".w > .p")], r = ps.map((p) => p.getBoundingClientRect());
  const gaps = r.slice(1).map((b, i) => (b.left - r[i].right) / em);
  const scales = ps.map((p) => new DOMMatrix(getComputedStyle(p).transform).a);
  return { gap: Math.min(...gaps), scale: Math.max(...scales) };
})()`;

test("the headline's words keep a gap while they swell on the cue", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const lines = [{ ...sample.lines[0], scene: { ...sample.lines[0].scene, headline: "Hand it {over.}" } }];
  copyFileSync(new URL("logo.png", example), join(dir, "logo.png"));
  writeFileSync(join(dir, "short.json"), JSON.stringify({ ...sample, lines }));
  const file = await scenes.writeScenes(spec.loadSpec(join(dir, "short.json")), join(dir, "out"), engine);
  const p = await /** @type {import("playwright").Browser} */ (browser).newPage({ viewport: { width: 1080, height: 1920 } });
  await p.addInitScript(`window.TIMELINE = ${JSON.stringify(TIMELINE)};`);
  await p.goto(`file://${file}`);
  await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
  let gap = Infinity, scale = 1;
  for (let f = 0; f <= 20; f++) {
    const r = await p.evaluate(([tt, read]) => { /** @type {any} */ (window).renderAt(tt); return (0, eval)(read); }, /** @type {[number, string]} */ ([1 + f * 0.04, READ]));
    gap = Math.min(gap, r.gap); scale = Math.max(scale, r.scale);
  }
  assert.ok(gap >= 0.05, `at the top of the swell two words are ${gap.toFixed(3)} em apart`);
  assert.ok(scale > 1.08, `the short word swells to ${scale.toFixed(3)}`);
});
