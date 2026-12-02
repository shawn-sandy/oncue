// @ts-check
/** The threejs skill's sample scene renders through its script: a real, non-blank PNG, the same for the same t. */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

/** @param {string} name @param {string} query @param {string} [specFile] short.json, the optional last argument @param {NodeJS.ProcessEnv} [env] */
function render(name, query, specFile, env = process.env) {
  const out = join(dir, `${name}.png`);
  const args = [join(skill, "scripts/render.mjs"), join(skill, "assets/scene.html"), out, "640", "360", query, ...(specFile ? [specFile] : [])];
  const r = spawnSync(process.execPath, args, { cwd: engine, encoding: "utf8", env });
  return { out, ...r };
}
const hash = (/** @type {string} */ f) => createHash("sha256").update(readFileSync(f)).digest("hex");

for (const recipe of ["hero", "network", "stack", "bars", "burst", "wave"]) {
  test(`recipe ${recipe} renders a non-blank frame at the requested size`, async (t) => {
    if (unavailable) { t.skip(unavailable); return; }
    const r = render(recipe, `recipe=${recipe}&t=1.5${recipe === "bars" ? "&values=12,30,21,44" : ""}`);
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

// Style from short.json (the optional last argument): colours, theme.background and theme.stroke, with explicit query values winning.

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

test("short.json paints the background in brand.colors.card", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const r = render("spec-card", `recipe=hero`, spec({ card: "#f4e1c8" }));
  assert.equal(r.status, 0, r.stderr);
  assert.ok(near(await pixel(r.out, 2, 2), [0xf4, 0xe1, 0xc8]), `corner is ${await pixel(r.out, 2, 2)}`);
});

test("an explicit bg wins over the spec's card colour", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const r = render("spec-bg", `recipe=hero&bg=102030`, spec({ card: "#f4e1c8" }));
  assert.equal(r.status, 0, r.stderr);
  assert.ok(near(await pixel(r.out, 2, 2), [0x10, 0x20, 0x30]), `corner is ${await pixel(r.out, 2, 2)}`);
});

test("theme.background glow lights the space around the subject; flat leaves it the card colour", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const flat = render("spec-flat", `recipe=hero`, spec({ card: "#101418", highlight: "#38bdf8" }, { background: "flat" }));
  const glow = render("spec-glow", `recipe=hero`, spec({ card: "#101418", highlight: "#38bdf8" }, { background: "glow" }));
  for (const r of [flat, glow]) assert.equal(r.status, 0, r.stderr);
  // Left of the object, inside the glow, outside the shell.
  assert.ok(near(await pixel(flat.out, 110, 180), [0x10, 0x14, 0x18]), `flat is ${await pixel(flat.out, 110, 180)}`);
  const g = await pixel(glow.out, 110, 180);
  assert.ok((g[2] ?? 0) > 0x18 + 10, `glow pixel ${g} is not lit by the highlight`);
});

test("theme.stroke bold draws the wireframe stronger than hairline", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const mean = async (/** @type {string} */ f) => (await sharp(f).stats()).channels.reduce((s, c) => s + c.mean, 0);
  const thin = render("spec-hair", `recipe=network`, spec({ card: "#101418" }, { stroke: "hairline" }));
  const bold = render("spec-bold", `recipe=network`, spec({ card: "#101418" }, { stroke: "bold" }));
  for (const r of [thin, bold]) assert.equal(r.status, 0, r.stderr);
  assert.ok(await mean(bold.out) > await mean(thin.out), "bold lines are not brighter than hairline");
});

test("a spec that does not load fails, naming the field", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const r = render("spec-bad", `recipe=hero`, spec({ card: "red" }));
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /brand\.colors\.card/);
});

test("a short.json path with +, & and # in it is read as written", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const folder = join(dir, "C++ & #demo");
  mkdirSync(folder);
  copyFileSync(spec({ card: "#f4e1c8" }), join(folder, "short.json"));
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const r = render("spec-odd-path", "recipe=hero", join(folder, "short.json"));
  assert.equal(r.status, 0, r.stderr);
  assert.ok(near(await pixel(r.out, 2, 2), [0xf4, 0xe1, 0xc8]), `corner is ${await pixel(r.out, 2, 2)}`);
});

test("an empty or negative t is refused instead of drawing frame 0", (t) => {
  for (const q of ["recipe=stack&t=", "recipe=stack&t=-1", "recipe=stack&t=abc"]) {
    const r = render("bad-t", q);
    assert.equal(r.status, 2, `${q} exited ${r.status}`);
    assert.match(r.stderr, /t must be/);
  }
});

