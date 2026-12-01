// @ts-check
/**
 * theme.backdrop: "none" (default) writes today's page; "space" adds a Three.js layer that moves on each scene
 * start and pulses on each cue word, still a pure function of time.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import capture from "../dist/capture.js";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import timeline from "../dist/timeline.js";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-backdrop-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const FILES = ["three.module.js", "three.core.js", "beat.mjs", "backdrop.mjs"];

let n = 0;
/** Writes a spec with the sample logo into its own folder and returns the short.json path. @param {unknown} theme */
function write(theme) {
  const folder = join(dir, `spec-${n++}`);
  mkdirSync(folder);
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify(theme === undefined ? sample : { ...sample, theme }));
  return file;
}
/** Writes the scenes page for a theme and returns its folder. @param {unknown} theme */
async function page(theme) {
  const out = join(dir, `scenes-${n++}`);
  await scenes.writeScenes(spec.loadSpec(write(theme)), out, engine);
  return out;
}

// Validation and the scenes page

test("rejects an unknown theme.backdrop value, naming the allowed values", () => {
  assert.throws(() => spec.loadSpec(write({ backdrop: "wobble" })), /short\.json theme\.backdrop: must be one of none, space, calm/);
});

test("backdrop unset and none write the same page as today, with no three files", async () => {
  const unset = await page(undefined), none = await page({ backdrop: "none" });
  assert.equal(readFileSync(join(none, "scenes.html"), "utf8"), readFileSync(join(unset, "scenes.html"), "utf8"));
  for (const d of [unset, none]) for (const f of FILES) assert.equal(existsSync(join(d, f)), false, `${f} copied without a backdrop`);
  assert.doesNotMatch(readFileSync(join(none, "scenes.html"), "utf8"), /backdrop\.mjs/);
});

test("backdrop space copies three and the backdrop modules and loads the module", async () => {
  const d = await page({ backdrop: "space" });
  for (const f of FILES) assert.ok(existsSync(join(d, f)), `${f} missing`);
  assert.match(readFileSync(join(d, "scenes.html"), "utf8"), /<script type="module" src="backdrop\.mjs"><\/script>/);
});

test("backdrop calm copies the same files and tags the stage calm, not space", async () => {
  const d = await page({ backdrop: "calm" }), html = readFileSync(join(d, "scenes.html"), "utf8");
  for (const f of FILES) assert.ok(existsSync(join(d, f)), `${f} missing`);
  assert.match(html, /<div id="stage"[^>]* data-backdrop="calm"/);
  assert.match(readFileSync(join(await page({ backdrop: "space" }), "scenes.html"), "utf8"), /<div id="stage"[^>]* data-backdrop="space"/);
});

test("switching from calm back to none removes the backdrop files", async () => {
  const out = join(dir, "reused-calm");
  await scenes.writeScenes(spec.loadSpec(write({ backdrop: "calm" })), out, engine);
  await scenes.writeScenes(spec.loadSpec(write({ backdrop: "none" })), out, engine);
  for (const f of FILES) assert.equal(existsSync(join(out, f)), false, `stale ${f} left behind`);
});

test("switching back to none in the same build folder removes the backdrop files", async () => {
  const out = join(dir, "reused");
  await scenes.writeScenes(spec.loadSpec(write({ backdrop: "space" })), out, engine);
  await scenes.writeScenes(spec.loadSpec(write({ backdrop: "none" })), out, engine);
  for (const f of FILES) assert.equal(existsSync(join(out, f)), false, `stale ${f} left behind`);
});

// Beat math

const beat = await import("../browser/beat.mjs").catch(() => null);
/** Three scenes; cues at 1.0, 4.0 and 4.2. */
const TL = { scenes: [{ start: 0, end: 3, cues: { line: 0.2, a: 1 } }, { start: 3, end: 6, cues: { line: 3.2, b: 4, c: 4.2 } }, { start: 6, end: 9, cues: { line: 6.2 } }] };

