// @ts-check
/**
 * theme.wash: the story cover's art laid faintly into the ground behind every beat. These pin the spec check (a wash
 * needs a hook with storyCover), the picture itself (the art at the theme's opacity over the ground, cropped to the
 * frame), the video page's layer under the cards, and the deck's slide backgrounds.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import sharp from "sharp";
import cover from "../dist/cover.js";
import deck from "../dist/deck.js";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const sample = fileURLToPath(new URL("../examples/sample/", import.meta.url));
const storyDir = fileURLToPath(new URL("../examples/story-cover/", import.meta.url));
const baseSpec = JSON.parse(readFileSync(join(sample, "short.json"), "utf8"));
const { brand: _own, cta: _cta, ...baseCover } = JSON.parse(readFileSync(join(storyDir, "cover.json"), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-wash-"));
after(() => rmSync(dir, { recursive: true, force: true }));

let n = 0;
/**
 * A project folder: the sample spec with `theme`, its hook opening on the example cover when `story` is true.
 * @param {Record<string, unknown>} theme @param {boolean} [story] @param {{ width: number, height: number }} [format]
 */
function project(theme, story = true, format) {
  const folder = join(dir, `p${n++}`);
  mkdirSync(folder);
  copyFileSync(join(sample, "logo.png"), join(folder, "logo.png"));
  cpSync(join(storyDir, "images"), join(folder, "images"), { recursive: true });
  writeFileSync(join(folder, "cover.json"), JSON.stringify(baseCover));
  const lines = baseSpec.lines.map((/** @type {any} */ l) => l.scene.kind === "hook" && story ? { ...l, scene: { ...l.scene, cover: undefined, storyCover: "cover.json" } } : l);
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify({ ...baseSpec, ...(format ? { format } : {}), theme: { ...baseSpec.theme, ...theme }, lines }));
  return file;
}

test("theme.wash takes none, faint or light, and needs a hook that opens on a story cover", () => {
  for (const wash of ["none", "faint", "light"]) assert.doesNotThrow(() => spec.loadSpec(project({ wash })), wash);
  assert.equal(spec.look(spec.loadSpec(project({ wash: "faint" })).spec).wash, 0.07);
  assert.equal(spec.look(spec.loadSpec(project({})).spec).wash, 0);
  assert.throws(() => spec.loadSpec(project({ wash: "heavy" })), /theme\.wash: must be one of none, faint, light/);
  assert.throws(() => spec.loadSpec(project({ wash: "faint" }, false)), /theme\.wash: needs a hook beat with storyCover/);
  assert.doesNotThrow(() => spec.loadSpec(project({ wash: "none" }, false)));
});

test("the wash is the cover's art at the theme's opacity over the ground, cut to the frame", async () => {
  const loaded = spec.loadSpec(project({ wash: "faint" }));
  const stories = cover.storyCovers(loaded);
  const ground = loaded.spec.brand.colors.ground;
  const size = { width: 108, height: 192 };
  const png = await cover.washPng(stories, ground, 0.07, size);
  assert.ok(png);
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [108, 192, 3]);
  // Every pixel sits within 7% of the ground: the art can move it at most that far.
  const g = [1, 3, 5].map((i) => parseInt(ground.slice(i, i + 2), 16));
  let moved = 0;
  for (let i = 0; i < data.length; i++) {
    const d = Math.abs((data[i] ?? 0) - (g[i % 3] ?? 0));
    assert.ok(d <= Math.ceil(255 * 0.07) + 1, `pixel ${i} is ${d} from the ground`);
    if (d > 2) moved++;
  }
  assert.ok(moved > data.length / 20, "the art shows through");
  assert.equal(await cover.washPng(stories, ground, 0, size), null);
  assert.equal(await cover.washPng([], ground, 0.07, size), null);
});

test("the video page lays the wash under the glows and the cards, and drops it when the theme turns it off", async () => {
  const on = spec.loadSpec(project({ wash: "light" }));
  const out = join(on.dir, "out");
  const html = readFileSync(await scenes.writeScenes(on, out, engine), "utf8");
  assert.match(html, /<div id="stage"[^>]*><div class="oc-wash"><\/div>/);
  assert.match(html, /\.oc-wash\{[^}]*url\(images\/wash\.png\)/);
  const meta = await sharp(join(out, "images", "wash.png")).metadata();
  assert.deepEqual([meta.width, meta.height], [1080, 1920]);
  // The same build folder, rebuilt without a wash, loses the layer and the stale picture.
  writeFileSync(join(on.dir, "short.json"), JSON.stringify({ ...JSON.parse(readFileSync(join(on.dir, "short.json"), "utf8")), theme: { wash: "none" } }));
  const html2 = readFileSync(await scenes.writeScenes(spec.loadSpec(join(on.dir, "short.json")), out, engine), "utf8");
  assert.doesNotMatch(html2, /class="oc-wash"/);
  assert.equal(existsSync(join(out, "images", "wash.png")), false);
});

test("every deck slide takes the wash as its background, in portrait and landscape", async () => {
  for (const format of [undefined, { width: 1920, height: 1080 }]) {
    const loaded = spec.loadSpec(project({ wash: "faint" }, true, format));
    const out = join(loaded.dir, "deck.pptx");
    await deck.writeDeck(loaded, out);
    const zip = await JSZip.loadAsync(readFileSync(out));
    const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    assert.equal(slides.length, baseSpec.lines.length);
    for (const f of slides) assert.match(await zip.file(f)?.async("string") ?? "", /<p:bg><p:bgPr><a:blipFill/, f);
  }
  const plain = spec.loadSpec(project({}));
  await deck.writeDeck(plain, join(plain.dir, "deck.pptx"));
  const zip = await JSZip.loadAsync(readFileSync(join(plain.dir, "deck.pptx")));
  assert.doesNotMatch(await zip.file("ppt/slides/slide2.xml")?.async("string") ?? "", /<a:blipFill/);
});

test("the wash takes grayscale art and a custom format whose stage is not whole pixels", async () => {
  const loaded = spec.loadSpec(project({ wash: "faint" }));
  const stories = cover.storyCovers(loaded);
  const art = join(loaded.dir, stories[0].loaded.cover.art.src);
  writeFileSync(art, await sharp({ create: { width: 64, height: 64, channels: 3, background: "#404040" } }).grayscale().toColourspace("b-w").png().toBuffer());
  assert.equal((await sharp(art).metadata()).channels, 1);
  const png = await cover.washPng(stories, loaded.spec.brand.colors.ground, 0.07, { width: 1080, height: 1920.24 });
  assert.ok(png);
  const meta = await sharp(png).metadata();
  assert.deepEqual([meta.width, meta.height, meta.channels], [1080, 1920, 3]);
  const odd = spec.loadSpec(project({ wash: "faint" }, true, { width: 1000, height: 1778 }));
  await assert.doesNotReject(scenes.writeScenes(odd, join(odd.dir, "out"), engine));
  await assert.doesNotReject(deck.writeDeck(odd, join(odd.dir, "deck.pptx")));
});
