// @ts-check
/**
 * Hand-drawn annotations and the blur transition.
 * - data-fx "draw" strokes an SVG line from one end to the other; "write" reveals a handwritten label left to right
 * - theme.transition "blur" pushes the outgoing scene through the lens and pulls the next one into focus
 * - the backdrop keeps its particles and camera but no longer adds 3D objects
 * Every frame stays a pure function of t.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-annotations-"));
after(() => rmSync(dir, { recursive: true, force: true }));

const note = {
  kind: "html", kicker: "Notes", title: "A {noted} beat",
  html: `<div class="box">Card</div><svg id="arrow" viewBox="0 0 100 40" width="200" height="80"><path d="M2 38 C 30 0, 70 0, 98 20" fill="none" stroke="currentColor" stroke-width="3" data-fx="draw" data-cue="card" data-dur="0.5"/></svg><span id="label" class="st-note" data-fx="write" data-cue="card" data-delay="0.5" data-dur="0.4">its own ID</span>`,
  cues: { card: { word: "card" } },
};
const lines = [sample.lines[0], { vo: "Here is the card with a note.", scene: note }, sample.lines[1]];

let n = 0;
/** Writes a spec into its own folder with the sample logo and returns the short.json path. @param {any} s */
function write(s) {
  const folder = join(dir, `spec-${n++}`);
  mkdirSync(folder);
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify(s));
  return file;
}
/** Writes the scenes page and returns its path. @param {any} s */
const page = async (s) => scenes.writeScenes(spec.loadSpec(write(s)), join(dir, `out-${n++}`), engine);

// Validation and the page

test("an html beat may use data-fx draw and write", () => {
  assert.doesNotThrow(() => spec.loadSpec(write({ ...sample, lines })));
});

test("theme.transition takes fade or blur and refuses anything else, naming both", () => {
  for (const v of ["fade", "blur"]) assert.doesNotThrow(() => spec.loadSpec(write({ ...sample, theme: { transition: v } })));
  assert.throws(() => spec.loadSpec(write({ ...sample, theme: { transition: "zoom" } })), /theme\.transition: must be one of fade, blur/);
});

test("transition unset and fade write the same page; blur tags the stage", async () => {
  const unset = readFileSync(await page(sample), "utf8"), fade = readFileSync(await page({ ...sample, theme: { transition: "fade" } }), "utf8");
  assert.equal(fade, unset);
  assert.doesNotMatch(unset, /data-transition/);
  assert.match(readFileSync(await page({ ...sample, theme: { transition: "blur" } }), "utf8"), /<div id="stage"[^>]* data-transition="blur"/);
});

test("a page with an html beat ships the handwriting face; one without does not", async () => {
  const withNote = await page({ ...sample, lines });
  assert.ok(existsSync(join(withNote, "..", "fonts", "hand-400.woff2")), "hand-400.woff2 missing");
  assert.match(readFileSync(withNote, "utf8"), /font-family:"Hand"/);
  const without = await page(sample);
  assert.equal(existsSync(join(without, "..", "fonts", "hand-400.woff2")), false);
  assert.doesNotMatch(readFileSync(without, "utf8"), /font-family:"Hand"/);
});

test("rebuilding without an html beat in the same folder removes the handwriting face", async () => {
  const out = join(dir, "reused");
  await scenes.writeScenes(spec.loadSpec(write({ ...sample, lines })), out, engine);
  assert.ok(existsSync(join(out, "fonts", "hand-400.woff2")));
  await scenes.writeScenes(spec.loadSpec(write(sample)), out, engine);
  assert.equal(existsSync(join(out, "fonts", "hand-400.woff2")), false, "stale hand-400.woff2 left behind");
});

// Backdrop

const beat = await import("../browser/beat.mjs");
const TL = { scenes: [{ start: 0, end: 3, cues: { line: 0.2 } }, { start: 3, end: 6, cues: { line: 3.2 } }] };

test("defocus is 0 while a scene holds and peaks mid-move", () => {
  assert.equal(beat.defocus(TL, 1.5), 0, "scene 0 holds");
  assert.equal(beat.defocus(TL, 5), 0, "scene 1 has arrived");
  const peak = beat.defocus(TL, 3 + (beat.ARRIVE - beat.LEAVE) / 2);
  assert.ok(peak > 0.95, `mid-move defocus is ${peak}`);
  const early = beat.defocus(TL, 3 - beat.LEAVE + 0.05);
  assert.ok(early > 0 && early < peak, `just after leaving: ${early}`);
});

