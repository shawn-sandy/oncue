// @ts-check
/**
 * A screen beat: a real screenshot the camera moves across on cue words. These pin the spec checks (boxes and focus
 * cue words), the camera maths (screen.ts, the one copy the page, the deck and these tests share), the blur applied
 * before any output sees the picture, the rendered frame (the focused control at a third of a 9:16 frame's width or
 * more, the cover wash left showing), the deck's still and the warning for an html beat that hides the wash.
 * The browser tests skip, with the reason, when Chromium can't launch.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import sharp from "sharp";
import deck from "../dist/deck.js";
import scenes from "../dist/scenes.js";
import screen from "../dist/screen.js";
import spec from "../dist/spec.js";
import timeline from "../dist/timeline.js";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const sampleDir = fileURLToPath(new URL("../examples/sample/", import.meta.url));
const storyDir = fileURLToPath(new URL("../examples/story-cover/", import.meta.url));
const sample = JSON.parse(readFileSync(join(sampleDir, "short.json"), "utf8"));
const { brand: _own, cta: _cta, ...baseCover } = JSON.parse(readFileSync(join(storyDir, "cover.json"), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-screen-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** A wide desktop capture's size, and the small Back button near its top right corner. */
const W = 1280, H = 727, BACK = [1040, 275, 65, 26];
/** Covers the Back button and everything the camera shows around it, so a still of that focus is blurred edge to edge. */
const BLUR = [800, 100, 480, 400];

/** A one-pixel checkerboard: any blur turns it grey, so a blurred pixel can't be mistaken for a sharp one. @param {number} w @param {number} h */
function checker(w, h) {
  const raw = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.fill((x + y) % 2 ? 255 : 0, (y * w + x) * 3, (y * w + x) * 3 + 3);
  return sharp(raw, { raw: { width: w, height: h, channels: 3 } });
}

let n = 0;
/**
 * A project folder holding the sample spec with `lines` after its hook, a wide and a tall checkerboard screenshot,
 * and (with wash) a hook that opens on the example story cover with theme.wash on.
 * @param {any[]} lines @param {{ wash?: boolean, htmlStyle?: string }} [opt] @returns {Promise<string>} the short.json path
 */
async function project(lines, { wash = false, htmlStyle } = {}) {
  const folder = join(dir, `p${n++}`);
  mkdirSync(folder);
  copyFileSync(join(sampleDir, "logo.png"), join(folder, "logo.png"));
  await checker(W, H).png().toFile(join(folder, "wide.png"));
  await checker(600, 2400).png().toFile(join(folder, "tall.png"));
  writeFileSync(join(folder, "vector.svg"), "<svg xmlns='http://www.w3.org/2000/svg'/>");
  let hook = sample.lines[0], theme = { ...sample.theme, ...(htmlStyle ? { htmlStyle } : {}) };
  if (wash) {
    cpSync(join(storyDir, "images"), join(folder, "images"), { recursive: true });
    writeFileSync(join(folder, "cover.json"), JSON.stringify(baseCover));
    hook = { ...hook, scene: { ...hook.scene, cover: undefined, storyCover: "cover.json" } };
    theme = { ...theme, wash: "faint" };
  }
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify({ ...sample, format: { width: 1080, height: 1920 }, theme, lines: [hook, ...lines] }));
  return file;
}

/** A screen beat on the wide screenshot whose one focus is the Back button. @param {Record<string, unknown>} [over] */
const beat = (over = {}) => ({
  vo: "She taps the Back button at the top of the page.",
  scene: { kind: "screen", kicker: "The top of the page", title: "The {top Back}", src: "wide.png", alt: "A desktop page with a Back button top right", focus: [{ box: BACK, cue: { word: "Back" }, label: "Back" }], ...over },
});

