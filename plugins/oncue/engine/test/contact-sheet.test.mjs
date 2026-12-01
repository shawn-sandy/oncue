// @ts-check
/** The review page shows every beat's real frame with its number, kind and narration, escaped, in one grid. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { after } from "node:test";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
