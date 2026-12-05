// @ts-check
/**
 * The diagram lane: diagram.mjs turns a grid, list or steps beat into an html beat whose SVG draws one branch per item
 * on that item's own cue word. Tests pin what the prototype got wrong (engine class clash, connectors that stop short of
 * their rows) and the visible promise: full frame, drawn on cue, no fit-guard shrink.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import timeline from "../dist/timeline.js";
import capture from "../dist/capture.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const script = fileURLToPath(new URL("../../skills/visuals/scripts/diagram.mjs", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const SAMPLE = fileURLToPath(new URL("short.json", example));
const sample = JSON.parse(readFileSync(SAMPLE, "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-diagram-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** @param {string[]} args */
const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: engine, encoding: "utf8" });
/** Prints and parses the scene for a sample beat (1-based). @param {number} beat */
function scene(beat) {
  const r = run(SAMPLE, String(beat));
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}
/** The items a beat draws, with their cue and the text that must reach the deck. @param {number} beat */
function items(beat) {
  const s = sample.lines[beat - 1].scene;
  return s.kind === "grid" ? s.tiles.map((/** @type {any} */ t) => ({ text: t.label, cue: t.cue }))
    : s.kind === "list" ? s.items.map((/** @type {any} */ t) => ({ text: t.title, cue: t.cue }))
    : s.steps.map((/** @type {any} */ t) => ({ text: t.title, cue: t.cue }));
}

// Structure: no browser needed

for (const [beat, kind] of [[2, "list"], [5, "steps"], [7, "grid"]]) {
  test(`beat ${beat} (${kind}) becomes an html beat with one cue-drawn branch per item, in both layouts`, () => {
    const sc = scene(beat), want = items(beat);
    assert.equal(sc.kind, "html");
    assert.deepEqual(sc.points, [...want.map((i) => i.text), ...(sample.lines[beat - 1].scene.result ? [sample.lines[beat - 1].scene.result.text] : [])]);
    const svgs = sc.html.split("<svg").slice(1);
    assert.equal(svgs.length, 2, "one svg for portrait, one for landscape");
    for (const svg of svgs) {
      const paths = [...svg.matchAll(/<path\b[^>]*>/g)].map((m) => m[0]).filter((p) => p.includes('data-fx="draw"'));
      assert.equal(paths.length, want.length);
      paths.forEach((p, i) => {
        const name = /data-cue="([^"]+)"/.exec(p)?.[1] ?? "";
        assert.deepEqual(sc.cues[name], want[i]?.cue, `branch ${i} must reuse its item's cue`);
      });
    }
  });

  test(`beat ${beat}: every class is ocx- and none is a engine blob class`, () => {
    const sc = scene(beat);
    const classes = [...sc.html.matchAll(/class="([^"]*)"/g)].flatMap((m) => (m[1] ?? "").split(/\s+/)).filter(Boolean);
    assert.ok(classes.length > 0);
    for (const c of classes) assert.match(c, /^ocx-/, `class ${c}`);
    assert.doesNotMatch(sc.css, /\.b[123]\b/);
    assert.doesNotMatch(sc.html, /class="[^"]*\bb[123]\b/);
  });

  test(`beat ${beat}: each branch ends at the vertical centre of its row`, () => {
    const sc = scene(beat);
    const rows = [...sc.html.matchAll(/data-row="(\d+)"[^>]*style="top:([\d.]+)%/g)].map((m) => Number(m[2]));
    assert.equal(rows.length, items(beat).length);
    for (const svg of sc.html.split("<svg").slice(1)) {
      const ends = [...svg.matchAll(/<path\b[^>]*\sd="([^"]+)"/g)].map((m) => Number((m[1] ?? "").trim().split(/[\s,]+/).at(-1)));
      assert.deepEqual(ends, rows);
    }
  });
}

test("the {accent} mark in a title becomes the accent span", () => {
  const sc = scene(2);
  assert.match(sc.html, /<h2[^>]*>[^<]*<span class="ocx-hi">[^<]+<\/span>/);
  assert.doesNotMatch(/<h2[^>]*>(.*?)<\/h2>/.exec(sc.html)?.[1] ?? "{", /[{}]/);
});

test("a steps beat keeps its result: text, cue and deck point", () => {
  const sc = scene(5), want = sample.lines[4].scene.result;
  assert.deepEqual(sc.cues["result"], want.cue);
  assert.match(sc.html, /data-cue="result"/);
  assert.ok(sc.html.includes(want.text));
  assert.equal(sc.points.at(-1), want.text);
});

test("--layout without a valid value is refused", () => {
  assert.equal(run(SAMPLE, "2", "--layout").status, 2);
  assert.equal(run(SAMPLE, "2", "--layout=flow").status, 2);
});

test("a card beat is refused, naming the supported kinds", () => {
  const r = run(SAMPLE, "3");
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /grid, list, steps/);
});

test("--write replaces only that beat's scene and leaves vo alone", () => {
  const folder = join(dir, "write");
  mkdirSync(folder);
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify(sample));
  const r = run(file, "7", "--write");
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(out.lines[6].scene.kind, "html");
  assert.deepEqual(out.lines.map((/** @type {any} */ l) => l.vo), sample.lines.map((/** @type {any} */ l) => l.vo));
  assert.deepEqual(out.lines.filter((/** @type {any} */ _, /** @type {number} */ i) => i !== 6), sample.lines.filter((/** @type {any} */ _, /** @type {number} */ i) => i !== 6));
  const check = spawnSync(process.execPath, ["dist/cli.js", "check", file], { cwd: engine, encoding: "utf8" });
  assert.equal(check.status, 0, check.stdout + check.stderr);
});

// Browser

