// @ts-check
/** The threejs skill's sample scene renders through its script: a real, non-blank PNG, the same for the same t. */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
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

test("an unknown recipe fails, naming the recipes", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const r = render("bad", "recipe=nope");
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /unknown recipe "nope": use hero, network/);
});
