// @ts-check
/**
 * Story covers (cover.json): a poster of the story built from layers, in the project's own brand, rendered per format
 * as a still and an optional loop. These pin the checks that name the field to fix, that the brand comes from the
 * short.json beside cover.json when cover.json has none, that each format gets its own layout, and that the loop
 * starts and ends on the still.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import cover from "../dist/cover.js";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = fileURLToPath(new URL("../examples/story-cover/", import.meta.url));
const sample = fileURLToPath(new URL("../examples/sample/", import.meta.url));
const base = JSON.parse(readFileSync(join(example, "cover.json"), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-story-cover-"));
after(() => rmSync(dir, { recursive: true, force: true }));

let n = 0;
/** Copies the example into a fresh folder and writes cover.json with these changes; returns its path. @param {Record<string, unknown>} changes */
function coverWith(changes, { short = false } = {}) {
  const folder = join(dir, `c${n++}`);
  cpSync(example, folder, { recursive: true });
  rmSync(join(folder, "cover"), { recursive: true, force: true });
  if (short) copyFileSync(join(sample, "short.json"), join(folder, "short.json"));
  const file = join(folder, "cover.json");
  writeFileSync(file, JSON.stringify({ ...base, ...changes }));
  return file;
}

test("the example cover loads with its own brand and no warnings", () => {
  const loaded = cover.loadCover(join(example, "cover.json"));
  assert.equal(loaded.brand.name, "Northline");
  assert.deepEqual(loaded.warnings, []);
});

test("loadCover names the field it rejects", () => {
  for (const [bad, field] of /** @type {const} */ ([
    [{ style: "comic" }, "style"],
    [{ title: "" }, "title"],
    [{ art: { src: "images/missing.png", alt: "x" } }, "art.src"],
    [{ art: { src: "images/art.svg", alt: "x" } }, "art.src"],
    [{ art: { src: "images/art.png", alt: "x", focus: [2, 0] } }, "art.focus"],
    [{ subject: { src: "images/art.png", alt: "" } }, "subject.alt"],
    [{ formats: ["21:9"] }, "formats"],
    [{ motion: { move: "spin" } }, "motion.move"],
    [{ motion: { seconds: 60 } }, "motion.seconds"],
    [{ brand: { ...base.brand, colors: { ...base.brand.colors, ink: "white" } } }, "brand.colors.ink"],
    [{ palette: "warm" }, ".palette"],
  ])) assert.throws(() => cover.loadCover(coverWith(bad)), (e) => String(e).includes(`cover.json ${field}`), JSON.stringify(bad));
});

test("without its own brand, a cover wears the brand of the short.json beside it, and needs one otherwise", () => {
  const short = JSON.parse(readFileSync(join(sample, "short.json"), "utf8"));
  const loaded = cover.loadCover(coverWith({ brand: undefined }, { short: true }));
  assert.equal(loaded.brand.name, short.brand.name);
  assert.equal(loaded.brand.colors.accent, short.brand.colors.accent);
  assert.equal(loaded.brand.fonts.sans, short.brand.fonts.sans);
  assert.throws(() => cover.loadCover(coverWith({ brand: undefined })), /cover\.json brand: is required when no short\.json/);
});

test("low-contrast brand colours warn instead of failing", () => {
  const loaded = cover.loadCover(coverWith({ brand: { ...base.brand, colors: { ground: "#0F1B2D", ink: "#33415C", accent: "#1A2740" } } }));
  assert.equal(loaded.warnings.length, 2);
  assert.match(loaded.warnings[0] ?? "", /ink on ground/);
});

