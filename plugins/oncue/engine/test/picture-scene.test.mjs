// @ts-check
/**
 * The picture scene kind (illustrated beats): a picture fills the frame and the camera moves across it.
 * - loadSpec checks src, alt and camera, naming the field; slots() gives camera, title and caption cues
 * - the scenes page covers the frame with the picture, marks its camera, and draws no brand row
 * - the deck covers the slide with the picture, cropped, never stretched, with its alt text and no header
 * - in the browser the camera is a pure function of time: at rest before it starts, moving, and never past its edges
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import sharp from "sharp";
import capture from "../dist/capture.js";
import cues from "../dist/cues.js";
import deck from "../dist/deck.js";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-picture-"));
after(() => rmSync(dir, { recursive: true, force: true }));
copyFileSync(new URL("logo.png", example), join(dir, "logo.png"));
await sharp({ create: { width: 3200, height: 2000, channels: 3, background: "#4a7a3a" } }).jpeg().toFile(join(dir, "wide.jpg"));
await sharp({ create: { width: 900, height: 1600, channels: 3, background: "#2a3a6a" } }).png().toFile(join(dir, "tall.png"));
await sharp({ create: { width: 64, height: 64, channels: 3, background: "#000" } }).webp().toFile(join(dir, "pic.webp"));

const ALT = "A garden at dawn";
/** @param {Record<string, unknown>} [scene] */
const picture = (scene = {}) => ({ kind: "picture", src: "wide.jpg", alt: ALT, ...scene });
/** Beat 2 pushes in with words, beat 3 pans left on a cue with none, beat 4 holds still. */
const lines = [
  sample.lines[0],
  { vo: "Mara had forty plants and one hour before the market.", scene: picture({ camera: { move: "in" }, kicker: "Market day", title: "Mara had {one hour}", titleCue: { word: "one" }, caption: "Forty plants, one market.", captionCue: { word: "forty" } }) },
  { vo: "She walked the rows slowly, counting what was ready.", scene: picture({ src: "tall.png", camera: { move: "left", amount: "strong", cue: { word: "rows" } } }) },
  { vo: "Then she stood still and looked.", scene: picture({ camera: { move: "still" } }) },
];

let n = 0;
/** Writes a spec into the shared folder and loads it. @param {Record<string, any>} short */
function load(short) {
  const file = join(dir, `spec-${n++}.json`);
  writeFileSync(file, JSON.stringify({ ...sample, ...short }));
  return spec.loadSpec(file);
}
/** A spec whose second beat is the given picture scene. @param {Record<string, unknown>} scene */
const one = (scene) => load({ lines: [sample.lines[0], { vo: "Mara had one hour before the market.", scene: picture(scene) }] });

test("a picture beat with a file and alt text loads, with or without camera and words", () => {
  assert.equal(load({ lines }).spec.lines[1]?.scene.kind, "picture");
  assert.doesNotThrow(() => one({}));
});

test("a bad picture beat is rejected, naming its field", () => {
  assert.throws(() => one({ src: undefined }), /lines\[1\]\.scene\.src: must be a non-empty string/);
  assert.throws(() => one({ alt: "" }), /lines\[1\]\.scene\.alt: must be a non-empty string/);
  assert.throws(() => one({ src: "pic.webp" }), /lines\[1\]\.scene\.src: must be a PNG or JPEG/);
  assert.throws(() => one({ src: "missing.jpg" }), /lines\[1\]\.scene\.src: file not found/);
  assert.throws(() => one({ camera: "in" }), /lines\[1\]\.scene\.camera: must be an object/);
  assert.throws(() => one({ camera: { move: "spin" } }), /lines\[1\]\.scene\.camera\.move: must be one of in, out, left, right, up, down, still/);
  assert.throws(() => one({ camera: { amount: "huge" } }), /lines\[1\]\.scene\.camera\.amount: must be one of subtle, medium, strong/);
  assert.throws(() => one({ camera: { speed: 2 } }), /lines\[1\]\.scene\.camera\.speed: is not a camera setting/);
  assert.throws(() => one({ camera: { cue: { nth: 1 } } }), /lines\[1\]\.scene\.camera\.cue\.word: must be a non-empty string/);
  assert.throws(() => one({ title: 5 }), /lines\[1\]\.scene\.title: must be a string/);
});

