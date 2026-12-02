// @ts-check
/** The threejs skill's sample scene renders through its script: a real, non-blank PNG, the same for the same t. */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const skill = fileURLToPath(new URL("../../skills/threejs/", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "oncue-three-test-"));
after(() => rmSync(dir, { recursive: true, force: true }));
let unavailable = "";
before(async () => {
  try { await (await launchBrowser()).close(); } catch (error) { unavailable = `Browser prerequisite: ${String(error).split("\n")[0]}`; }
});

/** @param {string} name @param {string} query */
function render(name, query) {
  const out = join(dir, `${name}.png`);
  const r = spawnSync(process.execPath, [join(skill, "scripts/render.mjs"), join(skill, "assets/scene.html"), out, "640", "360", query], { cwd: engine, encoding: "utf8" });
  return { out, ...r };
}
const hash = (/** @type {string} */ f) => createHash("sha256").update(readFileSync(f)).digest("hex");

for (const recipe of ["hero", "network", "stack", "bars", "burst", "wave"]) {
  test(`recipe ${recipe} renders a non-blank frame at the requested size`, async (t) => {
    if (unavailable) { t.skip(unavailable); return; }
    const r = render(recipe, `recipe=${recipe}&t=1.5`);
    assert.equal(r.status, 0, r.stderr);
    const { width, height } = await sharp(r.out).metadata();
    assert.deepEqual([width, height], [640, 360]);
    const { channels } = await sharp(r.out).stats();
    assert.ok(channels.some((c) => c.stdev > 3), "frame is a flat colour: the scene drew nothing");
  });
}

test("the same t renders the same PNG, and a different t a different one", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const a = render("a", "recipe=stack&t=0.5"), b = render("b", "recipe=stack&t=0.5"), c = render("c", "recipe=stack&t=2");
  for (const r of [a, b, c]) assert.equal(r.status, 0, r.stderr);
  assert.equal(hash(a.out), hash(b.out));
  assert.notEqual(hash(a.out), hash(c.out));
});

test("the landed stack is centred in the frame", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const r = render("stack-centre", "recipe=stack&t=2");
  assert.equal(r.status, 0, r.stderr);
  const { data, info } = await sharp(r.out).raw().toBuffer({ resolveWithObject: true });
  const [r0 = 0, g0 = 0, b0 = 0] = data;
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * info.channels;
    if (Math.abs((data[i] ?? 0) - r0) + Math.abs((data[i + 1] ?? 0) - g0) + Math.abs((data[i + 2] ?? 0) - b0) > 30) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  assert.ok(x1 >= 0, "nothing drawn");
  const dx = (x0 + x1) / 2 / info.width - 0.5, dy = (y0 + y1) / 2 / info.height - 0.5;
  assert.ok(Math.abs(dx) < 0.025 && Math.abs(dy) < 0.025, `stack is off centre by ${dx.toFixed(3)}, ${dy.toFixed(3)} of the frame`);
});

// Style from short.json (spec=): colours, theme.background and theme.stroke, with explicit query values winning.

const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
let specs = 0;
/** Writes the sample spec with these brand colours and theme into its own folder; returns the short.json path. @param {Record<string, string>} colors @param {Record<string, string>} theme */
function spec(colors, theme = {}) {
  const folder = join(dir, `spec-${specs++}`);
  mkdirSync(folder);
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify({ ...sample, brand: { ...sample.brand, colors: { ...sample.brand.colors, ...colors } }, theme }));
  return file;
}
/** RGB at a pixel. @param {string} file @param {number} x @param {number} y */
async function pixel(file, x, y) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
}
const near = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a.every((v, i) => Math.abs(v - (b[i] ?? 0)) <= 2);

test("spec= paints the background in brand.colors.card", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const r = render("spec-card", `recipe=hero&spec=${encodeURIComponent(spec({ card: "#f4e1c8" }))}`);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(near(await pixel(r.out, 2, 2), [0xf4, 0xe1, 0xc8]), `corner is ${await pixel(r.out, 2, 2)}`);
});

test("an explicit bg wins over the spec's card colour", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const r = render("spec-bg", `recipe=hero&bg=102030&spec=${encodeURIComponent(spec({ card: "#f4e1c8" }))}`);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(near(await pixel(r.out, 2, 2), [0x10, 0x20, 0x30]), `corner is ${await pixel(r.out, 2, 2)}`);
});

test("theme.background glow lights the space around the subject; flat leaves it the card colour", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const flat = render("spec-flat", `recipe=hero&spec=${encodeURIComponent(spec({ card: "#101418", highlight: "#38bdf8" }, { background: "flat" }))}`);
  const glow = render("spec-glow", `recipe=hero&spec=${encodeURIComponent(spec({ card: "#101418", highlight: "#38bdf8" }, { background: "glow" }))}`);
  for (const r of [flat, glow]) assert.equal(r.status, 0, r.stderr);
  // Left of the object, inside the glow, outside the shell.
  assert.ok(near(await pixel(flat.out, 110, 180), [0x10, 0x14, 0x18]), `flat is ${await pixel(flat.out, 110, 180)}`);
  const g = await pixel(glow.out, 110, 180);
  assert.ok((g[2] ?? 0) > 0x18 + 10, `glow pixel ${g} is not lit by the highlight`);
});

test("theme.stroke bold draws the wireframe stronger than hairline", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const mean = async (/** @type {string} */ f) => (await sharp(f).stats()).channels.reduce((s, c) => s + c.mean, 0);
  const thin = render("spec-hair", `recipe=network&spec=${encodeURIComponent(spec({ card: "#101418" }, { stroke: "hairline" }))}`);
  const bold = render("spec-bold", `recipe=network&spec=${encodeURIComponent(spec({ card: "#101418" }, { stroke: "bold" }))}`);
  for (const r of [thin, bold]) assert.equal(r.status, 0, r.stderr);
  assert.ok(await mean(bold.out) > await mean(thin.out), "bold lines are not brighter than hairline");
});

test("a spec that does not load fails, naming the field", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const r = render("spec-bad", `recipe=hero&spec=${encodeURIComponent(spec({ card: "red" }))}`);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /brand\.colors\.card/);
});

test("an unknown recipe fails, naming the recipes", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const r = render("bad", "recipe=nope");
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /unknown recipe "nope": use hero, network/);
});