test("a browser that will not launch fails in one line and leaves no temporary folder", () => {
  const tmp = join(dir, "tmp-launch");
  mkdirSync(tmp);
  const r = render("no-browser", "recipe=hero", undefined, { ...process.env, TMPDIR: tmp, ONCUE_CHROMIUM_PATH: join(dir, "no-such-chromium") });
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.stderr, /^\s+at /m, "stack trace instead of a one-line error");
  // Playwright leaves its own artifacts folders here on a failed launch; only ours must be gone.
  assert.deepEqual(readdirSync(tmp).filter((f) => f.startsWith("oncue-three-")), []);
});

// Shaped to the beat: beat=N with short.json picks the recipe from the scene kind and the count from its items.

const sampleSpec = fileURLToPath(new URL("short.json", example));
/** Count of lit pixels (differing from the corner colour). @param {string} file */
async function lit(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const [r0 = 0, g0 = 0, b0 = 0] = data;
  let n = 0;
  for (let i = 0; i < data.length; i += info.channels) if (Math.abs((data[i] ?? 0) - r0) + Math.abs((data[i + 1] ?? 0) - g0) + Math.abs((data[i + 2] ?? 0) - b0) > 30) n++;
  return n;
}

test("beat=N takes the recipe from the scene kind and the count from its items", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  // Sample beats: 2 list (3 items), 4 chat (4 turns), 5 steps (3 steps), 7 grid (6 tiles), 1 hook, 6 media.
  for (const [beat, want] of /** @type {const} */ ([[2, "recipe=network n=3 pick=3"], [4, "recipe=network n=4 pick=4"], [5, "recipe=stack n=3 pick=3"], [7, "recipe=network n=6 pick=6"], [1, "recipe=hero"], [6, "recipe=wave"]])) {
    const r = render(`beat-${beat}`, `beat=${beat}`, sampleSpec);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(`shape: ${want}\\b`), `beat ${beat}: ${r.stdout}`);
  }
});

test("recipe=, n= and pick= in the query win over the beat", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const r = render("beat-override", "beat=7&recipe=stack&n=2&pick=1", sampleSpec);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /shape: recipe=stack n=2 pick=1\b/);
});

test("a beat that is out of range, or given without short.json, fails naming the problem", () => {
  const far = render("beat-far", "beat=99", sampleSpec);
  assert.equal(far.status, 2);
  assert.match(far.stderr, /beat 99 .*9 beats/);
  const bare = render("beat-bare", "beat=2");
  assert.equal(bare.status, 2);
  assert.match(bare.stderr, /beat= needs short\.json/);
});

test("more items draw more: stack and network grow with n", async (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  for (const recipe of ["stack", "network"]) {
    const few = render(`${recipe}-few`, `recipe=${recipe}&n=2`), many = render(`${recipe}-many`, `recipe=${recipe}&n=8`);
    for (const r of [few, many]) assert.equal(r.status, 0, r.stderr);
    assert.ok(await lit(many.out) > (await lit(few.out)) * 1.3, `${recipe} n=8 is not visibly bigger than n=2`);
  }
});

test("pick= changes which item stands out", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const a = render("pick-1", "recipe=stack&n=4&pick=1"), b = render("pick-4", "recipe=stack&n=4&pick=4");
  for (const r of [a, b]) assert.equal(r.status, 0, r.stderr);
  assert.notEqual(hash(a.out), hash(b.out));
});

test("an n or pick outside its range is refused", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  for (const q of ["recipe=stack&n=0", "recipe=stack&n=13", "recipe=network&n=abc", "recipe=stack&n=4&pick=5"]) {
    const r = render("bad-n", q);
    assert.notEqual(r.status, 0, `${q} rendered`);
    assert.match(r.stderr, /(n|pick) must be/, q);
  }
});

test("bars draws only sourced values: missing, empty or non-numeric values are refused, zero is kept", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  for (const q of ["recipe=bars", "recipe=bars&values=", "recipe=bars&values=3,abc,8", "recipe=bars&values=3,,8", "recipe=bars&values=3,-1"]) {
    const r = render("bars-bad", q);
    assert.notEqual(r.status, 0, `${q} rendered`);
    assert.match(r.stderr, /bars needs values=|values must be numbers/, q);
  }
  const zero = render("bars-zero", "recipe=bars&values=0,4");
  assert.equal(zero.status, 0, zero.stderr);
});

test("an unknown recipe fails, naming the recipes", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const r = render("bad", "recipe=nope");
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /unknown recipe "nope": use hero, network/);
});