test("check refuses a bad box, a focus cue the narrator never says, too many focuses and an SVG, naming the field", async () => {
  const load = async (/** @type {Record<string, unknown>} */ over) => { const l = spec.loadSpec(await project([beat(over)])); await spec.checkPictures(l); return l; };
  await assert.doesNotReject(load({}));
  await assert.doesNotReject(load({ blur: [BLUR], focus: [{ box: BACK, cue: { word: "taps" }, mark: "tap" }, { box: [0, 0, W, H], cue: { word: "page" }, move: "scroll", mark: "none" }] }));
  const focus = (/** @type {Record<string, unknown>} */ f) => ({ focus: [{ box: BACK, cue: { word: "Back" }, ...f }] });
  await assert.rejects(load(focus({ box: [1250, 275, 65, 26] })), /lines\[1\]\.scene\.focus\[0\]\.box: \[1250, 275, 65, 26\] runs outside the picture, which is 1280×727/);
  await assert.rejects(load(focus({ box: [10, 700, 65, 28] })), /focus\[0\]\.box: .* runs outside the picture/);
  await assert.rejects(load({ blur: [[0, 0, 1281, 10]] }), /lines\[1\]\.scene\.blur\[0\]: .* runs outside the picture/);
  await assert.rejects(load(focus({ box: [10, 10, 0, 20] })), /focus\[0\]\.box: has no size/);
  await assert.rejects(load(focus({ box: [-1, 10, 20, 20] })), /focus\[0\]\.box: starts outside the picture/);
  await assert.rejects(load(focus({ box: [10, 10, 20] })), /focus\[0\]\.box: must be \[x, y, width, height\]/);
  await assert.rejects(load(focus({ cue: { word: "Forward" } })), /lines\[1\]\.scene\.focus\[0\]\.cue\.word: "Forward" is not in this beat's vo/);
  // "the" is said three times; a fourth is not there.
  await assert.doesNotReject(load(focus({ cue: { word: "the", nth: 3 } })));
  await assert.rejects(load(focus({ cue: { word: "the", nth: 4 } })), /focus\[0\]\.cue\.word: "the" \(occurrence 4\) is not in this beat's vo/);
  // Focus stops follow the narration: "page" is said after "Back", so listing it first is refused; the same word twice is fine.
  await assert.rejects(load({ focus: [{ box: BACK, cue: { word: "page" } }, { box: BACK, cue: { word: "Back" } }] }), /focus\[1\]\.cue\.word: "Back" is said before the previous focus's cue word/);
  await assert.doesNotReject(load({ focus: [{ box: BACK, cue: { word: "Back" } }, { box: BACK, cue: { word: "Back" }, move: "scroll" }] }));
  await assert.rejects(load({ focus: Array.from({ length: 7 }, () => ({ box: BACK, cue: { word: "Back" } })) }), /scene\.focus: needs 1 to 6 entries/);
  await assert.rejects(load({ focus: [] }), /scene\.focus: needs 1 to 6 entries/);
  await assert.rejects(load({ src: "vector.svg" }), /scene\.src: must be a PNG or JPEG file/);
  await assert.rejects(load(focus({ mark: "circle" })), /focus\[0\]\.mark: must be ring, tap or none/);
  await assert.rejects(load(focus({ move: "pan" })), /focus\[0\]\.move: must be zoom or scroll/);
  await assert.rejects(load(focus({ zoom: 0.5 })), /focus\[0\]\.zoom: must be "fit" or a number from 1 to 20/);
  await assert.rejects(load(focus({ move: "scroll", zoom: 2 })), /focus\[0\]\.zoom: has no effect on a scroll/);
});

test("the camera starts on the whole picture, fits a small box to half the area and never zooms a box past the area", () => {
  const AW = 900, AH = 1000;
  const [start, fit] = screen.screenViews(W, H, AW, AH, [{ box: BACK }]);
  // Whole picture: at the area's width, centred in the height it does not fill.
  assert.equal(start.k * W, AW);
  assert.equal(start.x, 0);
  assert.equal(start.y, (AH - H * start.k) / 2);
  // Fit: the 65 px button spans half the 900 px area, a third of a 1080 px frame and more, centred on the button.
  assert.equal(Math.round(BACK[2] * fit.k), screen.FIT * AW);
  assert.ok(BACK[2] * fit.k >= 1080 / 3);
  assert.equal(Math.round(fit.x + (BACK[0] + BACK[2] / 2) * fit.k), AW / 2);
  assert.equal(Math.round(fit.y + (BACK[1] + BACK[3] / 2) * fit.k), AH / 2);
  // A box as large as the picture is capped inside the area, and a fixed factor multiplies the starting size.
  const [, whole, twice] = screen.screenViews(W, H, AW, AH, [{ box: [0, 0, W, H] }, { box: BACK, zoom: 2 }]);
  assert.ok(W * whole.k <= AW && H * whole.k <= AH);
  assert.equal(twice.k, 2 * start.k);
  // A zoom of 20 on a box a third of the picture wide stops where the box would outgrow the area.
  const [, capped] = screen.screenViews(W, H, AW, AH, [{ box: [0, 0, 400, 100], zoom: 20 }]);
  assert.ok(400 * capped.k <= AW && 400 * capped.k > 0.9 * AW);
  // Near a corner the picture's edge stops at the area's edge: no gap opens beside it.
  const [, corner] = screen.screenViews(W, H, AW, AH, [{ box: [0, 0, 40, 20] }]);
  assert.equal(corner.x, 0);
  assert.equal(corner.y, 0);
});

test("a tall picture starts at its top, and a scroll keeps the scale and moves only the vertical offset", () => {
  const AW = 900, AH = 1000, foot = [200, 2300, 200, 60];
  const [start, mid, scrolled] = screen.screenViews(600, 2400, AW, AH, [{ box: [0, 0, 600, 400], zoom: 1.5 }, { box: foot, move: "scroll" }]);
  assert.deepEqual(start, { k: 1.5, x: 0, y: 0 });
  assert.equal(scrolled.k, mid.k);
  assert.equal(scrolled.x, mid.x);
  assert.ok(scrolled.y < mid.y, "the page slides up");
  // The control is inside the area after the scroll, and the picture's foot stops at the area's foot.
  const top = scrolled.y + foot[1] * scrolled.k, bottom = top + foot[3] * scrolled.k;
  assert.ok(top >= 0 && bottom <= AH, `box spans ${top} to ${bottom}`);
  assert.equal(scrolled.y, AH - 2400 * scrolled.k);
});

test("between cues the camera eases one way: it holds before the cue, never overshoots and lands on the view", () => {
  const views = screen.screenViews(W, H, 900, 1000, [{ box: BACK }, { box: [100, 600, 80, 30] }]);
  const at = [2, 5], durs = [screen.ZOOM_SECONDS, screen.ZOOM_SECONDS];
  assert.deepEqual(screen.screenAt(views, at, durs, 1.99), views[0]);
  assert.deepEqual(screen.screenAt(views, at, durs, 2 + screen.ZOOM_SECONDS), views[1]);
  assert.deepEqual(screen.screenAt(views, at, durs, 4.99), views[1]);
  assert.deepEqual(screen.screenAt(views, at, durs, 9), views[2]);
  let last = views[0].k;
  for (let t = 2; t <= 2 + screen.ZOOM_SECONDS; t += 0.02) {
    const { k } = screen.screenAt(views, at, durs, t);
    assert.ok(k >= last && k <= views[1].k, `k ${k} at ${t}`);
    last = k;
  }
  // A cue that lands mid-move carries on from where the camera is: no jump at the second cue.
  const early = [2, 2.3], before = screen.screenAt(views, early, durs, 2.3 - 1e-6), after = screen.screenAt(views, early, durs, 2.3 + 1e-6);
  assert.ok(Math.abs(before.k - after.k) < 1e-3 && Math.abs(before.x - after.x) < 1e-1);
  // The interrupted move stops at the second cue, so the second eases one way from there: no overshoot past its view.
  let prev = before.k;
  for (let t = 2.3; t <= 2.3 + screen.ZOOM_SECONDS + 0.5; t += 0.01) {
    const { k } = screen.screenAt(views, early, durs, t);
    assert.ok(Math.abs(k - views[2].k) <= Math.abs(prev - views[2].k) + 1e-9, `k ${k} at ${t} moves away from ${views[2].k}`);
    prev = k;
  }
});

test("a screen picture keeps its detail: a tall full page is not shrunk to fit 2880 px on its long side", () => {
  assert.equal(screen.screenScale(1280, 727), 2880 / 1280, "a desktop capture is enlarged to 2880 px wide");
  const s = screen.screenScale(1440, 20000);
  assert.ok(s >= 1, `a tall page keeps at least its own resolution, got ${s}`);
  assert.ok(screen.screenScale(4000, 3000) * 4000 <= 2880, "a very wide capture is still brought down to 2880 px wide");
  assert.ok(screen.screenScale(1440, 20000) * 1440 * screen.screenScale(1440, 20000) * 20000 <= 4e7 + 1e3, "enlargement stops at 40 megapixels");
});

test("a blur box is blurred in the copy the page and the deck read, and pixels outside it are untouched", async () => {
  const file = await project([beat({ blur: [BLUR] })]);
  const folder = join(file, "..");
  const { bytes, size } = await scenes.screenPicture(join(folder, "wide.png"), [BLUR]);
  assert.deepEqual({ width: size.width, height: size.height }, { width: W, height: H });
  const got = await sharp(bytes).removeAlpha().raw().toBuffer(), src = await checker(W, H).raw().toBuffer();
  let inside = 0, sharpInside = 0, changedOutside = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3, v = got[i] ?? 0;
    if (x >= BLUR[0] && x < BLUR[0] + BLUR[2] && y >= BLUR[1] && y < BLUR[1] + BLUR[3]) { inside++; if (v < 60 || v > 195) sharpInside++; }
    else if (v !== src[i]) changedOutside++;
  }
  assert.equal(inside, BLUR[2] * BLUR[3]);
  assert.equal(sharpInside, 0, "every pixel in the box is grey: the checkerboard under it is gone");
  assert.equal(changedOutside, 0);

  // The page's copy is made from the blurred picture: sampled at the middle of the box, scaled as the copy is.
  const out = join(folder, "build", "scenes");
  await scenes.writeScenes(spec.loadSpec(file), out, engine);
  const copy = sharp(join(out, "images", "beat-2.png")), meta = await copy.metadata(), k = meta.width / W;
  const patch = await copy.extract({ left: Math.round((BLUR[0] + 100) * k), top: Math.round((BLUR[1] + 100) * k), width: 200, height: 200 }).removeAlpha().raw().toBuffer();
  assert.ok(patch.every((v) => v >= 60 && v <= 195), "the page's copy is blurred under the box");
});

test("the deck's slide is the last focus cropped from the blurred picture, with its ring", async () => {
  const file = await project([beat({ blur: [BLUR], caption: "Top right" })]);
  const out = join(file, "..", "deck.pptx");
  await deck.writeDeck(spec.loadSpec(file), out);
  const zip = await JSZip.loadAsync(readFileSync(out));
  const xml = await zip.file("ppt/slides/slide2.xml")?.async("string") ?? "";
  assert.match(xml, /name="ring: Back"/);
  assert.match(xml, /descr="A desktop page with a Back button top right"/);
  const rels = await zip.file("ppt/slides/_rels/slide2.xml.rels")?.async("string") ?? "";
  // The picture on the slide that carries the beat's alt text: a crop (smaller than the source each way) of the
  // blurred copy, so it is grey all over (the blur box covers everything the camera shows at this focus).
  const id = /<p:pic>.*?descr="A desktop page with a Back button top right".*?r:embed="([^"]+)"/s.exec(xml)?.[1];
  const target = new RegExp(`Id="${id}"[^>]*Target="\\.\\./media/([^"]+)"|Target="\\.\\./media/([^"]+)"[^>]*Id="${id}"`).exec(rels);
  const bytes = await zip.file(`ppt/media/${target?.[1] ?? target?.[2]}`)?.async("nodebuffer");
  assert.ok(bytes, `no media for ${id} in ${rels}`);
  const meta = await sharp(bytes).metadata();
  assert.ok(meta.width < W && meta.height < H && meta.width > 50, `${meta.width}×${meta.height}`);
  assert.ok((await sharp(bytes).removeAlpha().raw().toBuffer()).every((v) => v >= 60 && v <= 195), "the crop holds no sharp pixel from under the blur box");
  // A beat whose last focus has no mark gets no ring shape.
  const plain = await project([beat({ focus: [{ box: BACK, cue: { word: "Back" }, mark: "none" }] })]);
  await deck.writeDeck(spec.loadSpec(plain), join(plain, "..", "deck.pptx"));
  const xml2 = await (await JSZip.loadAsync(readFileSync(join(plain, "..", "deck.pptx")))).file("ppt/slides/slide2.xml")?.async("string") ?? "";
  assert.doesNotMatch(xml2, /name="ring/);
});

/** Why the browser tests can't run here, or "" when they can. */
let skip = "";
before(async () => {
  try { await (await launchBrowser()).close(); } catch (e) { skip = `Chromium can't launch: ${String(e instanceof Error ? e.message : e).split("\n")[0]}`; }
});

/** Builds a project's scenes page and timeline and opens it at 1080×1920. @param {import("playwright").Browser} browser @param {string} file */
async function open(browser, file) {
  const loaded = spec.loadSpec(file);
  const html = await scenes.writeScenes(loaded, join(file, "..", "build", "scenes"), engine);
  const est = timeline.estimateWords(loaded.spec), tl = timeline.buildTimeline(loaded.spec, est.words, est.seconds);
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.addInitScript(`window.TIMELINE = ${JSON.stringify(tl)};`);
  await page.goto("file://" + html);
  await page.waitForFunction(() => /** @type {any} */ (window).ready === true);
  return { page, tl };
}

/** At time t: the frame px the box spans, the picture's and its area's rects, and how far the ring is drawn (1 hidden, 0 whole). @param {import("playwright").Page} page @param {number} t @param {number[]} box */
const measure = (page, t, box) => page.evaluate(({ t, box, pw }) => {
  /** @type {any} */ (window).renderAt(t);
  const rect = (/** @type {Element | null} */ e) => { const r = /** @type {Element} */ (e).getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width }; };
  const shot = rect(document.querySelector(".shot")), area = rect(document.querySelector(".screen")), k = shot.width / pw;
  const ring = /** @type {SVGElement} */ (document.querySelector(".shot rect:not(.halo)"));
  return { boxWidth: box[2] * k, boxLeft: shot.left + box[0] * k, boxRight: shot.left + (box[0] + box[2]) * k, shot, area, dash: Number(ring.style.strokeDashoffset), ringOpacity: Number(/** @type {HTMLElement} */ (ring.parentElement).style.opacity) };
}, { t, box, pw: W });

