// @ts-check
/** The review page shows every beat's real frame with its number, kind, time range and narration with cue words marked. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { after, before } from "node:test";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { contactSheetHtml } = require("../dist/sheet.js");
const { slots } = require("../dist/cues.js");
const sample = JSON.parse(readFileSync(new URL("../examples/sample/short.json", import.meta.url), "utf8"));
const names = sample.lines.map((/** @type {unknown} */ _, /** @type {number} */ i) => `frame-${i}.00s.png`);
const spec = { ...sample, lines: sample.lines.map((/** @type {any} */ l) => ({ ...l })) };

/** Beat i runs from i*5 to i*5+5 seconds; every slot enters one second in. @param {any} s */
const fixed = (s) => ({ lead: 0.3, tail: 1.6, duration: s.lines.length * 5, warnings: [],
  scenes: s.lines.map((/** @type {any} */ l, /** @type {number} */ i) => ({ start: i * 5, end: i * 5 + 5,
    cues: Object.fromEntries([["line", i * 5], ...slots(l.scene).map((/** @type {any} */ sl) => [sl.id, i * 5 + 1])]) })) });
const tl = fixed(spec);
/** The figure for beat n (1-based). @param {string} html @param {number} n */
const figure = (html, n) => html.slice(html.indexOf(`id="beat-${n}"`), html.indexOf("</figure>", html.indexOf(`id="beat-${n}"`)));

test("one figure per beat, in order, with number, kind and the frame beside the page", () => {
  const html = contactSheetHtml(spec, names, tl);
  assert.equal(html.match(/<figure/g)?.length, spec.lines.length);
  spec.lines.forEach((/** @type {any} */ l, /** @type {number} */ i) => {
    assert.ok(html.includes(`src="${names[i]}"`), `beat ${i + 1} image`);
    assert.ok(html.includes(`Beat ${i + 1} - ${l.scene.kind}`), `beat ${i + 1} label`);
    assert.ok(html.includes(`id="beat-${i + 1}"`), `beat ${i + 1} id`);
  });
  assert.ok(html.indexOf(names[0]) < html.indexOf(names.at(-1)));
});