test("a picture beat's cue slots are camera, title and caption", () => {
  const s = load({ lines }).spec;
  assert.deepEqual(cues.slots(s.lines[1].scene).map((/** @type {{ id: string }} */ x) => x.id), ["camera", "title", "caption"]);
});

test("the scenes page covers the frame with each picture, marks its camera, and draws no brand row", async () => {
  const out = join(dir, "scenes");
  const html = readFileSync(await scenes.writeScenes(load({ lines }), out, engine), "utf8");
  const sections = html.split("<section").slice(1);
  const [push, pan, still] = [sections[1] ?? "", sections[2] ?? "", sections[3] ?? ""];
  assert.match(push, /<div class="pic"><img src="images\/beat-2\.jpg" alt="" data-cam="in" data-cam-amt="0\.12">/);
  assert.match(push, /class="pic-text"/);
  assert.match(push, /data-cue="title"/);
  assert.match(push, /data-cue="caption"[^>]*>Forty plants, one market\.</);
  assert.match(pan, /data-cam="left" data-cam-amt="0\.2" data-cam-cue="camera"/);
  // No title or caption: no scrim and no words over the picture.
  assert.doesNotMatch(pan, /pic-scrim|pic-text/);
  assert.doesNotMatch(still, /data-cam/);
  for (const s of [push, pan, still]) assert.doesNotMatch(s, /class="brand"/);
  // Kept large enough for a 1.2× zoom: never enlarged, at most 2880 px on the long side.
  const big = await sharp(join(out, "images", "beat-2.jpg")).metadata();
  assert.deepEqual([big.width, big.height], [2880, 1800]);
});

for (const [w, h] of [[1080, 1920], [1920, 1080]]) {
  test(`${w}×${h}: the deck covers each picture slide with the picture, cropped to the slide, alt text kept and no header`, async () => {
    const out = join(dir, `deck-${w}x${h}.pptx`);
    await deck.writeDeck(load({ format: { width: w, height: h }, lines }), out);
    const zip = await JSZip.loadAsync(readFileSync(out));
    const slide = (/** @type {number} */ i) => zip.file(`ppt/slides/slide${i}.xml`)?.async("string") ?? Promise.resolve("");
    const pres = (await zip.file("ppt/presentation.xml")?.async("string")) ?? "";
    const size = /<p:sldSz cx="(\d+)" cy="(\d+)"/.exec(pres);
    assert.ok(size);
    const [cx, cy] = [Number(size[1]), Number(size[2])];
    for (const i of [2, 3, 4]) {
      const xml = await slide(i);
      assert.ok(xml.includes(`descr="${ALT}"`), `slide ${i} has no alt text`);
      // The picture is the first shape and covers the slide edge to edge.
      const pic = /<p:pic>[\s\S]*?<a:off x="(\d+)" y="(\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(xml);
      assert.ok(pic, `slide ${i} has no picture`);
      assert.deepEqual(pic.slice(1, 5).map(Number), [0, 0, cx, cy]);
      assert.doesNotMatch(xml, /MARKET DAY.*MARKET DAY/s, "no second kicker from a header");
    }
    assert.match(await slide(2), /name="scrim"/);
    assert.doesNotMatch(await slide(3), /name="scrim"/);
    // The embedded picture has the slide's shape, so nothing is stretched.
    const media = Object.keys(zip.files).filter((f) => /^ppt\/media\/.*\.(jpe?g|png)$/i.test(f));
    const shapes = await Promise.all(media.map(async (f) => sharp(await /** @type {any} */ (zip.file(f)).async("nodebuffer")).metadata()));
    const cropped = shapes.filter((m) => m.width && m.height && Math.abs(m.width / m.height - cx / cy) < 0.01);
    assert.ok(cropped.length >= 2, `pictures cropped to the slide: ${cropped.length} of ${shapes.length}`);
  });
}

