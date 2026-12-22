// @ts-check
/**
 * The clip scene kind: an MP4 fills the frame and plays behind the words.
 * - loadSpec and checkClips name the field for a missing, unreadable or wrong file
 * - title, caption, cards and html sit over the clip, each with its cue
 * - the frames captured at three times match the source clip's frames, a short clip holds its last one, a long one
 *   is cut off, and two capture pages draw the same picture for the same time
 * - the deck covers the slide with the clip's last frame and the words over it
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import sharp from "sharp";
import capture from "../dist/capture.js";
import clips from "../dist/clips.js";
import cues from "../dist/cues.js";
import deck from "../dist/deck.js";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-clip-"));
after(() => rmSync(dir, { recursive: true, force: true }));
copyFileSync(new URL("logo.png", example), join(dir, "logo.png"));

/** A clip whose whole frame is one grey that says which second it is in: 40, 100, 160, 220. @param {string} name @param {number} seconds */
function makeClip(name, seconds) {
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=black:size=640x360:rate=30:duration=${seconds}`,
    "-vf", "format=gray,geq=lum='40+60*mod(floor(T),4)'", "-pix_fmt", "yuv420p", join(dir, name)]);
}
makeClip("long.mp4", 4);
makeClip("short.mp4", 2);
writeFileSync(join(dir, "broken.mp4"), "not a video");

const ALT = "Grey bars";
/** @param {Record<string, unknown>} [scene] */
const clip = (scene = {}) => ({ kind: "clip", src: "long.mp4", alt: ALT, ...scene });
const words = { kicker: "Inside", title: "One {moving} part", caption: "It turns.", cards: [{ icon: "FiBox", title: "Case", desc: "Holds it" }, { title: "Board", cue: { word: "board" } }] };
const lines = [
  sample.lines[0],
  { vo: "The case opens and the board slides out.", scene: clip({ ...words }) },
  { vo: "Then the lid closes again.", scene: clip({ src: "short.mp4", html: "<p data-cue='lid'>Closed</p>", cues: { lid: { word: "lid" } }, shade: false }) },
];

let n = 0;
/** @param {Record<string, any>} short */
function load(short) {
  const file = join(dir, `spec-${n++}.json`);
  writeFileSync(file, JSON.stringify({ ...sample, ...short }));
  return spec.loadSpec(file);
}
/** @param {Record<string, unknown>} scene */
const one = (scene) => load({ lines: [sample.lines[0], { vo: "The case opens.", scene: clip(scene) }] });

test("a clip beat loads, and a bad one is rejected naming its field", () => {
  assert.doesNotThrow(() => clips.checkClips(load({ lines })));
  assert.throws(() => one({ src: undefined }), /lines\[1\]\.scene\.src: must be a non-empty string/);
  assert.throws(() => one({ alt: "" }), /lines\[1\]\.scene\.alt: must be a non-empty string/);
  assert.throws(() => one({ src: "missing.mp4" }), /lines\[1\]\.scene\.src: file not found/);
  assert.throws(() => one({ src: "logo.png" }), /lines\[1\]\.scene\.src: must be an MP4/);
  assert.throws(() => clips.checkClips(one({ src: "broken.mp4" })), /lines\[1\]\.scene\.src: cannot be read as a video/);
  assert.throws(() => one({ cards: new Array(5).fill({ title: "x" }) }), /lines\[1\]\.scene\.cards: takes at most 4/);
  assert.throws(() => one({ cards: [{}] }), /lines\[1\]\.scene\.cards\[0\]\.title: must be a non-empty string/);
  assert.throws(() => one({ html: "<p>x</p>", cards: [{ title: "x" }] }), /lines\[1\]\.scene\.cards: replaces html/);
  assert.throws(() => one({ css: "p{color:red}" }), /lines\[1\]\.scene\.html: is required/);
  assert.throws(() => one({ html: "<script>x</script>" }), /lines\[1\]\.scene/);
  assert.throws(() => one({ html: "<p data-cue='title'>x</p>", cues: { title: { word: "case" } } }), /lines\[1\]\.scene\.cues\.title: is a reserved/);
  assert.throws(() => one({ shade: "yes" }), /lines\[1\]\.scene\.shade: must be true or false/);
});

test("a clip beat takes cue slots only for what it shows", () => {
  const ids = (/** @type {any} */ scene) => cues.slots(scene).map((/** @type {{ id: string }} */ x) => x.id);
  assert.deepEqual(ids(clip(words)), ["title", "card0", "card1", "caption"]);
  assert.deepEqual(ids(clip({ startCue: { word: "case" } })), ["clip"]);
});

test("the scenes page puts the words, cards and html over the clip, with no brand row", async () => {
  const html = readFileSync(await scenes.writeScenes(load({ lines }), join(dir, "page"), engine), "utf8");
  const [, second = "", third = ""] = html.split("<section").slice(1);
  assert.match(second, /data-clip="2"/);
  assert.match(second, /class="clip-shade"/);
  for (const id of ["title", "card0", "card1", "caption"]) assert.match(second, new RegExp(`data-cue="${id}"`));
  assert.match(third, /class="free clip-free free-3"><p data-cue="lid">Closed/);
  assert.doesNotMatch(third, /clip-shade/);
  for (const s of [second, third]) assert.doesNotMatch(s, /class="brand"/);
});

for (const [w, h] of [[1080, 1920], [1920, 1080]]) {
  test(`${w}×${h}: the deck shows the clip's last frame with the words over it`, async () => {
    const out = join(dir, `deck-${w}.pptx`);
    await deck.writeDeck(load({ format: { width: w, height: h }, lines }), out);
    const zip = await JSZip.loadAsync(readFileSync(out));
    const xml = (await zip.file("ppt/slides/slide2.xml")?.async("string")) ?? "";
    assert.ok(xml.includes(`descr="${ALT}"`));
    for (const text of ["moving", "Holds it", "Board", "It turns."]) assert.ok(xml.includes(text), `slide has no "${text}"`);
    // long.mp4 ends in its fourth second, grey 220; the middle of the slide picture is above the words.
    const media = Object.keys(zip.files).filter((f) => /^ppt\/media\/.*\.jpe?g$/i.test(f));
    const means = await Promise.all(media.map(async (f) => (await sharp(await /** @type {any} */ (zip.file(f)).async("nodebuffer")).stats()).channels[0]?.mean ?? 0));
    assert.ok(means.some((m) => Math.abs(m - 220) < 6), `frame greys ${means.map(Math.round)}`);
  });
}