test("in a 9:16 frame a wide screenshot shows whole first, then its focus at a third of the frame's width or more, ringed", async (t) => {
  if (skip) { t.skip(skip); return; }
  const browser = await launchBrowser();
  try {
    const { page, tl } = await open(browser, await project([beat()]));
    const cue = tl.scenes[1].cues["focus0"];
    const before = await measure(page, cue - 0.05, BACK);
    // Whole picture: its sides inside the area, the Back button there but far too small to read (the reason for the beat).
    assert.ok(before.shot.left >= before.area.left - 1 && before.shot.right <= before.area.right + 1 && before.shot.top >= before.area.top - 1 && before.shot.bottom <= before.area.bottom + 1, JSON.stringify(before));
    assert.ok(before.boxWidth < 80, `the button starts at ${before.boxWidth} px`);
    assert.equal(before.ringOpacity, 0);
    const landed = await measure(page, cue + screen.ZOOM_SECONDS + screen.RING_PAUSE + 0.5, BACK);
    assert.ok(landed.boxWidth >= 1080 / 3, `the button spans ${landed.boxWidth} px of 1080`);
    assert.ok(landed.boxLeft >= landed.area.left && landed.boxRight <= landed.area.right, "the whole button is inside the area");
    assert.equal(landed.dash, 0, "the ring is drawn all the way round");
    assert.equal(landed.ringOpacity, 1);
    // The ring waits for the camera: it is not drawn while the move is still running.
    assert.equal((await measure(page, cue + screen.ZOOM_SECONDS, BACK)).ringOpacity, 0);

    // Frames are a function of time alone: the same time gives the same picture, whatever was drawn in between.
    const shoot = async (/** @type {number} */ at) => { await page.evaluate((x) => /** @type {any} */ (window).renderAt(x), at); return page.screenshot({ type: "png" }); };
    const first = await shoot(cue + 0.3);
    await shoot(cue + 2);
    assert.ok(first.equals(await shoot(cue + 0.3)));
  } finally { await browser.close(); }
});