let browser = /** @type {import("playwright").Browser | undefined} */ (undefined);
let unavailable = "";
before(async () => { try { browser = await (await import("playwright")).chromium.launch(capture.launchOptions()); } catch (e) { unavailable = `Chromium can't launch: ${String(e).split("\n")[0]}`; } });
after(async () => { await browser?.close(); });

/** Writes the sample with one beat turned into a diagram, as a folder of its own, and returns the short.json path. @param {number} beat @param {{width:number,height:number}} [format] */
function diagramCopy(beat, format) {
  const folder = mkdtempSync(join(dir, "d-"));
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const file = join(folder, "short.json");
  writeFileSync(file, JSON.stringify(format ? { ...sample, format } : sample));
  const r = run(file, String(beat), "--write");
  assert.equal(r.status, 0, r.stderr);
  return file;
}

/** Opens the scenes page of a short.json and returns a probe: render t, read a value back. @param {string} file */
async function open(file) {
  if (!browser) throw new Error("no browser");
  const loaded = spec.loadSpec(file);
  const est = timeline.estimateWords(loaded.spec);
  const tl = timeline.buildTimeline(loaded.spec, est.words, est.seconds);
  const out = await scenes.writeScenes(loaded, join(dirname(file), "out"), engine);
  const f = loaded.spec.format;
  const p = await browser.newPage({ viewport: { width: f.width, height: f.height } });
  await p.addInitScript(`window.TIMELINE = ${JSON.stringify(tl)};`);
  await p.goto(`file://${out}`);
  await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
  const bootError = await p.evaluate(() => /** @type {any} */ (window).bootError);
  if (bootError) throw new Error(bootError);
  return { tl, probe: (/** @type {number} */ t, /** @type {string} */ read) => p.evaluate(([tt, r]) => { /** @type {any} */ (window).renderAt(tt); return (0, eval)(r); }, /** @type {[number, string]} */ ([t, read])) };
}

const ROOT = (/** @type {number} */ i) => `document.querySelectorAll('#stage > section.scene')[${i}].querySelector('.ocx-root')`;

for (const [name, format] of [["portrait", undefined], ["landscape", { width: 1920, height: 1080 }]]) {
  test(`${name}: the diagram fills the frame and draws branches on their cue words`, async (t) => {
    if (unavailable) return t.skip(unavailable);
    const { tl, probe } = await open(diagramCopy(7, format));
    const sc = tl.scenes[6];
    assert.ok(sc);
    const [c0, c1, c2] = [sc.cues["i0"], sc.cues["i1"], sc.cues["i2"]];
    assert.ok(c0 !== undefined && c1 !== undefined && c2 !== undefined, "cues i0..i2 exist");
    const w = format?.width ?? 1080, h = format?.height ?? 1920;
    const mid = c2 - 0.01; // branch 2 has had its time; branch 3 has not started
    const box = await probe(mid, `(() => { const e = ${ROOT(6)}; return [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight, getComputedStyle(e).opacity]; })()`);
    assert.deepEqual(box.slice(0, 4).map(Math.round), [0, 0, w, h], "layout box, which the scene's slow zoom does not change");
    assert.equal(Number(box[4]), 1);
    const offsets = await probe(mid, `[...${ROOT(6)}.querySelectorAll('${name === "portrait" ? ".ocx-p" : ".ocx-l"} path')].map((p) => Number(p.style.strokeDashoffset))`);
    assert.equal(offsets[0], 0, "branch 1 is drawn");
    assert.equal(offsets[1], 0, "branch 2 is drawn");
    assert.ok(offsets[2] > 0, "branch 3 waits for its word");
  });

  test(`${name}: every branch ends at the left edge of its row once settled`, async (t) => {
    if (unavailable) return t.skip(unavailable);
    const { tl, probe } = await open(diagramCopy(7, format));
    const sc = tl.scenes[6];
    assert.ok(sc);
    const last = Math.max(...Object.entries(sc.cues).filter(([k]) => k.startsWith("i")).map(([, v]) => v));
    const settled = sc.end - 0.05;
    assert.ok(settled >= last + 0.3, "the last row (dur 0.3) has landed by the scene's end");
    const sel = name === "portrait" ? ".ocx-p" : ".ocx-l";
    const gaps = await probe(settled, `(() => {
      const root = ${ROOT(6)}, rows = [...root.querySelectorAll('[data-row]')];
      return [...root.querySelectorAll('${sel} path')].map((p, i) => {
        const pt = p.getPointAtLength(p.getTotalLength()), m = p.getScreenCTM(), r = rows[i].getBoundingClientRect();
        const x = pt.x * m.a + m.e, y = pt.y * m.d + m.f;
        return [Math.abs(y - (r.y + r.height / 2)), Math.abs(x - r.x)];
      });
    })()`);
    assert.equal(gaps.length, 6);
    for (const [dy, dx] of gaps) { assert.ok(dy < 3, `vertical gap ${dy}px`); assert.ok(dx < 4, `horizontal gap ${dx}px`); }
  });

  test(`${name}: a steps beat with its result bar fits with no shrink warning`, (t) => {
    if (unavailable) return t.skip(unavailable);
    const r = spawnSync(process.execPath, ["dist/cli.js", "stills", diagramCopy(5, format), "--at", "5"], { cwd: engine, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout + r.stderr, /shrunk to/);
  });

  test(`${name}: six tiles fit with no shrink warning`, (t) => {
    if (unavailable) return t.skip(unavailable);
    const file = diagramCopy(7, format);
    const r = spawnSync(process.execPath, ["dist/cli.js", "stills", file, "--at", "5"], { cwd: engine, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout + r.stderr, /shrunk to/);
  });
}