// Browser
let browser = /** @type {import("playwright").Browser | undefined} */ (undefined);
let unavailable = "";
before(async () => { try { browser = await capture.launchBrowser(); } catch (e) { unavailable = `Chromium can't launch: ${String(e).split("\n")[0]}`; } });
after(async () => { await browser?.close(); });

test("frames follow the clip, a short clip holds its last one, and every page draws the same picture", async (t) => {
  const b = browser;
  if (!b) return t.skip(unavailable);
  // Beat 2 runs 2 to 8 s (longer than its 4 s clip would fill exactly), beat 3 runs 8 to 13 s on a 2 s clip.
  const timeline = { lead: 0, tail: 0, duration: 13, warnings: [], scenes: [
    { start: 0, end: 2, cues: { line: 0.1, headline: 0.1, sub: 1 } },
    { start: 2, end: 5, cues: { line: 2.1, title: 2.5, card0: 3, card1: 3.5, caption: 4 } },
    { start: 8, end: 13, cues: { line: 8.1, lid: 9 } },
  ] };
  // Without the shade, which would darken the greys being measured.
  const loaded = load({ lines: [lines[0], { vo: "The case opens and the board slides out.", scene: clip({ ...words, shade: false }) }, lines[2]] });
  const out = join(dir, "browser");
  const file = await scenes.writeScenes(loaded, out, engine);
  clips.unpackClips(loaded, out, timeline);
  // 3 s on screen plus the 0.3 s handover, not the whole 4 s clip; the 2 s clip is all there.
  assert.deepEqual(timeline.scenes.map((s) => /** @type {any} */ (s).clip?.count), [undefined, 99, 60]);
  const open = async () => {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    await p.addInitScript(`window.TIMELINE = ${JSON.stringify(timeline)};`);
    await p.goto(`file://${file}`);
    await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
    return p;
  };
  const [a, c] = [await open(), await open()];
  /** A patch near the top, above any words. @param {import("playwright").Page} p @param {number} at */
  const grey = async (p, at) => {
    await p.evaluate((tt) => /** @type {any} */ (window).renderAt(tt), at);
    const png = await p.screenshot({ clip: { x: 440, y: 200, width: 200, height: 100 } });
    return (await sharp(png).stats()).channels[0]?.mean ?? 0;
  };
  // Source seconds 0, 1 and 2 of the 4 s clip.
  for (const [at = 0, want = 0] of [[2.5, 40], [3.5, 100], [4.5, 160]]) { const got = await grey(a, at); assert.ok(Math.abs(got - want) < 8, `at ${at}s: grey ${got}, wanted ${want}`); }
  // The 2 s clip ends on grey 100 and holds it.
  for (const at of [10.5, 12.5]) assert.ok(Math.abs((await grey(a, at)) - 100) < 8, `held at ${at}s`);
  await grey(c, 12);
  for (const p of [a, c]) await p.evaluate(() => /** @type {any} */ (window).renderAt(3.7));
  assert.ok((await a.screenshot()).equals(await c.screenshot()), "two pages, one picture");
});
