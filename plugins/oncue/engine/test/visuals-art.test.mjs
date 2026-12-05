// @ts-check
/**
 * The art lane: art-beat.mjs places a local image as a full-frame background behind a hook or cta beat's own text.
 * The script never generates anything (generation spends credits and belongs to the model), so these tests feed it
 * images made here. They pin the size cap that protects short.json and the carry-over of the beat's cue words.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import timeline from "../dist/timeline.js";
import capture from "../dist/capture.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const script = fileURLToPath(new URL("../../skills/visuals/scripts/art-beat.mjs", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const SAMPLE = fileURLToPath(new URL("short.json", example));
const sample = JSON.parse(readFileSync(SAMPLE, "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-art-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** @param {string[]} args */
const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: engine, encoding: "utf8" });

/** A smooth gradient: compresses well, like most generated art once re-encoded. @param {number} w @param {number} h */
const gradient = (w, h) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><radialGradient id="g"><stop offset="0" stop-color="#f4a261"/><stop offset="1" stop-color="#264653"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`)).png().toBuffer();
/** Noise that no JPEG setting can squeeze under the cap. @param {number} w @param {number} h */
const noise = (w, h) => sharp({ create: { width: w, height: h, channels: 3, background: "#808080", noise: { type: "gaussian", mean: 128, sigma: 70 } } }).png().toBuffer();

const png = join(dir, "art.png"), small = join(dir, "small.png"), loud = join(dir, "noise.png");
before(async () => {
  writeFileSync(png, await gradient(2400, 1350));
  writeFileSync(small, await gradient(800, 450));
  writeFileSync(loud, await noise(2400, 1350));
});

/** Prints the scene for a sample beat (1-based). @param {number} beat @param {string} image */
function scene(beat, image) {
  const r = run(SAMPLE, String(beat), image);
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}
/** The decoded picture inside a scene's css. @param {{ css: string }} sc */
function embedded(sc) {
  const uris = [...sc.css.matchAll(/url\((data:image\/jpeg;base64,([A-Za-z0-9+/=]+))\)/g)];
  assert.equal(uris.length, 1, "exactly one embedded jpeg");
  return { uri: uris[0]?.[1] ?? "", bytes: Buffer.from(uris[0]?.[2] ?? "", "base64") };
}

// Structure: no browser needed

test("a hook beat becomes an html beat over one embedded jpeg, at most 1600 px and under 150 KB", async () => {
  const sc = scene(1, png);
  assert.equal(sc.kind, "html");
  const { uri, bytes } = embedded(sc);
  assert.ok(uri.length < 150 * 1024, `data URI is ${uri.length} bytes`);
  const meta = await sharp(bytes).metadata();
  assert.equal(meta.format, "jpeg");
  assert.equal(Math.max(meta.width ?? 0, meta.height ?? 0), 1600, "a 2400 px source is scaled down to 1600");
});

test("a small source is not enlarged", async () => {
  const meta = await sharp(embedded(scene(1, small)).bytes).metadata();
  assert.equal(meta.width, 800);
});

test("the beat's own words and cues carry over; points keep the text for the deck", () => {
  const hook = sample.lines[0].scene, sc = scene(1, png);
  assert.deepEqual(sc.cues["headline"], hook.headlineCue);
  assert.deepEqual(sc.cues["sub"], hook.subCue);
  assert.match(sc.html, /data-cue="headline"/);
  assert.match(sc.html, /data-cue="sub"/);
  assert.deepEqual(sc.points, ["Explainer videos, no editor needed.", "OnCue · a plugin for Claude"]);
  assert.match(sc.html, /no editor needed/);
});

test("a cta beat also keeps its pill and follow line", () => {
  const cta = sample.lines[8].scene, sc = scene(9, png);
  assert.equal(sc.cues["pill"].word, cta.pill.cue.word);
  assert.equal(sc.cues["follow"].word, cta.followCue.word);
  assert.deepEqual(sc.points, ["Try OnCue.", "Open source plugin for Claude", "shawn-sandy/oncue", "Follow for more tools like this"]);
});

test("every class is ocx- and the picture layer fades in", () => {
  const sc = scene(1, png);
  const classes = [...sc.html.matchAll(/class="([^"]*)"/g)].flatMap((m) => (m[1] ?? "").split(/\s+/)).filter(Boolean);
  for (const c of classes) assert.match(c, /^ocx-/, `class ${c}`);
  assert.match(sc.html, /class="ocx-art"[^>]*data-fx="fade"/);
});

test("the {accent} mark in the headline becomes the accent span", () => {
  assert.match(scene(1, png).html, /<h1[^>]*>[^<]*<span class="ocx-hi">[^<]+<\/span>/);
});

test("a file that is not an image fails with a plain message, not a stack trace", () => {
  const bad = join(dir, "bad.png");
  writeFileSync(bad, "not an image");
  const r = run(SAMPLE, "1", bad);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^art-beat: /);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
});

test("a list beat is refused, naming the beats that take art", () => {
  const r = run(SAMPLE, "2", png);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /hook, cta/);
});

test("a picture that cannot get under 150 KB is refused with its measured size", () => {
  const r = run(SAMPLE, "1", loud);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /150 KB/);
  assert.match(r.stderr, /\d+ KB/);
  assert.equal(r.stdout, "", "nothing is printed for a refused picture");
});

test("a missing image fails clearly", () => {
  const r = run(SAMPLE, "1", join(dir, "nope.png"));
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /nope\.png/);
});

test("--write replaces only that beat's scene, keeps every vo, and check accepts it", () => {
  const folder = join(dir, "write");
  mkdirSync(folder);
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify(sample));
  const r = run(file, "1", png, "--write");
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(out.lines[0].scene.kind, "html");
  assert.deepEqual(out.lines.map((/** @type {any} */ l) => l.vo), sample.lines.map((/** @type {any} */ l) => l.vo));
  assert.deepEqual(out.lines.slice(1), sample.lines.slice(1));
  const check = spawnSync(process.execPath, ["dist/cli.js", "check", file], { cwd: engine, encoding: "utf8" });
  assert.equal(check.status, 0, check.stdout + check.stderr);
});

// Browser

let browser = /** @type {import("playwright").Browser | undefined} */ (undefined);
let unavailable = "";
before(async () => { try { browser = await (await import("playwright")).chromium.launch(capture.launchOptions()); } catch (e) { unavailable = `Chromium can't launch: ${String(e).split("\n")[0]}`; } });
after(async () => { await browser?.close(); });

