// @ts-check
/**
 * Per-video covers: the hook poster takes scene.cover (style, fill, flip), and cover.mjs picks it from the video's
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
  assert.doesNotThrow(() => spec.loadSpec(specWith({ style: "orbit", fill: "ink", flip: true })));
  for (const [bad, field] of /** @type {const} */ ([[{ style: "blob" }, "cover.style"], [{ motif: "grid" }, "cover.motif"], [{ fill: "red" }, "cover.fill"], [{ flip: "yes" }, "cover.flip"], [{ hue: 3 }, "cover.hue"], ["grid", "cover"]]))
    assert.throws(() => spec.loadSpec(specWith(bad)), (e) => String(e).includes(field), JSON.stringify(bad));
});

test("the poster carries the cover's style, fill and side, and defaults to the original poster", async () => {
  const html = async (/** @type {unknown} */ c) => readFileSync(await scenes.writeScenes(spec.loadSpec(specWith(c)), join(dir, `out${n}`), engine), "utf8");
  assert.match(await html(undefined), /class="poster s-poster"/);
  const grid = await html({ style: "blueprint", fill: "ink", flip: true });
  assert.match(grid, /class="poster s-blueprint f-ink flip"/);
  assert.match(grid, /<i class="sq tilt"><\/i>/);
});

test("four prompts pick four styles, and a prompt always picks the same cover", () => {
  const picked = PROMPTS.map((p) => cover(join(covers, "1-agent-skills.json"), "--prompt", p).cover);
  assert.equal(new Set(picked.map((c) => c.style)).size, 4);
  assert.deepEqual(cover(join(covers, "2-our-cli.json"), "--prompt", PROMPTS[1] ?? "").cover, picked[1]);
});

test("keywords match whole words, so client is not cli and organize is not org", () => {
  const pick = (/** @type {string} */ p) => cover(join(covers, "1-agent-skills.json"), "--prompt", p).cover.style;
  assert.equal(pick("client onboarding and the context it needs"), "split");
  assert.equal(pick("organize the context of every prompt"), "split");
  assert.equal(pick("deploying with our CLI scripts"), "blueprint");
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

test("inline code in the hook stays readable on an ink cover", async (t) => {
  let browser;
  try { browser = await launchBrowser(); } catch (e) { t.skip(`Chromium can't launch: ${String(e).split("\n")[0]}`); return; }
  try {
    const page = await browser.newPage();
    /** The colour of the sub's inline code and the colour it sits on. @param {object} c */
    const colours = async (c) => {
      const file = specWith(c), s = JSON.parse(readFileSync(file, "utf8"));
      s.lines[0].scene.sub = "Run `oncue` to start";
      writeFileSync(file, JSON.stringify(s));
      await page.goto(`file://${await scenes.writeScenes(spec.loadSpec(file), join(dir, `code${n}`), engine)}`);
      return page.evaluate(() => {
        const code = document.querySelector(".hook .sub .code"), sub = document.querySelector(".hook .sub"), poster = document.querySelector(".poster");
        return code && sub && poster ? [getComputedStyle(code).color, getComputedStyle(poster).backgroundColor, getComputedStyle(sub).color] : [];
      });
    };
    for (const style of ["poster", "blueprint", "burst", "orbit"]) {
      const [code, bg] = await colours({ style, fill: "ink" });
      assert.ok(code && code !== bg, `${style} on ink: code ${code} on ${bg}`);
    }
    // Split puts the text on the ground, off the ink block: the code takes the sub's own dark colour there, not the ground.
    const [splitCode, , splitSub] = await colours({ style: "split", fill: "ink" });
    assert.equal(splitCode, splitSub);
    const g = /** @type {string} */ (base.brand.colors.ground);
    assert.notEqual(splitCode, `rgb(${[1, 3, 5].map((i) => parseInt(g.slice(i, i + 2), 16)).join(", ")})`);
  } finally { await browser.close(); }
});

test("--out renders the cover frame, and the style and fill really change it", async (t) => {
  try { await (await launchBrowser()).close(); } catch (e) { t.skip(`Chromium can't launch: ${String(e).split("\n")[0]}`); return; }
  /** The colour at a spot of a frame. @param {string} file @param {number} left @param {number} top */
  const at = async (file, left, top) => { const { data } = await sharp(file).extract({ left, top, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true }); return `#${[...data.subarray(0, 3)].map((v) => v.toString(16).padStart(2, "0")).join("")}`; };
  /** Renders the cover frame of this cover. @param {object} c */
  const render = (c) => {
    const r = spawnSync(process.execPath, [join(engine, "dist/cli.js"), "stills", specWith(c), "--at", "0"], { cwd: engine, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    const out = join(dir, `frame-${n}.png`);
    copyFileSync(r.stdout.split("\n").find((l) => l.endsWith(".png")) ?? "", out);
    return out;
  };
  const { ink, accent, ground } = base.brand.colors;
  // The poster fills the frame; split fills only the top half and leaves the ground below for ink text.
  const poster = render({ style: "poster" }), split = render({ style: "split" }), splitInk = render({ style: "split", fill: "ink" });
  assert.deepEqual([await at(poster, 20, 700), await at(poster, 20, 1500)], [accent, accent]);
  assert.deepEqual([await at(split, 20, 700), await at(split, 20, 1500)], [accent, ground]);
  assert.equal(await at(splitInk, 20, 700), ink);
  const png = join(dir, "cover.png");
  cover(join(covers, "2-our-cli.json"), "--prompt", PROMPTS[1] ?? "", "--out", png);
  const meta = await sharp(png).metadata();
  assert.deepEqual([meta.width, meta.height], [1080, 1920]);
});
