// @ts-check
/**
 * A video that opens on its story cover: hook.storyCover names a cover.json whose art, subject, kicker and motion take
 * the place of the built-in poster, in the video's brand. These pin the spec checks, that the cover takes the video's
 * brand and its errors name the short.json field, that the hook draws the cover with its camera, that the first frame
 * starts at rest, and that the deck's hook slide carries the art.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import cover from "../dist/cover.js";
import deck from "../dist/deck.js";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import timing from "../dist/timeline.js";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const sample = fileURLToPath(new URL("../examples/sample/", import.meta.url));
const storyDir = fileURLToPath(new URL("../examples/story-cover/", import.meta.url));
const baseSpec = JSON.parse(readFileSync(join(sample, "short.json"), "utf8"));
const { brand: _own, cta: _cta, ...baseCover } = JSON.parse(readFileSync(join(storyDir, "cover.json"), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-story-hook-"));
after(() => rmSync(dir, { recursive: true, force: true }));

let n = 0;
/**
 * A project folder: the sample spec with its hook set by `hook`, and cover.json (the example's, minus its brand) with `changes`.
 * @param {Record<string, unknown>} hook @param {Record<string, unknown>} [changes] @param {{ width: number, height: number }} [format]
 */
function project(hook, changes = {}, format) {
  const folder = join(dir, `p${n++}`);
  mkdirSync(folder);
  copyFileSync(join(sample, "logo.png"), join(folder, "logo.png"));
  cpSync(join(storyDir, "images"), join(folder, "images"), { recursive: true });
  writeFileSync(join(folder, "cover.json"), JSON.stringify({ ...baseCover, ...changes }));
  const lines = baseSpec.lines.map((/** @type {any} */ l) => l.scene.kind === "hook" ? { ...l, scene: { ...l.scene, cover: undefined, ...hook } } : l);
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify({ ...baseSpec, ...(format ? { format } : {}), lines }));
  return file;
}
const hookAt = baseSpec.lines.findIndex((/** @type {any} */ l) => l.scene.kind === "hook");

test("loadSpec checks storyCover's file and refuses it alongside cover", () => {
  assert.doesNotThrow(() => spec.loadSpec(project({ storyCover: "cover.json" })));
  for (const [hook, msg] of /** @type {const} */ ([
    [{ storyCover: "cover.png" }, "must name a cover.json file"],
    [{ storyCover: "missing.json" }, "file not found"],
    [{ storyCover: "cover.json", cover: { style: "orbit" } }, "replaces cover"],
    [{ storyCover: "" }, "must be a non-empty string"],
  ])) assert.throws(() => spec.loadSpec(project(hook)), (e) => String(e).includes(`lines[${hookAt}].scene.storyCover`) && String(e).includes(msg), JSON.stringify(hook));
});

test("the story cover wears the video's brand, and a bad cover.json names the short.json field", () => {
  const loaded = spec.loadSpec(project({ storyCover: "cover.json" }));
  const [story] = cover.storyCovers(loaded);
  assert.equal(story?.beat, hookAt);
  assert.equal(story?.loaded.brand.name, baseSpec.brand.name);
  assert.equal(story?.loaded.brand.colors.accent, baseSpec.brand.colors.accent);
  const bad = spec.loadSpec(project({ storyCover: "cover.json" }, { style: "comic" }));
  assert.throws(() => cover.storyCovers(bad), new RegExp(`short\\.json lines\\[${hookAt}\\]\\.scene\\.storyCover: cover\\.json style`));
});

