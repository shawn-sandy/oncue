// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const engine = join(dirname(fileURLToPath(import.meta.url)), "..");
const script = join(engine, "../skills/cover/scripts/svg-to-png.mjs");
/** @param {string[]} args */
const run = (args) => spawnSync(process.execPath, [script, ...args], { cwd: engine, encoding: "utf8" });

test("svg-to-png refuses bad input before opening a browser", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "svg-png-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const svg = join(dir, "a.svg"), words = join(dir, "words.svg");
  writeFileSync(svg, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>');
  writeFileSync(words, '<svg xmlns="http://www.w3.org/2000/svg"><text>Hi</text></svg>');
  assert.match(run([]).stderr, /usage/);
  assert.match(run([join(dir, "none.svg"), join(dir, "a.png")]).stderr, /file not found/);
  assert.match(run([svg, join(dir, "a.jpg")]).stderr, /must be a \.png/);
  assert.match(run([svg, join(dir, "a.png"), "200"]).stderr, /size must be/);
  assert.match(run([words, join(dir, "a.png")]).stderr, /has text in it/);
  writeFileSync(words, '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><p>Hi</p></foreignObject></svg>');
  assert.match(run([words, join(dir, "a.png")]).stderr, /has text in it \(<foreignObject>\)/);
  assert.equal(existsSync(join(dir, "a.png")), false);
});

test("svg-to-png writes a square plate at the cover's size", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "svg-png-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const svg = join(dir, "a.svg"), png = join(dir, "images/a.png");
  writeFileSync(svg, '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#c33"/></svg>');
  const r = run([svg, png]);
  if (r.status !== 0 && !process.env.ONCUE_REQUIRE_BROWSER && /playwright|chromium|browser/i.test(r.stderr)) return t.skip("no browser here");
  assert.equal(r.status, 0, r.stderr);
  const bytes = readFileSync(png);
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [2160, 2160]);
});
