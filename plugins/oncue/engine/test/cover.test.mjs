// @ts-check
/**
 * The first frame is the cover a player shows before play: the first beat must be fully built at t = 0.
 * Its uncued elements (logo, kicker, title, hook headline) are on screen at once; cued ones still wait for their word,
 * and the hook's accent words get a highlighter mark that draws on the headline cue.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-cover-"));
after(() => rmSync(dir, { recursive: true, force: true }));

let n = 0;
/** Writes a spec with these lines and returns its scenes page. @param {unknown[]} lines */
async function page(lines) {
  const folder = join(dir, `spec-${n++}`);
  mkdirSync(folder);
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify({ ...sample, theme: undefined, lines }));
  return scenes.writeScenes(spec.loadSpec(file), join(folder, "out"), engine);
}

let browser = /** @type {import("playwright").Browser | undefined} */ (undefined);
let unavailable = "";
before(async () => { try { browser = await launchBrowser(); } catch (e) { unavailable = `Chromium can't launch: ${String(e).split("\n")[0]}`; } });
after(async () => { await browser?.close(); });

/** Scene 0 runs 0–3 s with its cues at 1 s; scene 1 runs 3–6 s. */
const TIMELINE = { lead: 0.3, duration: 6, scenes: [
  { start: 0, end: 3, cues: { line: 0.3, headline: 1, sub: 1.5, item0: 1, item1: 1.5 } },
  { start: 3, end: 6, cues: { line: 3.1, headline: 3.5, sub: 4, item0: 4, item1: 4.5 } },
] };

/** Opens a scenes page; the probe renders t and returns the opacity of each element matching sel in scene 0. @param {string} file */
async function open(file) {
  if (!browser) throw new Error("no browser");
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.addInitScript(`window.TIMELINE = ${JSON.stringify(TIMELINE)};`);
  await p.goto(`file://${file}`);
  await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
  return (/** @type {number} */ t, /** @type {string} */ sel, prop = "opacity") => p.evaluate(([tt, s, pr]) => {
    /** @type {any} */ (window).renderAt(tt);
    const sc = document.querySelectorAll("#stage > section.scene")[0];
    return Array.from(sc?.querySelectorAll(s) ?? [], (el) => /** @type {any} */ (getComputedStyle(el))[pr]);
  }, /** @type {[number, string, string]} */ ([t, sel, prop]));
}

const hook = { vo: "Explainer videos with no editor needed.", scene: { kind: "hook", headline: "Explainer videos, {no editor needed.}", headlineCue: { word: "editor" }, sub: "A plugin", subCue: { word: "needed" } } };
const list = { vo: "Two things to know first.", scene: { kind: "list", kicker: "Know", title: "Two things", items: [{ icon: "FiCheck", title: "One" }, { icon: "FiCheck", title: "Two" }] } };

test("a hook's first frame is the finished cover: logo and every headline word fully shown at t = 0", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const probe = await open(await page([hook, list]));
  const words = await probe(0, ".hookline .w");
  assert.equal(words.length, 5);
  assert.deepEqual(words, ["1", "1", "1", "1", "1"]);
  assert.deepEqual(await probe(0, ".logo-xl"), ["1"]);
  assert.deepEqual(await probe(0, ".sub"), ["0"], "the sub still waits for its cue word");
});

test("the hook's accent words get a highlighter that draws on the headline cue", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const probe = await open(await page([hook, list]));
  const before = await probe(0, ".hookline .mark", "transform");
  assert.equal(before.length, 3, "one mark per accent word");
  for (const m of before) assert.match(m, /^matrix\(0, 0, 0, 1,/, "flat before the cue");
  for (const m of await probe(2.5, ".hookline .mark", "transform")) assert.match(m, /^(none|matrix\(1, 0, 0, 1,)/, "full width after the cue");
});

test("a content beat that opens the video shows its kicker and title at t = 0; cued items still wait", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const probe = await open(await page([list, hook]));
  assert.deepEqual(await probe(0, ".kicker"), ["1"]);
  assert.deepEqual(await probe(0, "h2"), ["1"]);
  assert.deepEqual(await probe(0, ".row"), ["0", "0"]);
});

/** sample's brand.colors: accent #0b6070, ground #fcfcfd. */
const ACCENT = "rgb(11, 96, 112)", GROUND = "rgb(252, 252, 253)";

