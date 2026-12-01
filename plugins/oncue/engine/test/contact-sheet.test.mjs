// @ts-check
/** The review page shows every beat's real frame with its number, kind and narration, escaped, in one grid. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { contactSheetHtml } = require("../dist/sheet.js");
const sample = JSON.parse(readFileSync(new URL("../examples/sample/short.json", import.meta.url), "utf8"));
const names = sample.lines.map((/** @type {unknown} */ _, /** @type {number} */ i) => `frame-${i}.00s.png`);
const spec = { ...sample, lines: sample.lines.map((/** @type {any} */ l) => ({ ...l })) };

test("one figure per beat, in order, with number, kind and the frame beside the page", () => {
  const html = contactSheetHtml(spec, names);
  assert.equal(html.match(/<figure/g)?.length, spec.lines.length);
  spec.lines.forEach((/** @type {any} */ l, /** @type {number} */ i) => {
    assert.ok(html.includes(`src="${names[i]}"`), `beat ${i + 1} image`);
    assert.ok(html.includes(`Beat ${i + 1} · ${l.scene.kind}`), `beat ${i + 1} label`);
  });
  assert.ok(html.indexOf(names[0]) < html.indexOf(names.at(-1)));
});

test("narration is escaped, never injected as markup", () => {
  const evil = { ...spec, lines: [{ ...spec.lines[0], vo: '<img src=x onerror="alert(1)"> & "q"' }] };
  const html = contactSheetHtml(evil, [names[0]]);
  assert.ok(!html.includes("<img src=x"));
  assert.ok(html.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &quot;q&quot;"));
});

test("a frame list that does not match the beats is an error, not a misaligned page", () => {
  assert.throws(() => contactSheetHtml(spec, names.slice(1)), /one frame per beat/);
});