/** A copy of the sample with beat 1 turned into art, in a folder of its own. @param {{ width: number, height: number }} [format] */
function artCopy(format) {
  const folder = mkdtempSync(join(dir, "a-"));
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify(format ? { ...sample, format } : sample));
  const r = run(file, "1", png, "--write");
  assert.equal(r.status, 0, r.stderr);
  return file;
}

for (const [name, format] of [["portrait", undefined], ["landscape", { width: 1920, height: 1080 }]]) {
  test(`${name}: the art covers the whole frame with no letterbox, and the headline sits on it`, async (t) => {
    if (unavailable || !browser) return t.skip(unavailable);
    const file = artCopy(format);
    const loaded = spec.loadSpec(file);
    const est = timeline.estimateWords(loaded.spec);
    const tl = timeline.buildTimeline(loaded.spec, est.words, est.seconds);
    const out = await scenes.writeScenes(loaded, join(dirname(file), "out"), engine);
    const w = loaded.spec.format.width, h = loaded.spec.format.height;
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    await p.addInitScript(`window.TIMELINE = ${JSON.stringify(tl)};`);
    await p.goto(`file://${out}`);
    await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
    const sc = tl.scenes[0];
    assert.ok(sc);
    const t1 = Math.min(sc.end - 0.2, (sc.cues["sub"] ?? 3) + 1);
    const got = await p.evaluate((tt) => {
      /** @type {any} */ (window).renderAt(tt);
      const art = /** @type {HTMLElement} */ (document.querySelector("section.scene .ocx-art"));
      const head = /** @type {HTMLElement} */ (document.querySelector("section.scene .ocx-head"));
      const hr = head.getBoundingClientRect();
      return { box: [art.offsetLeft, art.offsetTop, art.offsetWidth, art.offsetHeight], size: getComputedStyle(art).backgroundSize, opacity: getComputedStyle(art).opacity, inside: hr.left >= 0 && hr.right <= innerWidth && hr.top >= 0 && hr.bottom <= innerHeight };
    }, t1);
    await p.close();
    assert.deepEqual(got.box, [0, 0, w, h]);
    assert.equal(got.size, "cover");
    assert.equal(Number(got.opacity), 1, "the art has faded in");
    assert.ok(got.inside, "the headline is inside the frame");
  });

  test(`${name}: no shrink warning`, (t) => {
    if (unavailable) return t.skip(unavailable);
    const r = spawnSync(process.execPath, ["dist/cli.js", "stills", artCopy(format), "--at", "2"], { cwd: engine, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout + r.stderr, /shrunk to/);
  });
}