test("the hook is a poster: an accent fill with ground-coloured type, a brand tag, rings and the logo on a disc", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const probe = await open(await page([hook, list]));
  assert.deepEqual(await probe(0, ".poster", "backgroundColor"), [ACCENT]);
  assert.deepEqual(await probe(0, ".hookline", "color"), [GROUND]);
  assert.deepEqual(await probe(0, ".hookline .acc", "color"), [GROUND, GROUND, GROUND], "accent words stay readable on the accent fill");
  assert.deepEqual(await probe(0, ".pz-tag", "opacity"), ["1"]);
  assert.equal((await probe(0, ".pz-rings > i")).length, 3);
  assert.deepEqual(await probe(0, ".pz-badge", "backgroundColor"), [GROUND]);
});

test("the dashed ring turns with time, and the same time gives the same angle", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const probe = await open(await page([hook, list]));
  const [a] = await probe(1, "[data-spin]", "rotate"), [b] = await probe(2, "[data-spin]", "rotate"), [again] = await probe(1, "[data-spin]", "rotate");
  assert.notEqual(a, b);
  assert.equal(a, again);
});

// Motion after the cover: everything is at rest at t = 0, then moves. The test timeline puts the headline cue at 1 s.

test("frame 0 is still the poster at rest: no ripple, no pulse, stripes unmoved", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const probe = await open(await page([hook, list]));
  assert.deepEqual(await probe(0, ".pz-ripple"), ["0", "0"]);
  for (const m of await probe(0, ".hookline .p, .pz-pulse", "transform")) assert.match(m, /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  assert.deepEqual(await probe(0, ".pz-stripes", "backgroundPosition"), ["0px 0px"]);
});

test("the headline words and the logo disc swell on the headline cue, then settle", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const probe = await open(await page([hook, list]));
  const scale = (/** @type {string} */ m) => (m === "none" ? 1 : Number(m.slice(7).split(",")[0]));
  const [word] = await probe(1.15, ".hookline .p", "transform"), [disc] = await probe(1.15, ".pz-pulse", "transform");
  // A long word's swell is capped (0.05 em a side) so it never runs into the next word: "Explainer" swells only a little.
  assert.ok(scale(String(word)) > 1.01, `first word at the cue is ${word}`);
  assert.ok(scale(String(disc)) > 1.02, `disc at the cue is ${disc}`);
  for (const m of await probe(2.8, ".hookline .p, .pz-pulse", "transform")) assert.equal(scale(m), 1, "settled after the cue");
});

test("ripples spread from the logo and the stripes drift, the same at the same time", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const probe = await open(await page([hook, list]));
  const [o] = await probe(0.6, ".pz-ripple"), [tf] = await probe(0.6, ".pz-ripple", "transform");
  assert.ok(Number(o) > 0.05, `ripple opacity ${o}`);
  assert.ok(Number(String(tf).slice(7).split(",")[0]) > 1.05, `ripple ${tf}`);
  const [bg] = await probe(1, ".pz-stripes", "backgroundPosition");
  assert.notEqual(bg, "0px 0px");
  assert.deepEqual(await probe(1, ".pz-stripes", "backgroundPosition"), [bg]);
});

test("a near-square landscape frame (1200×1080) keeps the logo disc inside the frame and room for the headline", async (t) => {
  if (unavailable) return t.skip(unavailable);
  if (!browser) throw new Error("no browser");
  const folder = join(dir, `spec-${n++}`);
  mkdirSync(folder);
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify({ ...sample, theme: undefined, format: { width: 1200, height: 1080 }, lines: [hook, list] }));
  const html = await scenes.writeScenes(spec.loadSpec(file), join(folder, "out"), engine);
  const p = await browser.newPage({ viewport: { width: 1200, height: 1080 } });
  await p.addInitScript(`window.TIMELINE = ${JSON.stringify(TIMELINE)};`);
  await p.goto(`file://${html}`);
  await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
  const box = await p.evaluate(() => {
    /** @type {any} */ (window).renderAt(0);
    const sc = document.querySelectorAll("#stage > section.scene")[0];
    const r = (/** @type {string} */ s) => { const b = sc?.querySelector(s)?.getBoundingClientRect(); return b && { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width }; };
    return { disc: r(".pz-badge"), text: r(".center.hook") };
  });
  assert.ok(box.disc && box.disc.left >= 0 && box.disc.right <= 1200 && box.disc.top >= 0 && box.disc.bottom <= 1080, `disc ${JSON.stringify(box.disc)}`);
  assert.ok(box.text && box.text.width >= 600, `headline box ${JSON.stringify(box.text)}`);
});