test("nothing in a screen beat paints over the cover wash", async (t) => {
  if (skip) { t.skip(skip); return; }
  const browser = await launchBrowser();
  try {
    const { page } = await open(browser, await project([beat()], { wash: true }));
    const painted = await page.evaluate(() => {
      if (!document.querySelector(".oc-wash")) return ["no wash layer"];
      const out = [];
      for (let e = document.querySelector(".screen"); e && e.id !== "stage"; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.backgroundImage !== "none" || !/^rgba\(.*, 0\)$/.test(s.backgroundColor)) out.push(`${e.className}: ${s.backgroundColor} ${s.backgroundImage}`);
      }
      return out;
    });
    assert.deepEqual(painted, []);
  } finally { await browser.close(); }
});

test("an html beat that covers the cover wash is warned about, and one with a clear frame is not", (t) => {
  if (skip) { t.skip(skip); return; }
  const html = (/** @type {string} */ css) => ({ vo: "A hand designed beat.", scene: { kind: "html", kicker: "By hand", title: "A custom beat", html: '<div class="st-frame"><h2 class="st-title">A custom beat</h2></div>', css } });
  const run = (/** @type {string} */ file) => { const r = spawnSync(process.execPath, ["dist/cli.js", "stills", file], { cwd: engine, encoding: "utf8" }); assert.equal(r.status, 0, r.stderr); return r.stderr; };
  return (async () => {
    // The style kit's .st-frame paints the ground colour over the whole frame unless the beat clears it.
    assert.match(run(await project([html(".st-title{color:var(--ink)}")], { wash: true, htmlStyle: "basic" })), /warning: scene 2 \(html\) covers the cover wash/);
    assert.doesNotMatch(run(await project([html(".st-frame{background:transparent}")], { wash: true, htmlStyle: "basic" })), /covers the cover wash/);
    // No wash, nothing to cover.
    assert.doesNotMatch(run(await project([html(".st-title{color:var(--ink)}")], { htmlStyle: "basic" })), /covers the cover wash/);
  })();
});