test("narration is escaped, never injected as markup", () => {
  const evil = { ...spec, lines: [{ ...spec.lines[0], vo: '<img src=x onerror="alert(1)"> & "q"' }] };
  const html = contactSheetHtml(evil, [names[0]], fixed(evil));
  assert.ok(!html.includes("<img src=x"));
  assert.ok(html.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &quot;q&quot;"));
});

test("a frame list that does not match the beats is an error, not a misaligned page", () => {
  assert.throws(() => contactSheetHtml(spec, names.slice(1), tl), /one frame per beat/);
  assert.throws(() => contactSheetHtml(spec, names, { ...tl, scenes: tl.scenes.slice(1) }), /one timing per beat/);
});

test("each beat shows its time range as m:ss.s-m:ss.s", () => {
  const html = contactSheetHtml(spec, names, tl);
  assert.ok(figure(html, 1).includes("0:00.0-0:05.0"), "beat 1 range");
  assert.ok(figure(html, 2).includes("0:05.0-0:10.0"), "beat 2 range");
  assert.ok(figure(html, 9).includes("0:40.0-0:45.0"), "beat 9 range");
  const long = { ...tl, scenes: tl.scenes.map((/** @type {any} */ sc, /** @type {number} */ i) => (i === 0 ? { ...sc, start: 59.96, end: 125.04 } : sc)) };
  assert.ok(figure(contactSheetHtml(spec, names, long), 1).includes("1:00.0-2:05.0"), "minute rollover");
});

test("each slot's cue word is marked in the narration at its nth occurrence, and listed with its time", () => {
  const html = contactSheetHtml(spec, names, tl);
  const two = figure(html, 2);
  for (const w of ["Timelines", "slides", "edit"]) assert.ok(two.includes(`<mark>${w}</mark>`), `marks ${w}`);
  assert.ok(two.includes("timelines at 0:06.0"), "cue list with time");
  const twice = { ...spec, lines: [{ vo: "Edit once, then edit again.", scene: { kind: "list", kicker: "K", title: "T",
    items: [{ icon: "FiClock", title: "a", desc: "b", cue: { word: "edit", nth: 2 } }, { icon: "FiClock", title: "c", desc: "d" }] } }] };
  const one = contactSheetHtml(twice, [names[0]], fixed(twice));
  assert.ok(one.includes("Edit once, then <mark>edit</mark> again."), one);
  assert.equal(one.match(/<mark>/g)?.length, 1, "a slot with no cue marks nothing");
  assert.equal(one.match(/<li>/g)?.length, 1, "a slot with no cue is not listed");
});

test("a cue word missing from the line is not listed as if it triggered the element", () => {
  const lost = { ...spec, lines: [{ vo: "Plans take hours.", scene: { kind: "list", kicker: "K", title: "T",
    items: [{ icon: "FiClock", title: "a", desc: "b", cue: { word: "plans" } }, { icon: "FiClock", title: "c", desc: "d", cue: { word: "zebra" } }] } }] };
  const html = contactSheetHtml(lost, [names[0]], fixed(lost));
  assert.ok(html.includes("<li>plans at 0:01.0</li>"), html);
  assert.ok(!/zebra at \d/.test(html), "fallback time shown as the cue word's time");
  assert.match(html, /<li>zebra: not in this line, spaced evenly<\/li>/);
});

test("the page uses the OnCue look, not the brand colors, and is ASCII only", () => {
  const html = contactSheetHtml(spec, names, tl);
  const c = spec.brand.colors;
  assert.ok(html.includes("--rust:light-dark(#c7342b,#ef827b)"), "OnCue palette missing");
  for (const v of [c.ground, c.accent]) assert.ok(!html.includes(`--ground:${v}`) && !html.includes(`--accent:${v}`), "a brand color is in the page chrome");
  const wide = { ...spec, brand: { ...spec.brand, name: "Caf\u00e9 \u2014 \u{1F600}" } };
  const out = contactSheetHtml(wide, names, tl);
  assert.ok([...Buffer.from(out, "utf8")].every((b) => b < 0x80), "a byte above 0x7F");
  assert.ok(out.includes("Caf&#233; &#8212; &#128512;"), "non-ASCII as numeric references");
});

let skip = "";
before(async () => {
  try {
    const { launchBrowser } = await import("./helpers/browser.mjs");
    await (await launchBrowser()).close();
  } catch (e) {
    skip = `Chromium can't launch: ${String(e instanceof Error ? e.message : e).split("\n")[0]}`;
  }
});

test("a real stills run writes a page with every beat's range and cues, and every frame beside it", (t) => {
  if (skip) { t.skip(skip); return; }
  const dir = mkdtempSync(join(tmpdir(), "oncue-sheet-run-"));
  after(() => rmSync(dir, { recursive: true, force: true }));
  copyFileSync(new URL("../examples/sample/short.json", import.meta.url), join(dir, "short.json"));
  copyFileSync(new URL("../examples/sample/logo.png", import.meta.url), join(dir, "logo.png"));
  const r = spawnSync(process.execPath, [new URL("../dist/cli.js", import.meta.url).pathname, "stills", join(dir, "short.json")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const page = join(dir, "build", "stills", "index.html");
  const html = readFileSync(page, "utf8");
  for (let n = 1; n <= sample.lines.length; n++) {
    assert.match(figure(html, n), /\d:\d\d\.\d-\d:\d\d\.\d/, `beat ${n} range`);
    assert.match(figure(html, n), /<mark>/, `beat ${n} cue`);
  }
  const srcs = [...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(srcs.length, sample.lines.length);
  for (const s of srcs) assert.ok(existsSync(join(dirname(page), s)), `missing ${s}`);
});

test("stills never leaves an older review page behind: --at removes it, as does a default run before it renders", () => {
  const dir = mkdtempSync(join(tmpdir(), "oncue-sheet-"));
  after(() => rmSync(dir, { recursive: true, force: true }));
  copyFileSync(new URL("../examples/sample/short.json", import.meta.url), join(dir, "short.json"));
  copyFileSync(new URL("../examples/sample/logo.png", import.meta.url), join(dir, "logo.png"));
  const page = join(dir, "build", "stills", "index.html");
  for (const extra of [["--at", "1"], ["--words", "missing.json", "--audio", "missing.mp3"]]) {
    mkdirSync(join(dir, "build", "stills"), { recursive: true });
    writeFileSync(page, "stale");
    spawnSync(process.execPath, [new URL("../dist/cli.js", import.meta.url).pathname, "stills", join(dir, "short.json"), ...extra], { encoding: "utf8" });
    assert.equal(existsSync(page), false, `stale page survived stills ${extra[0]}`);
  }
});

test("an invalid spec or an unreadable picture also leaves no older review page", () => {
  const dir = mkdtempSync(join(tmpdir(), "oncue-sheet-bad-"));
  after(() => rmSync(dir, { recursive: true, force: true }));
  const page = join(dir, "build", "stills", "index.html");
  const withImage = JSON.parse(readFileSync(new URL("../examples/sample/short.json", import.meta.url), "utf8"));
  withImage.lines.push({ vo: "A picture.", scene: { kind: "image", kicker: "Look", title: "A picture", src: "broken.png", alt: "A picture" } });
  writeFileSync(join(dir, "broken.png"), "not a picture");
  for (const spec of ["{ not json", JSON.stringify(withImage)]) {
    writeFileSync(join(dir, "short.json"), spec);
    mkdirSync(join(dir, "build", "stills"), { recursive: true });
    writeFileSync(page, "stale");
    const r = spawnSync(process.execPath, [new URL("../dist/cli.js", import.meta.url).pathname, "stills", join(dir, "short.json")], { encoding: "utf8" });
    assert.equal(r.status, 1, "validation fails");
    assert.equal(existsSync(page), false, `stale page survived: ${spec.slice(0, 12)}`);
  }
});