test("sceneAt returns the last scene whose start is at or before t", () => {
  assert.ok(beat, "browser/beat.mjs missing");
  assert.deepEqual([0, 2.99, 3, 5, 6, 50].map((t) => beat.sceneAt(TL, t)), [0, 0, 1, 1, 2, 2]);
});

test("move eases from the previous scene to the next around each start", () => {
  assert.ok(beat, "browser/beat.mjs missing");
  for (const t of [0, 1, 2.6]) assert.equal(beat.move(TL, t), 1, `scene 0 holds at t=${t}`);
  assert.ok(beat.move(TL, 2.9) < 0.5, "0.1 s before scene 1 the camera is already leaving scene 0");
  assert.equal(beat.move(TL, 6 - 0.36), 1, "before leaving, the previous scene is fully arrived");
  assert.equal(beat.move(TL, 6 + 0.55), 1);
  const mid = beat.move(TL, 6.1);
  assert.ok(mid > 0 && mid < 1, `mid-move is ${mid}`);
  assert.ok(beat.move(TL, 5.66) < 0.01, "the move starts 0.35 s before the scene");
});

test("pulse kicks on each cue, decays within 1.5 s and caps stacked cues", () => {
  assert.ok(beat, "browser/beat.mjs missing");
  const cues = beat.cueTimes(TL);
  assert.deepEqual(cues, [1, 4, 4.2], "line cues are not pulses");
  assert.equal(beat.pulse(cues, 0.99), 0);
  assert.ok(beat.pulse(cues, 1) > 0.9);
  assert.ok(beat.pulse(cues, 2.5) < 0.05);
  assert.ok(beat.pulse([5, 5, 5, 5], 5) <= 1.4);
});

// Browser

let unavailable = "";
before(async () => {
  try { await (await launchBrowser()).close(); } catch (error) { unavailable = `Browser prerequisite: ${String(error).split("\n")[0]}`; }
});

/** Renders one still with the CLI and returns its bytes. @param {string} file @param {number} t */
function still(file, t) {
  const run = spawnSync(process.execPath, ["dist/cli.js", "stills", file, "--at", t.toFixed(2)], { cwd: engine, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  return readFileSync(run.stdout.trim().split("\n")[0] ?? "");
}
const sha = (/** @type {Buffer} */ b) => createHash("sha1").update(b).digest("hex");

test("space draws a deterministic layer that differs from none just after a cue", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const est = timeline.estimateWords(sample);
  const tl = timeline.buildTimeline(sample, est.words, est.seconds);
  const at = (tl.scenes[1]?.cues["item1"] ?? 0) + 0.1;
  const space = write({ backdrop: "space" }), none = write(undefined);
  const a = still(space, at), b = still(space, at);
  assert.equal(sha(a), sha(b), "the same t rendered twice must match");
  assert.notEqual(sha(a), sha(still(none, at)), "space must change the frame");
});

test("calm is deterministic and differs from both none and space just after a cue", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const est = timeline.estimateWords(sample);
  const tl = timeline.buildTimeline(sample, est.words, est.seconds);
  const at = (tl.scenes[1]?.cues["item1"] ?? 0) + 0.1;
  const calm = write({ backdrop: "calm" });
  const a = still(calm, at), b = still(calm, at);
  assert.equal(sha(a), sha(b), "the same t rendered twice must match");
  assert.notEqual(sha(a), sha(still(write(undefined), at)), "calm must change the frame");
  assert.notEqual(sha(a), sha(still(write({ backdrop: "space" }), at)), "calm must look different from space");
});

test("a backdrop that cannot start fails fast, naming the backdrop", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const loaded = spec.loadSpec(write({ backdrop: "space" }));
  const out = join(dir, "broken");
  const html = await scenes.writeScenes(loaded, out, engine);
  unlinkSync(join(out, "three.core.js"));
  const est = timeline.estimateWords(loaded.spec);
  const tl = timeline.buildTimeline(loaded.spec, est.words, est.seconds);
  const t0 = Date.now();
  await assert.rejects(capture.renderStills(html, tl, { width: 1080, height: 1920 }, out, [1]), /backdrop/i);
  assert.ok(Date.now() - t0 < 5000, `took ${Date.now() - t0} ms`);
});