test("a fit zoom on a tiny box stops at 20 times the starting size, like a numeric zoom", () => {
  const [start, speck] = screen.screenViews(W, H, 900, 1000, [{ box: [600, 300, 4, 4] }]);
  assert.equal(speck.k, 20 * start.k);
});

test("a focus cue word with no letter or digit is refused: it would match every word", async () => {
  const l = () => spec.loadSpec(file);
  const file = await project([beat({ focus: [{ box: BACK, cue: { word: "—" } }] })]);
  assert.throws(l, /focus\[0\]\.cue\.word: needs a letter or digit/);
});

test("a focus cue word in another script is found in the narration, as the timeline finds it", async () => {
  const ru = await project([{ ...beat({ focus: [{ box: BACK, cue: { word: "Назад" } }] }), vo: "Она нажимает «Назад» вверху страницы." }]);
  assert.doesNotThrow(() => spec.loadSpec(ru));
  const zh = await project([{ ...beat({ focus: [{ box: BACK, cue: { word: "返" } }] }), vo: "她点击返回按钮。" }]);
  assert.doesNotThrow(() => spec.loadSpec(zh));
});

test("a blur box hides the pixels of a screenshot that has transparency too", async () => {
  const file = join(dir, "alpha.png"), w = 200, h = 120, raw = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set([(x + y) % 2 ? 255 : 0, (x + y) % 2 ? 255 : 0, (x + y) % 2 ? 255 : 0, 128], (y * w + x) * 4);
  await sharp(raw, { raw: { width: w, height: h, channels: 4 } }).png().toFile(file);
  const { bytes } = await scenes.screenPicture(file, [[20, 20, 100, 60]]);
  // Shown on white, as a page would: every pixel in the box is a blurred grey, none the checkerboard's own.
  const got = await sharp(bytes).flatten({ background: "#fff" }).extract({ left: 20, top: 20, width: 100, height: 60 }).raw().toBuffer();
  const seen = new Set(got);
  assert.ok(seen.size > 0 && Math.max(...seen) - Math.min(...seen) < 40, `values ${Math.min(...seen)}–${Math.max(...seen)}`);
});

