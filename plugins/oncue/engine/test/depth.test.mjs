// @ts-check
/**
 * 3D effects on the cards themselves, and a quiet 3D background:
 * - theme.transition "3d" swings each scene in on a hinge in depth and tips its cards up into place
 * - theme.backdrop "drift" is a sparse field of points turning slowly, with no camera travel, pulse or card tilt
 * Every frame stays a pure function of t.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import timeline from "../dist/timeline.js";
import capture from "../dist/capture.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-depth-"));
after(() => rmSync(dir, { recursive: true, force: true }));

let n = 0;
/** Writes the sample with a theme into its own folder and returns the short.json path. @param {unknown} theme */
function write(theme) {
  const folder = join(dir, `spec-${n++}`);
  mkdirSync(folder);
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify(theme === undefined ? sample : { ...sample, theme }));
  return file;
}
/** Writes the scenes page for a theme and returns its path. @param {unknown} theme */
const page = async (theme) => scenes.writeScenes(spec.loadSpec(write(theme)), join(dir, `out-${n++}`), engine);

// Validation and the page

test("theme.transition takes 3d and theme.backdrop takes drift; errors name them", () => {
  assert.doesNotThrow(() => spec.loadSpec(write({ transition: "3d", backdrop: "drift" })));
  assert.throws(() => spec.loadSpec(write({ transition: "spin" })), /theme\.transition: must be one of fade, blur, 3d/);
  assert.throws(() => spec.loadSpec(write({ backdrop: "wobble" })), /theme\.backdrop: must be one of none, space, calm, drift/);
});

test("3d and drift tag the stage, and drift ships the backdrop files", async () => {
  const file = await page({ transition: "3d", backdrop: "drift" }), html = readFileSync(file, "utf8");
  assert.match(html, /<div id="stage"[^>]* data-backdrop="drift"/);
  assert.match(html, /<div id="stage"[^>]* data-transition="3d"/);
  for (const f of ["three.module.js", "three.core.js", "beat.mjs", "backdrop.mjs"]) assert.ok(existsSync(join(file, "..", f)), `${f} missing`);
});

// Browser

let browser = /** @type {import("playwright").Browser | undefined} */ (undefined);
let unavailable = "";
// With the WebGL flags, as capture uses for a backdrop: three's modules load from file:// only with file access.
before(async () => { try { browser = await (await import("playwright")).chromium.launch(capture.launchOptions(process.env, true)); } catch (e) { unavailable = `Chromium can't launch: ${String(e).split("\n")[0]}`; } });
after(async () => { await browser?.close(); });

/** Scene 1 (the list) runs 3 to 6 s and its first item enters on "item0" at 4 s. */
const TIMELINE = { lead: 0, duration: 9, scenes: sample.lines.map((/** @type {unknown} */ _, /** @type {number} */ i) => ({
  start: i * 3, end: i * 3 + 3, cues: { line: i * 3 + 0.1, headline: 0.1, sub: 1, item0: 4, item1: 4.5, item2: 5, card: 7, meta: 7.2, row0: 7.4, row1: 7.6, row2: 7.8, tags: 8,
    turn0: 10, turn1: 10.4, turn2: 10.8, turn3: 11.2, step0: 13, step1: 13.4, step2: 13.8, result: 14, tile0: 16, tile1: 16.2, tile2: 16.4, tile3: 16.6, tile4: 16.8, tile5: 17,
    media: 19, moment0: 19.2, moment1: 19.4, moment2: 19.6, image: 22, caption: 22.2, pill: 25, follow: 25.2 },
})) };

/** Opens a scenes page and returns a probe that renders t and reads a value back. @param {string} file */
async function open(file) {
  if (!browser) throw new Error("no browser");
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.addInitScript(`window.TIMELINE = ${JSON.stringify(TIMELINE)};`);
  await p.goto(`file://${file}`);
  await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
  const bootError = await p.evaluate(() => /** @type {any} */ (window).bootError);
  if (bootError) throw new Error(bootError);
  return (/** @type {number} */ t, /** @type {string} */ read) =>
    p.evaluate(([tt, r]) => { /** @type {any} */ (window).renderAt(tt); return (0, eval)(r); }, /** @type {[number, string]} */ ([t, read]));
}

