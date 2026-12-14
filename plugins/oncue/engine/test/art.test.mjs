// @ts-check
/**
 * Art direction (brand.art): one style per project for every generated picture. These pin the field checks, that the
 * prompt carries the style, the person's words, the brand colours, the framing and every thing to avoid, that a cover
 * inherits the style from short.json, and the `art` command's routes and errors.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import art from "../dist/art.js";
import cover from "../dist/cover.js";
import spec from "../dist/spec.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const sample = fileURLToPath(new URL("../examples/sample/", import.meta.url));
const storyDir = fileURLToPath(new URL("../examples/story-cover/", import.meta.url));
const baseSpec = JSON.parse(readFileSync(join(sample, "short.json"), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-art-"));
after(() => rmSync(dir, { recursive: true, force: true }));

let n = 0;
/** A folder holding the sample spec with this brand.art, and the example cover without a brand. @param {unknown} brandArt @param {Record<string, unknown>} [format] */
function project(brandArt, format) {
  const folder = join(dir, `p${n++}`);
  mkdirSync(folder);
  copyFileSync(join(sample, "logo.png"), join(folder, "logo.png"));
  cpSync(join(storyDir, "images"), join(folder, "images"), { recursive: true });
  const { brand: _b, ...c } = JSON.parse(readFileSync(join(storyDir, "cover.json"), "utf8"));
  writeFileSync(join(folder, "cover.json"), JSON.stringify(c));
  writeFileSync(join(folder, "short.json"), JSON.stringify({ ...baseSpec, ...(format ? { format } : {}), brand: { ...baseSpec.brand, art: brandArt } }));
  return folder;
}
const cli = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [join(engine, "dist", "cli.js"), ...args], { encoding: "utf8" });
const colors = { ground: "#0F1B2D", ink: "#F4EFE6", accent: "#FF6B3D" };

test("brand.art is checked field by field and names the field to fix", () => {
  assert.doesNotThrow(() => spec.loadSpec(join(project({ style: "flat-vector", notes: "Bold shapes", avoid: ["people"] }), "short.json")));
  assert.doesNotThrow(() => spec.loadSpec(join(project(undefined), "short.json")));
  for (const [bad, field] of /** @type {const} */ ([
    [{ style: "anime" }, "brand.art.style"], [{}, "brand.art.style"], ["photo", "brand.art"],
    [{ style: "print", notes: "" }, "brand.art.notes"], [{ style: "print", notes: "x".repeat(401) }, "brand.art.notes"],
    [{ style: "print", avoid: "people" }, "brand.art.avoid"], [{ style: "print", avoid: [""] }, "brand.art.avoid"],
    [{ style: "print", mood: "calm" }, "brand.art.mood"],
  ])) assert.throws(() => spec.loadSpec(join(project(bad), "short.json")), (e) => String(e).includes(field), JSON.stringify(bad));
});

test("the prompt carries the shot, style, the person's words, the colours, the framing and every thing to avoid", () => {
  const p = art.artPrompt({ shot: "A runner on a bridge at dusk.", art: { style: "clean-3d", notes: "Quiet and hopeful.", avoid: ["rain"] }, colors, frame: "cover" });
  assert.match(p.prompt, /^A runner on a bridge at dusk\. Style: minimal 3D render/);
  assert.match(p.prompt, /Direction: Quiet and hopeful\. Colour: /);
  for (const c of Object.values(colors)) assert.ok(p.prompt.includes(c), c);
  assert.ok(p.prompt.includes(art.ART_FRAMES.cover));
  for (const a of ["glossy plastic", "rain", ...art.ALWAYS_AVOID]) assert.ok(p.avoid.includes(a), a);
  assert.equal(p.negative, p.avoid.join(", "));
  assert.equal(new Set(p.avoid).size, p.avoid.length);
  // No style: the colours, framing and shared avoid list still apply.
  const bare = art.artPrompt({ shot: "A desk", colors, frame: "16:9" });
  assert.doesNotMatch(bare.prompt, /Style:|Direction:/);
  assert.deepEqual(bare.avoid, [...art.ALWAYS_AVOID]);
});

test("a cover inherits the project's art style from short.json, and a standalone cover names its own", () => {
  const folder = project({ style: "print" });
  assert.equal(cover.loadCover(join(folder, "cover.json")).brand.art?.style, "print");
  const own = JSON.parse(readFileSync(join(storyDir, "cover.json"), "utf8"));
  writeFileSync(join(folder, "solo.json"), JSON.stringify({ ...own, brand: { ...own.brand, logo: "logo.png", art: { style: "line-art" } } }));
  assert.equal(cover.loadCover(join(folder, "solo.json")).brand.art?.style, "line-art");
  writeFileSync(join(folder, "bad.json"), JSON.stringify({ ...own, brand: { ...own.brand, logo: "logo.png", art: { style: "oil" } } }));
  assert.throws(() => cover.loadCover(join(folder, "bad.json")), /cover\.json brand\.art\.style/);
});

test("the art command frames by the file and the format, and warns when no style is set", () => {
  const tall = project({ style: "editorial-photo" }), wide = project({ style: "editorial-photo" }, { width: 1920, height: 1080 });
  const json = (/** @type {string[]} */ ...a) => { const r = cli("art", ...a, "--json"); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };
  assert.equal(json(join(tall, "short.json"), "--shot", "a desk").frame, "9:16");
  assert.equal(json(join(wide, "short.json"), "--shot", "a desk").frame, "16:9");
  assert.equal(json(join(tall, "cover.json"), "--shot", "a desk").frame, "cover");
  assert.equal(json(join(tall, "short.json"), "--shot", "a desk", "--frame", "1:1").frame, "1:1");
  const plain = cli("art", join(tall, "short.json"), "--shot", "a desk");
  assert.match(plain.stdout, /^a desk\. Style: editorial documentary photograph/);
  assert.match(cli("art", join(project(undefined), "short.json"), "--shot", "a desk").stderr, /brand\.art is not set/);
  assert.match(cli("art", join(tall, "short.json")).stderr, /art needs --shot/);
  assert.match(cli("art", join(tall, "short.json"), "--shot", "x", "--frame", "4:3").stderr, /--frame must be one of/);
});

test("the art command builds a cover's prompt before its pictures exist", () => {
  const folder = project({ style: "print" });
  rmSync(join(folder, "images"), { recursive: true, force: true });
  const r = cli("art", join(folder, "cover.json"), "--shot", "a runner at dusk", "--json");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).style, "print");
  // A standalone cover with its own brand and no pictures yet.
  const own = JSON.parse(readFileSync(join(storyDir, "cover.json"), "utf8"));
  writeFileSync(join(folder, "solo.json"), JSON.stringify({ ...own, brand: { ...own.brand, logo: "logo.png", art: { style: "line-art" } } }));
  const solo = cli("art", join(folder, "solo.json"), "--shot", "a runner", "--json");
  assert.equal(solo.status, 0, solo.stderr);
  assert.equal(JSON.parse(solo.stdout).style, "line-art");
});