test("the hook draws the cover with its camera instead of the poster, and copies its pictures", async () => {
  const page = async (/** @type {Record<string, unknown>} */ changes) => {
    const loaded = spec.loadSpec(project({ storyCover: "cover.json" }, changes));
    const out = join(loaded.dir, "out");
    const html = readFileSync(await scenes.writeScenes(loaded, out, engine), "utf8");
    const hook = html.split("<!-- ").find((s) => s.startsWith(`${hookAt + 1} · hook`)) ?? "";
    return { hook, out };
  };
  const pushed = await page({ motion: { move: "in", amount: "medium" } });
  assert.match(pushed.hook, /class="sc-plate"><img src="images\/cover-art-\d+\.png"[^>]*data-cam="in" data-cam-amt="0.12"/);
  assert.match(pushed.hook, /class="sc-subject"/);
  assert.match(pushed.hook, /class="sc-kicker">Story 04</);
  assert.match(pushed.hook, /class="center sc-lock"><h1 class="hookline">/);
  assert.doesNotMatch(pushed.hook, /class="poster/);
  assert.ok(existsSync(join(pushed.out, `images/cover-art-${hookAt + 1}.png`)) && existsSync(join(pushed.out, `images/cover-subject-${hookAt + 1}.png`)));
  assert.match((await page({ motion: { move: "drift" } })).hook, /data-cam="left" data-cam-amt="0.06"/);
  assert.doesNotMatch((await page({ motion: { move: "still" } })).hook, /data-cam=/);
});

let browser = /** @type {import("playwright").Browser | undefined} */ (undefined);
let unavailable = "";
before(async () => { try { browser = await launchBrowser(); } catch (e) { unavailable = `Chromium can't launch: ${String(e).split("\n")[0]}`; } });
after(async () => { await browser?.close(); });

test("the first frame is the cover at rest, and the camera pushes in through the beat", async (t) => {
  if (!browser) return t.skip(unavailable);
  if (hookAt !== 0) return t.skip("the sample's hook is not the first beat");
  const loaded = spec.loadSpec(project({ storyCover: "cover.json" }, { motion: { move: "in", amount: "medium" } }));
  const file = await scenes.writeScenes(loaded, join(loaded.dir, "out"), engine);
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  // The estimated timeline the CLI would use without a voiceover.
  const est = timing.estimateWords(loaded.spec);
  const timeline = timing.buildTimeline(loaded.spec, est.words, est.seconds);
  await p.addInitScript(`window.TIMELINE = ${JSON.stringify(timeline)};`);
  await p.goto(`file://${file}`);
  await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
  const plate = (/** @type {number} */ s) => p.evaluate((tt) => {
    /** @type {any} */ (window).renderAt(tt);
    const img = /** @type {HTMLElement} */ (document.querySelector("#stage > section.scene .sc-plate img"));
    return { transform: img.style.transform, words: getComputedStyle(/** @type {Element} */ (document.querySelector("#stage > section.scene .hookline .w"))).opacity };
  }, s);
  const start = await plate(0), later = await plate(Math.min(3, timeline.scenes[0].end - 0.5));
  assert.match(start.transform, /^scale\(1(\.0+)?\)$/);
  assert.equal(start.words, "1");
  assert.notEqual(later.transform, start.transform);
  await p.close();
});

test("the deck's hook slide carries the cover's art and subject", async () => {
  for (const format of [undefined, { width: 1920, height: 1080 }]) {
    const loaded = spec.loadSpec(project({ storyCover: "cover.json" }, {}, format));
    const out = join(loaded.dir, "deck.pptx");
    await deck.writeDeck(loaded, out);
    const zip = await JSZip.loadAsync(readFileSync(out));
    const slide = await zip.file("ppt/slides/slide1.xml")?.async("string") ?? "";
    assert.match(slide, /descr="A city skyline at dusk/);
    assert.match(slide, /descr="A runner in silhouette/);
    assert.match(slide, /name="scrim"/);
  }
});

test("a cover in another folder finds the video's logo, and inside the video it always wears the video's brand", () => {
  const file = project({ storyCover: "covers/cover.json" });
  const folder = join(file, "..");
  mkdirSync(join(folder, "covers"));
  cpSync(join(folder, "images"), join(folder, "covers", "images"), { recursive: true });
  const own = { name: "Northline", logo: "../logo.png", colors: { ground: "#0F1B2D", ink: "#F4EFE6", accent: "#FF6B3D" }, fonts: { sans: "inter" } };
  writeFileSync(join(folder, "covers", "cover.json"), JSON.stringify({ ...baseCover, brand: own }));
  const [story] = cover.storyCovers(spec.loadSpec(file));
  assert.equal(story?.loaded.brand.name, baseSpec.brand.name);
  assert.equal(story?.loaded.logoPath, join(folder, "logo.png"));
  // Without its own brand, the inherited logo still resolves from short.json's folder.
  writeFileSync(join(folder, "covers", "cover.json"), JSON.stringify(baseCover));
  assert.equal(cover.storyCovers(spec.loadSpec(file))[0]?.loaded.logoPath, join(folder, "logo.png"));
  // The cover's own brand still applies to its standalone stills.
  writeFileSync(join(folder, "covers", "cover.json"), JSON.stringify({ ...baseCover, brand: own }));
  assert.equal(cover.loadCover(join(folder, "covers", "cover.json")).brand.name, "Northline");
});

test("a push zooms toward the focus, and a pan keeps the centred origin its bounds assume", async () => {
  const origin = async (/** @type {string} */ move) => {
    const loaded = spec.loadSpec(project({ storyCover: "cover.json" }, { art: { ...baseCover.art, focus: [0, 0.5] }, motion: { move } }));
    const html = readFileSync(await scenes.writeScenes(loaded, join(loaded.dir, "out"), engine), "utf8");
    return /class="sc-plate"><img [^>]*style="([^"]*)"/.exec(html)?.[1] ?? "";
  };
  assert.match(await origin("in"), /transform-origin:0% 50%/);
  assert.match(await origin("drift"), /transform-origin:50% 50%/);
});