test("each format gets its own page: the lockup beside the art on wide frames, at the foot on the others", () => {
  const loaded = cover.loadCover(join(example, "cover.json"));
  const out = join(dir, "pages");
  const wide = readFileSync(cover.writeCoverPage(loaded, "16:9", out, engine), "utf8");
  const tall = readFileSync(cover.writeCoverPage(loaded, "9:16", out, engine), "utf8");
  assert.match(wide, /width:1920px;height:1080px/);
  assert.match(wide, /linear-gradient\(90deg/);
  assert.match(tall, /width:1080px;height:1920px/);
  assert.match(tall, /linear-gradient\(180deg/);
  assert.match(tall, /<span class="acc">to spare<\/span>/);
  assert.ok(existsSync(join(out, "fonts", "sans-800.woff2")));
});

test("parseFormats takes a comma list and names a bad entry", () => {
  assert.deepEqual(cover.parseFormats("9:16, 16:9"), ["9:16", "16:9"]);
  assert.equal(cover.parseFormats(undefined), undefined);
  assert.throws(() => cover.parseFormats("9:16,3:2"), /"3:2" is not a format/);
});

let browser = /** @type {import("playwright").Browser | undefined} */ (undefined);
let unavailable = "";
before(async () => { try { browser = await launchBrowser(); } catch (e) { unavailable = `Chromium can't launch: ${String(e).split("\n")[0]}`; } });
after(async () => { await browser?.close(); });

test("the loop starts at rest and returns there: the plate pushes in mid-loop and the subject floats", async (t) => {
  if (!browser) return t.skip(unavailable);
  const loaded = cover.loadCover(join(example, "cover.json"));
  const file = cover.writeCoverPage(loaded, "1:1", join(dir, "loop"), engine);
  const p = await browser.newPage({ viewport: { width: 1080, height: 1080 } });
  await p.goto(`file://${file}`);
  await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
  const at = (/** @type {number} */ s) => p.evaluate((tt) => {
    /** @type {any} */ (window).renderAt(tt);
    const get = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (document.querySelector(sel)).style.transform;
    return { plate: get(".plate img"), subject: get(".subject img") };
  }, s);
  const start = await at(0), mid = await at(3), end = await at(6);
  assert.equal(start.plate, "scale(1)");
  assert.equal(mid.plate, "scale(1.06)");
  assert.equal(end.plate, "scale(1)");
  assert.match(start.subject, /translateY\((-?0)px\)/);
  assert.notEqual((await at(1.5)).subject, start.subject);
  await p.close();
});

test("renderCover writes a still per format and a silent loop, and nothing else", async (t) => {
  if (!browser) return t.skip(unavailable);
  const file = coverWith({ formats: ["1:1"], motion: { move: "in", seconds: 2 } });
  const loaded = cover.loadCover(file);
  const out = join(dir, "render");
  mkdirSync(out, { recursive: true });
  // --formats renders exactly the sizes named; a full render would add the required 16:9 (cover-formats.test.mjs).
  const [r] = await cover.renderCover(loaded, out, engine, { formats: ["1:1"], motion: true, fps: 10 });
  assert.ok(r && existsSync(r.png) && r.mp4 && existsSync(r.mp4));
  assert.equal(r.fits, true);
  const { width, height } = await sharp(r.png).metadata();
  assert.deepEqual([width, height], [1080, 1080]);
  // The scratch pages are gone: the folder holds only what the person keeps.
  assert.deepEqual(readdirSync(out).sort(), ["cover-1x1.mp4", "cover-1x1.png"]);
});

/** Opens one format's page and returns it once it is ready. @param {string} file @param {{ width: number, height: number }} viewport */
async function openCover(file, viewport) {
  if (!browser) throw new Error("no browser");
  const p = await browser.newPage({ viewport });
  await p.goto(`file://${file}`);
  await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
  return p;
}

test("a drift keeps the art over the whole frame, even with the focus on an edge", async (t) => {
  if (!browser) return t.skip(unavailable);
  for (const focus of [[0.5, 0.5], [1, 0.5], [0, 0.5]]) {
    const loaded = cover.loadCover(coverWith({ art: { ...base.art, focus }, motion: { move: "drift", amount: "strong", seconds: 6 } }));
    const p = await openCover(cover.writeCoverPage(loaded, "16:9", join(dir, `drift${n++}`), engine), { width: 1920, height: 1080 });
    for (const s of [0, 1.5, 3, 4.5]) {
      const r = await p.evaluate((tt) => { /** @type {any} */ (window).renderAt(tt); const b = /** @type {HTMLElement} */ (document.querySelector(".plate img")).getBoundingClientRect(); return { l: b.left, r: b.right }; }, s);
      assert.ok(r.l <= 0.5 && r.r >= 1919.5, `focus ${focus} at ${s}s: plate spans ${r.l.toFixed(1)} to ${r.r.toFixed(1)}`);
    }
    await p.close();
  }
});

test("a title too long for the foot-aligned lockup is shrunk, and reported when it still overflows", async (t) => {
  if (!browser) return t.skip(unavailable);
  const fit = async (/** @type {string} */ title) => {
    const loaded = cover.loadCover(coverWith({ title }));
    const p = await openCover(cover.writeCoverPage(loaded, "1:1", join(dir, `fit${n++}`), engine), { width: 1080, height: 1080 });
    const r = await p.evaluate(() => /** @type {any} */ (window).FIT);
    await p.close();
    return r;
  };
  assert.deepEqual(await fit("Nine minutes {to spare}"), { scale: 1, fits: true });
  const long = await fit("Nine minutes to spare on the last train home, through the rain, across the river, past every closed station in the whole city tonight");
  assert.ok(long.scale < 1, `scale ${long.scale}`);
  const huge = await fit(Array(14).fill("Antidisestablishmentarianism").join(" "));
  assert.equal(huge.fits, false);
});

test("a loop whose encoder fails rejects instead of hanging", async (t) => {
  if (!browser) return t.skip(unavailable);
  const loaded = cover.loadCover(coverWith({ formats: ["1:1"], motion: { move: "in", seconds: 4 } }));
  const out = join(dir, `broken${n++}`);
  mkdirSync(join(out, "cover-1x1.mp4"), { recursive: true }); // a folder where the MP4 goes: ffmpeg cannot write it
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error("renderCover hung after ffmpeg exited")), 60000).unref());
  await assert.rejects(Promise.race([cover.renderCover(loaded, out, engine, { motion: true, fps: 30 }), timeout]), /ffmpeg/);
});