test("the backdrop adds no 3D objects: no meshes, rings or lights, only the particle field", () => {
  const src = readFileSync(join(engine, "browser", "backdrop.mjs"), "utf8");
  for (const s of ["Mesh(", "Geometry(3", "RingGeometry", "Light("]) assert.equal(src.includes(s), false, `backdrop.mjs still uses ${s}`);
  assert.ok(src.includes("THREE.Points("), "the particle field is gone");
});

// Browser

let browser = /** @type {import("playwright").Browser | undefined} */ (undefined);
let unavailable = "";
before(async () => { try { browser = await launchBrowser(); } catch (e) { unavailable = `Chromium can't launch: ${String(e).split("\n")[0]}`; } });
after(async () => { await browser?.close(); });

/** A hand-made timeline: scene 1 (the note) runs 3 to 6 s and "card" is said at 4 s. */
const TIMELINE = { lead: 0, duration: 9, scenes: [{ start: 0, end: 3, cues: { line: 0.1, headline: 0.1, sub: 1 } }, { start: 3, end: 6, cues: { line: 3.1, card: 4 } }, { start: 6, end: 9, cues: { line: 6.1, item0: 6.5, item1: 7, item2: 7.5 } }] };

/**
 * Opens a scenes page and returns a probe that renders t and reads values back. @param {string} file
 * @returns {Promise<(t: number, read: string) => Promise<any>>}
 */
async function open(file) {
  if (!browser) throw new Error("no browser");
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.addInitScript(`window.TIMELINE = ${JSON.stringify(TIMELINE)};`);
  await p.goto(`file://${file}`);
  await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
  return (t, read) => p.evaluate(([tt, r]) => { /** @type {any} */ (window).renderAt(tt); return (0, eval)(r); }, /** @type {[number, string]} */ ([t, read]));
}

const DASH = "parseFloat(getComputedStyle(document.querySelector('#arrow path')).strokeDashoffset)";
const CLIP = "getComputedStyle(document.getElementById('label')).clipPath";

test("draw strokes the path from nothing to whole over its duration", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const probe = await open(await page({ ...sample, lines }));
  assert.equal(await probe(3.9, DASH), 1, "hidden before the cue");
  const mid = await probe(4.25, DASH);
  assert.ok(mid > 0.05 && mid < 0.95, `half way the offset is ${mid}`);
  assert.equal(await probe(4.6, DASH), 0, "whole after the cue plus its duration");
  assert.equal(await probe(3.9, "getComputedStyle(document.querySelector('#arrow path')).opacity"), "0", "a round cap would show a dot before the cue");
});

test("write reveals the label from the left over its duration", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const probe = await open(await page({ ...sample, lines }));
  const right = async (/** @type {number} */ tt) => Number(/inset\([^ ]+ ([-\d.]+)%/.exec(await probe(tt, CLIP))?.[1]);
  assert.equal(await right(4.4), 100, "nothing shows before its delay");
  const mid = await right(4.7);
  assert.ok(mid > 5 && mid < 95, `half way the right inset is ${mid}%`);
  assert.equal(await probe(5.0, CLIP), "none", "fully written once done");
  assert.match(await probe(5, "getComputedStyle(document.getElementById('label')).fontFamily"), /Hand/);
});

test("blur pushes the outgoing scene through and pulls the next into focus; fade never blurs", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const s = (/** @type {number} */ i) => `getComputedStyle(document.querySelectorAll('#stage > section.scene')[${i}]).filter`;
  const blurPx = (/** @type {string} */ f) => (f === "none" ? 0 : Number(/blur\(([\d.]+)px\)/.exec(f)?.[1]));
  const blur = await open(await page({ ...sample, lines, theme: { transition: "blur" } }));
  assert.equal(blurPx(await blur(4.5, s(1))), 0, "sharp while held");
  assert.ok(blurPx(await blur(6.05, s(1))) > 2, "the outgoing scene blurs");
  assert.ok(blurPx(await blur(6.1, s(2))) > 2, "the incoming scene starts blurred");
  assert.equal(blurPx(await blur(6.6, s(2))), 0, "and comes into focus");
  const scale = (/** @type {string} */ m) => Number(/matrix\(([\d.]+)/.exec(m)?.[1]);
  const tf = (/** @type {number} */ i) => `getComputedStyle(document.querySelectorAll('#stage > section.scene')[${i}]).transform`;
  assert.ok(scale(await blur(6.1, tf(1))) > scale(await blur(5.5, tf(1))) + 0.03, "the outgoing scene grows toward the camera");
  const fade = await open(await page({ ...sample, lines }));
  for (const tt of [5.95, 6.05, 6.1, 6.3]) for (const i of [1, 2]) assert.equal(await fade(tt, s(i)), "none", `fade blurred scene ${i} at ${tt}`);
});
