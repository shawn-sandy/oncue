// @ts-check
/**
 * Per-video covers: the hook poster takes scene.cover (motif, fill, flip), and cover.mjs picks it from the video's
 * prompt, so videos stop sharing one cover while keeping the poster's style. These pin the spec checks, that different
 * prompts pick different covers and one prompt always the same, that --write touches only the hook's cover, and that
 * the rendered cover frame really changes with the fill.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const script = fileURLToPath(new URL("../../skills/visuals/scripts/cover.mjs", import.meta.url));
const covers = fileURLToPath(new URL("../examples/covers/", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "oncue-covers-"));
after(() => rmSync(dir, { recursive: true, force: true }));
copyFileSync(join(covers, "logo.png"), join(dir, "logo.png"));
const base = JSON.parse(readFileSync(join(covers, "1-agent-skills.json"), "utf8"));

let n = 0;
/** Writes a one-hook spec with this cover and returns its path. @param {unknown} cover */
function specWith(cover) {
  const file = join(dir, `s${n++}.json`);
  writeFileSync(file, JSON.stringify({ ...base, lines: [{ ...base.lines[0], scene: { ...base.lines[0].scene, cover } }] }));
  return file;
}
/** Runs cover.mjs and returns what it printed. @param {string[]} args */
function cover(...args) {
  const r = spawnSync(process.execPath, [script, ...args], { cwd: engine, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}

const PROMPTS = [
  "make an explainer short about agent skills for non-technical Claude users",
  "make an explainer short about our CLI",
  "make an explainer short about agent skills for developers: what a skill is, how it loads on demand, why it beats a long prompt",
  "make an explainer short about agent skills for teams: sharing, versioning and governing skills across an org",
];

test("loadSpec takes a hook cover from its fixed sets and names the field it rejects", () => {
  assert.doesNotThrow(() => spec.loadSpec(specWith({ motif: "orbit", fill: "ink", flip: true })));
  for (const [bad, field] of /** @type {const} */ ([[{ motif: "blob" }, "cover.motif"], [{ fill: "red" }, "cover.fill"], [{ flip: "yes" }, "cover.flip"], [{ hue: 3 }, "cover.hue"], ["grid", "cover"]]))
    assert.throws(() => spec.loadSpec(specWith(bad)), (e) => String(e).includes(field), JSON.stringify(bad));
});

test("the poster carries the cover's motif, fill and side, and defaults to the rings", async () => {
  const html = async (/** @type {unknown} */ c) => readFileSync(await scenes.writeScenes(spec.loadSpec(specWith(c)), join(dir, `out${n}`), engine), "utf8");
  assert.match(await html(undefined), /class="poster m-rings"/);
  const grid = await html({ motif: "grid", fill: "ink", flip: true });
  assert.match(grid, /class="poster m-grid f-ink flip"/);
  assert.match(grid, /<i class="sq tilt"><\/i>/);
});

test("four prompts pick four motifs, and a prompt always picks the same cover", () => {
  const picked = PROMPTS.map((p) => cover(join(covers, "1-agent-skills.json"), "--prompt", p).cover);
  assert.equal(new Set(picked.map((c) => c.motif)).size, 4);
  assert.deepEqual(cover(join(covers, "2-our-cli.json"), "--prompt", PROMPTS[1] ?? "").cover, picked[1]);
});

test("--write sets only the hook's cover and leaves the narration alone", () => {
  const file = specWith(undefined);
  const before = JSON.parse(readFileSync(file, "utf8"));
  const { cover: c } = cover(file, "--prompt", PROMPTS[3] ?? "", "--write");
  const after = JSON.parse(readFileSync(file, "utf8"));
  assert.deepEqual(after.lines[0].scene.cover, c);
  assert.equal(after.lines[0].vo, before.lines[0].vo);
  assert.doesNotThrow(() => spec.loadSpec(file));
});

test("--out renders the cover frame, and the ink fill really paints the poster in ink", async (t) => {
  try { await (await launchBrowser()).close(); } catch (e) { t.skip(`Chromium can't launch: ${String(e).split("\n")[0]}`); return; }
  /** The colour at a spot left of the figure, below the tag. @param {string} file */
  const at = async (file) => { const { data } = await sharp(file).extract({ left: 20, top: 700, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true }); return `#${[...data.subarray(0, 3)].map((v) => v.toString(16).padStart(2, "0")).join("")}`; };
  /** Renders the cover frame of a stack cover with this fill. @param {"accent" | "ink"} fill */
  const render = (fill) => {
    const r = spawnSync(process.execPath, [join(engine, "dist/cli.js"), "stills", specWith({ motif: "stack", fill }), "--at", "0"], { cwd: engine, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    const out = join(dir, `${fill}.png`);
    copyFileSync(r.stdout.split("\n").find((l) => l.endsWith(".png")) ?? "", out);
    return out;
  };
  assert.equal(await at(render("ink")), base.brand.colors.ink);
  assert.equal(await at(render("accent")), base.brand.colors.accent);
  const png = join(dir, "cover.png");
  cover(join(covers, "2-our-cli.json"), "--prompt", PROMPTS[1] ?? "", "--out", png);
  const meta = await sharp(png).metadata();
  assert.deepEqual([meta.width, meta.height], [1080, 1920]);
});