test("a ring leaves when the camera sets off for the next focus, and a tap ripples once and fades", async (t) => {
  if (skip) { t.skip(skip); return; }
  const browser = await launchBrowser();
  try {
    const { page, tl } = await open(browser, await project([beat({ focus: [{ box: BACK, cue: { word: "taps" }, mark: "tap" }, { box: [100, 600, 80, 30], cue: { word: "page" } }] })]));
    const c = tl.scenes[1].cues, landed = c["focus0"] + screen.ZOOM_SECONDS + screen.RING_PAUSE;
    const at = (/** @type {number} */ time) => page.evaluate((x) => {
      /** @type {any} */ (window).renderAt(x);
      const mark = /** @type {SVGElement} */ (document.querySelector('g[data-mark="0"]')), tap = /** @type {SVGElement} */ (document.querySelector("circle[data-tap]"));
      return { mark: Number(mark.style.opacity), r: Number(tap.getAttribute("r")), tap: Number(tap.style.opacity) };
    }, time);
    assert.ok(c["focus1"] > landed + 0.8, "the fixture leaves the first ring time to draw");
    const before = await at(landed - 0.05), early = await at(landed + 0.1), late = await at(landed + 0.5), done = await at(landed + 0.75), gone = await at(c["focus1"] + 0.35);
    assert.equal(before.tap, 0, "no ripple before the ring");
    assert.ok(early.tap > late.tap && late.tap > 0, `ripple fades: ${early.tap}, ${late.tap}`);
    assert.ok(late.r > early.r && early.r > 0, `ripple spreads: ${early.r}, ${late.r}`);
    assert.equal(done.tap, 0);
    assert.equal(late.mark, 1);
    assert.equal(gone.mark, 0, "the first ring has left once the camera is on its way");
  } finally { await browser.close(); }
});