// Browser
let browser = /** @type {import("playwright").Browser | undefined} */ (undefined);
let unavailable = "";
before(async () => { try { browser = await (await import("playwright")).chromium.launch(capture.launchOptions()); } catch (e) { unavailable = `Chromium can't launch: ${String(e).split("\n")[0]}`; } });
after(async () => { await browser?.close(); });

/** Beat 2 runs 3 to 6 s; beat 3 runs 6 to 9 s and its camera starts on its cue at 7 s. */
const TIMELINE = { lead: 0, duration: 12, scenes: lines.map((_, i) => ({
  start: i * 3, end: i * 3 + 3, cues: { line: i * 3 + 0.1, headline: 0.1, sub: 1, camera: i === 2 ? 7 : i * 3 + 0.5, title: i * 3 + 1, caption: i * 3 + 2 },
})) };

/** Opens a picture spec's scenes page and returns a probe: renders t, returns the beat's img transform (or its section's). */
async function probe() {
  if (!browser) throw new Error("no browser");
  const file = await scenes.writeScenes(load({ lines }), join(dir, `browser-${n++}`), engine);
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.addInitScript(`window.TIMELINE = ${JSON.stringify(TIMELINE)};`);
  await p.goto(`file://${file}`);
  await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
  return (/** @type {number} */ t, /** @type {number} */ beat, section = false) => p.evaluate(([tt, b, sec]) => {
    /** @type {any} */ (window).renderAt(tt);
    const sc = /** @type {HTMLElement} */ (document.querySelectorAll("#stage > section.scene")[b]);
    const el = /** @type {HTMLElement} */ (sec ? sc : sc.querySelector(".pic img"));
    return new DOMMatrix(getComputedStyle(el).transform === "none" ? undefined : getComputedStyle(el).transform).toJSON();
  }, /** @type {[number, number, boolean]} */ ([t, beat, section]));
}

test("in: the picture zooms from 1 at the beat's start to 1.12 at its end, the same at the same t", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const at = await probe();
  assert.ok(Math.abs((await at(3, 1)).a - 1) < 1e-6, "at rest when the beat starts");
  const mid = (await at(4.5, 1)).a;
  assert.ok(mid > 1 && mid < 1.12, `mid-beat scale ${mid}`);
  assert.ok(Math.abs((await at(6.3, 1)).a - 1.12) < 1e-3, "full zoom as the beat hands over");
  assert.equal((await at(4.5, 1)).a, mid, "a pure function of time");
});

test("left with a cue: still until its word, then pans without uncovering an edge", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const at = await probe();
  const before = await at(6.5, 2), start = await at(7, 2), end = await at(9.3, 2);
  assert.deepEqual([before.e, before.a], [start.e, start.a], "nothing moves before the cue");
  assert.ok(Math.abs(start.a - 1.2) < 1e-6, "a strong pan holds a 1.2 zoom");
  // Panning left brings the picture's left side into view: the picture moves right.
  assert.ok(end.e > start.e, `moved from ${start.e} to ${end.e}`);
  // The overflow either side is (1.2 - 1) / 2 of the frame width; the pan stays inside it.
  const room = ((1.2 - 1) / 2) * 1080;
  for (const m of [start, end]) assert.ok(Math.abs(m.e) <= room + 0.5, `offset ${m.e} beyond ${room}`);
});

test("still: once it has entered, neither the picture nor its scene moves while it is held", async (t) => {
  if (unavailable) return t.skip(unavailable);
  const at = await probe();
  // Beat 4 runs 9 to 12 s and its entrance is over by 9.4 s.
  const img = [await at(9.6, 3), await at(11.5, 3)], scene = [await at(9.6, 3, true), await at(11.5, 3, true)];
  for (const m of img) assert.equal(m.a, 1, "the picture holds still");
  assert.deepEqual([scene[0].a, scene[0].f], [scene[1].a, scene[1].f], "no drift on the picture's scene");
  // Other kinds keep their slow drift while held.
  const hook = [await at(0.6, 0, true), await at(2.5, 0, true)];
  assert.ok(hook[1].a > hook[0].a, "a hook still drifts");
});
