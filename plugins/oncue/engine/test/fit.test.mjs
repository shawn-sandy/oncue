// @ts-check
/**
 * Fit guard: `stills` writes build/fit.json, shrinks a scene that overflows its frame until it fits,
 * and leaves scenes that already fit alone. Skips, with the reason, when Chromium can't launch.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-fit-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** Why the browser tests can't run here, or "" when they can. */
let skip = "";
before(async () => {
  try {
    await (await launchBrowser()).close();
  } catch (e) {
    skip = `Chromium can't launch: ${String(e instanceof Error ? e.message : e).split("\n")[0]}`;
  }
});

/**
 * Runs `stills` on a spec in its own folder and returns build/fit.json and what it printed to stderr.
 * @param {string} name @param {Record<string, unknown>} short
 * @returns {{ fit: { scene: number, scale: number, fits: boolean }[], stderr: string }}
 */
function stills(name, short) {
  const folder = join(dir, name);
  mkdirSync(folder);
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  writeFileSync(join(folder, "short.json"), JSON.stringify(short));
  const run = spawnSync(process.execPath, ["dist/cli.js", "stills", join(folder, "short.json")], { cwd: engine, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  return { fit: JSON.parse(readFileSync(join(folder, "build", "fit.json"), "utf8")), stderr: run.stderr };
}
const fitFor = (/** @type {string} */ name, /** @type {Record<string, unknown>} */ short) => stills(name, short).fit;

test("the sample at 1920×1080 needs no shrinking", (t) => {
  if (skip) { t.skip(skip); return; }
  const fit = fitFor("sample-16x9", { ...sample, format: { width: 1920, height: 1080 } });
  assert.equal(fit.length, sample.lines.length);
  assert.deepEqual(fit.filter((f) => f.scale !== 1 || !f.fits), []);
});

test("a 6-item list shrinks to fit at 1920×1080 while a 2-item list stays full size", (t) => {
  if (skip) { t.skip(skip); return; }
  const list = sample.lines[1].scene;
  const items = [...list.items, ...list.items].map((it) => ({ ...it, cue: undefined }));
  const fit = fitFor("lists-16x9", {
    ...sample,
    format: { width: 1920, height: 1080 },
    lines: [
      { vo: "Two things go wrong.", scene: { ...list, items: items.slice(0, 2) } },
      { vo: "Six things go wrong.", scene: { ...list, items } },
    ],
  });
  assert.equal(fit[0]?.scale, 1);
  assert.ok(fit[1] && fit[1].scale < 1, `6-item list scale is ${fit[1]?.scale}`);
  assert.equal(fit[1]?.fits, true);
});

test("every scene of the sample fits at 1080×1080", (t) => {
  if (skip) { t.skip(skip); return; }
  const fit = fitFor("sample-1x1", { ...sample, format: { width: 1080, height: 1080 } });
  assert.equal(fit.length, sample.lines.length);
  assert.deepEqual(fit.filter((f) => !f.fits), []);
});

test("the sample at 1080×1920 needs no shrinking and prints no fit warning", (t) => {
  if (skip) { t.skip(skip); return; }
  const { fit, stderr } = stills("sample-9x16", sample);
  assert.equal(fit.length, sample.lines.length);
  assert.deepEqual(fit.filter((f) => f.scale !== 1 || !f.fits), []);
  assert.doesNotMatch(stderr, /warning: scene/);
});

// A 92-character title over four list items runs past its portrait box at the default sizes, and further
// under type large: stills must shrink it, name it, and leave the scene before it alone.
const list = sample.lines[1].scene;
const long = {
  vo: "Saving is easy. Finding it again is not.",
  scene: {
    ...list,
    title: "Saving things is easy. Finding the page you meant to keep, a week later, is {the hard part.}",
    items: [
      { icon: "FiLayers", title: "Too many tabs", desc: "Kept open \"for later\" until the browser crashes" },
      { icon: "FiBookmark", title: "Dead bookmarks", desc: "A link with no idea why you saved it" },
      { icon: "FiFileText", title: "Messy notes", desc: "Pasted text with no source or summary" },
      { icon: "FiClock", title: "Lost time", desc: "Searching history for the one page you meant to keep" },
    ],
  },
};
test("stills names a list with a long title and four items, and type large shrinks it further", (t) => {
  if (skip) { t.skip(skip); return; }
  const lines = [sample.lines[0], long];
  const plain = stills("long-plain", { ...sample, lines });
  const large = stills("long-large", { ...sample, theme: { type: "large" }, lines });
  for (const { fit, stderr } of [plain, large]) {
    assert.equal(fit[0]?.scale, 1);
    assert.ok(fit[1] && fit[1].scale < 1 && fit[1].fits, JSON.stringify(fit[1]));
    assert.match(stderr, /warning: scene 2 \(list\)/);
    assert.doesNotMatch(stderr, /warning: scene 1 /);
  }
  assert.ok((large.fit[1]?.scale ?? 1) < (plain.fit[1]?.scale ?? 0), `large ${large.fit[1]?.scale} vs regular ${plain.fit[1]?.scale}`);
});

// Dead space: an html beat whose content stops halfway down the safe area, with a full-frame background
// that must not count as content, against one that runs a block down to the safe area's bottom edge.
const head = '<div class="st-head"><p class="st-kicker">Records</p><h2 class="st-title">Where the morning stalled</h2></div>';
const top = {
  vo: "The wait was long.",
  scene: {
    kind: "html", kicker: "Records", title: "Where the morning stalled",
    html: `<div class="bg"></div><div class="st-frame">${head}<div class="card">56 min waiting</div><div class="card">18 min in the chair</div></div>`,
    css: ".bg{position:absolute;inset:0;background:linear-gradient(var(--chip),var(--ground))} .st-frame{background:none;padding-bottom:calc(var(--safe-b) + 150px)} .card{padding:40px;border:2px solid var(--rule)}",
  },
};
const full = {
  vo: "The wait was long.",
  scene: {
    kind: "html", kicker: "Records", title: "Where the morning stalled",
    html: `<div class="st-frame">${head}<div class="col"></div></div>`,
    css: ".st-frame{justify-content:flex-start} .col{flex:1;background:var(--accent)}",
  },
};
// The same top-stacked content inside an invisible wrapper that stretches to the bottom: the wrapper paints
// nothing, so it must not count as content.
const wrapped = {
  vo: "The wait was long.",
  scene: {
    kind: "html", kicker: "Records", title: "Where the morning stalled",
    html: `<div class="wrap">${head}<div class="card">56 min waiting</div></div>`,
    css: ".wrap{position:absolute;left:var(--safe-x);right:var(--safe-x);top:var(--safe-t);bottom:var(--safe-b)} .card{padding:40px;border:2px solid var(--rule)}",
  },
};
test("an invisible wrapper stretching to the bottom does not count as content", (t) => {
  if (skip) { t.skip(skip); return; }
  const { fit, stderr } = stills("wrapped", { ...sample, theme: { htmlStyle: "basic" }, lines: [wrapped] });
  const [a] = /** @type {{ fill?: number }[]} */ (fit);
  assert.ok(typeof a?.fill === "number" && a.fill < 0.7, JSON.stringify(fit));
  assert.match(stderr, /warning: scene 1 \(html\)/);
});
// A timeline spine drawn with only a left border reaches the bottom of the safe area: its stroke is content.
const spine = {
  vo: "The wait was long.",
  scene: {
    kind: "html", kicker: "Records", title: "Where the morning stalled",
    html: `<div class="st-frame">${head}<div class="spine"></div></div>`,
    css: ".st-frame{justify-content:flex-start} .spine{flex:1;border-left:6px solid var(--accent)}",
  },
};
test("a spine drawn with only a left border counts as content", (t) => {
  if (skip) { t.skip(skip); return; }
  const { fit, stderr } = stills("spine", { ...sample, theme: { htmlStyle: "basic" }, lines: [spine] });
  const [a] = /** @type {{ fill?: number }[]} */ (fit);
  assert.ok(typeof a?.fill === "number" && a.fill > 0.95, JSON.stringify(fit));
  assert.doesNotMatch(stderr, /safe area/);
});
// A wrapper whose background is fully transparent in a modern colour syntax still paints nothing.
const clear = { ...wrapped, scene: { ...wrapped.scene, css: wrapped.scene.css + " .wrap{background:oklch(0.5 0.1 200 / 0)}" } };
test("a wrapper with a transparent oklch background does not count as content", (t) => {
  if (skip) { t.skip(skip); return; }
  const { fit } = stills("clear", { ...sample, theme: { htmlStyle: "basic" }, lines: [clear] });
  const [a] = /** @type {{ fill?: number }[]} */ (fit);
  assert.ok(typeof a?.fill === "number" && a.fill < 0.7, JSON.stringify(fit));
});
// An opaque colour whose last channel is 0 (rgb(255, 200, 0)) is painted, not transparent.
const amber = { ...full, scene: { ...full.scene, css: ".st-frame{justify-content:flex-start} .col{flex:1;background:rgb(255,200,0)}" } };
test("an opaque rgb block whose blue channel is 0 counts as content", (t) => {
  if (skip) { t.skip(skip); return; }
  const { fit } = stills("amber", { ...sample, theme: { htmlStyle: "basic" }, lines: [amber] });
  const [a] = /** @type {{ fill?: number }[]} */ (fit);
  assert.ok(typeof a?.fill === "number" && a.fill > 0.95, JSON.stringify(fit));
});
// A wrapper with a border that paints nothing (transparent) is still an invisible wrapper.
const ghost = { ...wrapped, scene: { ...wrapped.scene, css: wrapped.scene.css + " .wrap{border:1px solid transparent}" } };
test("a wrapper with a transparent border does not count as content", (t) => {
  if (skip) { t.skip(skip); return; }
  const { fit } = stills("ghost", { ...sample, theme: { htmlStyle: "basic" }, lines: [ghost] });
  const [a] = /** @type {{ fill?: number }[]} */ (fit);
  assert.ok(typeof a?.fill === "number" && a.fill < 0.7, JSON.stringify(fit));
});
// Safe-area insets written as calc() keep their tokens in the computed value; fill must resolve them.
const calcSafe = { ...full, scene: { ...full.scene, css: "--safe-t:calc(48px + 48px);--safe-b:calc(180px + 180px);" + full.scene.css } };
test("safe-area insets written as calc() are resolved before measuring", (t) => {
  if (skip) { t.skip(skip); return; }
  const { fit, stderr } = stills("calc-safe", { ...sample, theme: { htmlStyle: "basic" }, lines: [calcSafe] });
  const [a] = /** @type {{ fill?: number }[]} */ (fit);
  assert.ok(typeof a?.fill === "number" && a.fill > 0.95, JSON.stringify(fit));
  assert.doesNotMatch(stderr, /safe area/);
});
// The beat's own css must not restyle the probe that reads the insets: a rule hiding every other child div
// of the box would zero them and measure against the whole frame.
const probeProof = { ...full, scene: { ...full.scene, css: full.scene.css + " > div:not(.st-frame){display:none}" } };
test("a beat's own css cannot restyle the safe-area probe", (t) => {
  if (skip) { t.skip(skip); return; }
  const { fit, stderr } = stills("probe-proof", { ...sample, theme: { htmlStyle: "basic" }, lines: [probeProof] });
  const [a] = /** @type {{ fill?: number }[]} */ (fit);
  assert.ok(typeof a?.fill === "number" && a.fill > 0.95, JSON.stringify(fit));
  assert.doesNotMatch(stderr, /safe area/);
});
// The kit lays the insets out as padding, and a percentage padding resolves against the box's width, so a
// percentage --safe-t equal to 96px (96/1080) must measure the same as 96px.
const pctTop = { ...top, scene: { ...top.scene, css: "--safe-t:8.8889%;" + top.scene.css } };
test("a percentage --safe-t is resolved the way the kit's padding resolves it", (t) => {
  if (skip) { t.skip(skip); return; }
  const px = stills("pct-px", { ...sample, theme: { htmlStyle: "basic" }, lines: [top] });
  const pct = stills("pct", { ...sample, theme: { htmlStyle: "basic" }, lines: [pctTop] });
  const [a] = /** @type {{ fill?: number }[]} */ (px.fit), [b] = /** @type {{ fill?: number }[]} */ (pct.fit);
  assert.ok(typeof a?.fill === "number" && typeof b?.fill === "number" && Math.abs(a.fill - b.fill) <= 0.01, `${a?.fill} vs ${b?.fill}`);
});
test("landscape html beats are not measured for fill", (t) => {
  if (skip) { t.skip(skip); return; }
  const { fit, stderr } = stills("wide-fill", { ...sample, format: { width: 1920, height: 1080 }, theme: { htmlStyle: "basic" }, lines: [top] });
  assert.equal(/** @type {{ fill?: number }[]} */ (fit)[0]?.fill, undefined, JSON.stringify(fit));
  assert.doesNotMatch(stderr, /safe area/);
});

test("an html beat that leaves the lower safe area empty gets a fill warning; one that fills it does not", (t) => {
  if (skip) { t.skip(skip); return; }
  const { fit, stderr } = stills("dead-space", { ...sample, theme: { htmlStyle: "basic" }, lines: [top, full] });
  const [a, b] = /** @type {{ fill?: number }[]} */ (fit);
  assert.ok(typeof a?.fill === "number" && typeof b?.fill === "number", JSON.stringify(fit));
  assert.ok(a.fill < 0.7, `top-stacked beat fill is ${a.fill}`);
  assert.ok(b.fill > 0.95, `full beat fill is ${b.fill}`);
  assert.match(stderr, /warning: scene 1 \(html\)/);
  assert.doesNotMatch(stderr, /warning: scene 2 /);
});
