// @ts-check
/**
 * The visuals plan's objective: both lanes on one real storyboard. Diagram beats 5 and 7 and art on beat 1 must pass
 * `check`, become html beats, and leave every word of narration byte for byte as it was.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const engine = fileURLToPath(new URL("..", import.meta.url));
const scripts = new URL("../../skills/visuals/scripts/", import.meta.url);
const example = new URL("../examples/sample/", import.meta.url);
const original = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-lanes-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** @param {string} bin @param {string[]} args */
const node = (bin, args) => spawnSync(process.execPath, [bin, ...args], { cwd: engine, encoding: "utf8" });

test("diagram on beats 5 and 7 and art on beat 1 pass check with every vo unchanged", async () => {
  copyFileSync(new URL("logo.png", example), join(dir, "logo.png"));
  const file = join(dir, "short.json"), art = join(dir, "art.png");
  writeFileSync(file, JSON.stringify(original));
  writeFileSync(art, await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#264653" } }).png().toBuffer());
  for (const [script, args] of [["diagram.mjs", ["5"]], ["diagram.mjs", ["7"]], ["art-beat.mjs", ["1", art]]]) {
    const r = node(fileURLToPath(new URL(String(script), scripts)), [file, .../** @type {string[]} */ (args), "--write"]);
    assert.equal(r.status, 0, `${script} ${args}: ${r.stderr}`);
  }
  const check = node("dist/cli.js", ["check", file]);
  assert.equal(check.status, 0, check.stdout + check.stderr);
  const out = JSON.parse(readFileSync(file, "utf8"));
  assert.deepEqual(out.lines.map((/** @type {any} */ l) => l.vo), original.lines.map((/** @type {any} */ l) => l.vo));
  assert.deepEqual([0, 4, 6].map((i) => out.lines[i].scene.kind), ["html", "html", "html"]);
  assert.deepEqual([1, 2, 3, 5, 7, 8].map((i) => out.lines[i].scene), [1, 2, 3, 5, 7, 8].map((i) => original.lines[i].scene), "other beats are untouched");
});

// Three.js effects on the lanes' beats (theme.transition "3d", theme.backdrop "drift")

import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import capture from "../dist/capture.js";
import timeline from "../dist/timeline.js";

/** Why a WebGL browser cannot launch, or "". */
async function noBrowser() {
  try { const b = await (await import("playwright")).chromium.launch(capture.launchOptions(process.env, true)); await b.close(); return ""; }
  catch (e) { return `Chromium can't launch: ${String(e).split("\n")[0]}`; }
}

/** Both lanes on the sample, with a theme, in its own folder; returns the short.json path. @param {object | undefined} theme @param {string} art */
function themed(theme, art) {
  const folder = mkdtempSync(join(dir, "t-"));
  mkdirSync(folder, { recursive: true });
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify(theme ? { ...original, theme } : original));
  for (const [script, args] of [["diagram.mjs", ["7"]], ["art-beat.mjs", ["1", art]]]) {
    const r = node(fileURLToPath(new URL(String(script), scripts)), [file, .../** @type {string[]} */ (args), "--write"]);
    assert.equal(r.status, 0, r.stderr);
  }
  return file;
}
/** Hash of one still. @param {string} file @param {number} t */
function still(file, t) {
  const r = node("dist/cli.js", ["stills", file, "--at", t.toFixed(2)]);
  assert.equal(r.status, 0, r.stderr);
  return createHash("sha1").update(readFileSync(r.stdout.trim().split("\n")[0] ?? "")).digest("hex");
}

test("3d tips the diagram's rows in and drift moves behind its cards; art covers the backdrop on its own beat", async (t) => {
  const unavailable = await noBrowser();
  if (unavailable) return t.skip(unavailable);
  const art = join(dir, "art2.png");
  writeFileSync(art, await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#264653" } }).png().toBuffer());
  const plain = themed(undefined, art), deep = themed({ transition: "3d" }, art), drift = themed({ backdrop: "drift" }, art);
  const est = timeline.estimateWords(original), tl = timeline.buildTimeline(original, est.words, est.seconds);
  const mid = (tl.scenes[6]?.cues["tile1"] ?? 0) + 0.12; // a row is mid-entrance
  assert.notEqual(still(deep, mid), still(plain, mid), "3d changes how a diagram row enters");
  assert.notEqual(still(drift, mid), still(plain, mid), "drift shows behind the diagram");
  const hook = (tl.scenes[0]?.cues["sub"] ?? 2) + 1;
  assert.equal(still(drift, hook), still(plain, hook), "an art beat is opaque, so the backdrop does not show on it");
});