/** The first list card in scene 1: it slides in on cue item0. */
const CARD = "document.querySelectorAll('#stage > section.scene')[1].querySelector('[data-cue=\"item0\"]')";
const SCENE = (/** @type {number} */ i) => `getComputedStyle(document.querySelectorAll('#stage > section.scene')[${i}]).transform`;
const is3d = (/** @type {string} */ m) => m.startsWith("matrix3d(");

test("3d tips a card up into place: a 3D matrix mid-entrance, flat once settled; fade stays flat", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const tf = `${CARD} && getComputedStyle(${CARD}).transform`;
  const deep = await open(await page({ transition: "3d" }));
  const mid = await deep(4.12, tf);
  assert.ok(typeof mid === "string" && is3d(mid), `mid-entrance the card is ${mid}`);
  assert.ok(!is3d(await deep(5.9, tf)), "a settled card is flat");
  const flat = await open(await page(undefined));
  assert.ok(!is3d(await flat(4.12, tf)), "fade never tips a card");
});

test("3d swings the incoming scene in on a hinge and settles it flat", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const deep = await open(await page({ transition: "3d" }));
  // A rotateY puts its sine in the third entry of a matrix3d; a 2D matrix has no turn at all.
  const turn = (/** @type {string} */ m) => (is3d(m) ? Math.abs(Number(m.slice(9).split(",")[2])) : 0);
  assert.ok(turn(await deep(3.1, SCENE(1))) > 0.05, "the incoming scene is turned on its hinge");
  assert.ok(turn(await deep(3.05, SCENE(0))) > 0.05, "the outgoing scene is turned on its hinge");
  assert.ok(turn(await deep(4.5, SCENE(1))) < 1e-3, "a held scene faces the camera");
  const flat = await open(await page(undefined));
  assert.equal(turn(await flat(3.1, SCENE(1))), 0, "fade never turns a scene");
});

/** Renders one still with the CLI and returns its bytes. @param {string} file @param {number} t */
function still(file, t) {
  const run = spawnSync(process.execPath, ["dist/cli.js", "stills", file, "--at", t.toFixed(2)], { cwd: engine, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  return readFileSync(run.stdout.trim().split("\n")[0] ?? "");
}
const sha = (/** @type {Buffer} */ b) => createHash("sha1").update(b).digest("hex");

test("drift draws a deterministic layer that differs from none and from calm", (t) => {
  if (unavailable) return t.skip(unavailable);
  const est = timeline.estimateWords(sample);
  const tl = timeline.buildTimeline(sample, est.words, est.seconds);
  const at = (tl.scenes[1]?.cues["item1"] ?? 0) + 0.1;
  const drift = write({ backdrop: "drift" });
  const a = still(drift, at);
  assert.equal(sha(a), sha(still(drift, at)), "the same t rendered twice must match");
  assert.notEqual(sha(a), sha(still(write(undefined), at)), "drift must change the frame");
  assert.notEqual(sha(a), sha(still(write({ backdrop: "calm" }), at)), "drift must look different from calm");
});

test("drift keeps turning while a scene holds: its canvas changes with t and only with t", async (t) => {
  if (unavailable) return t.skip(unavailable);
  // The backdrop canvas holds only the field, so cards, progress bar and push-in cannot change it. Scene 1 holds
  // from 3 to 6 s in TIMELINE; drift has no cue pulse, so only its own turn moves it between 4.2 and 5.4 s.
  const probe = await open(await page({ backdrop: "drift" }));
  const field = "document.getElementById('backdrop').toDataURL()";
  const a = await probe(4.2, field);
  assert.equal(await probe(4.2, field), a, "the same t draws the same field");
  assert.notEqual(await probe(5.4, field), a, "the field must turn between two moments of one held scene");
});

test("drift leaves the cards untilted: no camera tilt is appended to a held scene", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const probe = await open(await page({ backdrop: "drift" }));
  assert.doesNotMatch(await probe(4.5, "document.querySelectorAll('#stage > section.scene')[1].style.transform"), /rotateY/);
  const calm = await open(await page({ backdrop: "calm" }));
  assert.match(await calm(4.5, "document.querySelectorAll('#stage > section.scene')[1].style.transform"), /rotateY/, "calm still tilts, so the probe can see a tilt");
});
