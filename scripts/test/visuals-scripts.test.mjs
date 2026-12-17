// @ts-check
// Run: node --test scripts/test/visuals-scripts.test.mjs
// cover.mjs and art-beat.mjs must never leave a short.json the engine rejects.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const plugin = fileURLToPath(new URL("../../plugins/oncue/", import.meta.url));
const scripts = join(plugin, "skills/visuals/scripts");
const engineSrc = join(plugin, "engine");

/** A throwaway engine folder: the committed dist and styles plus a stub sharp, so no engine install is needed. */
function engine(/** @type {string} */ root) {
  const dir = join(root, "engine");
  cpSync(join(engineSrc, "dist"), join(dir, "dist"), { recursive: true });
  cpSync(join(engineSrc, "styles"), join(dir, "styles"), { recursive: true });
  mkdirSync(join(dir, "node_modules/sharp"), { recursive: true });
  writeFileSync(join(dir, "node_modules/sharp/index.js"), `const s = () => ({ rotate: () => s(), resize: () => s(), jpeg: () => s(), toBuffer: async () => Buffer.from("jpeg") });\nmodule.exports = s;\n`);
  return dir;
}

/** A valid short.json folder whose hook opens on a story cover; `theme` and `scene` extend it. */
function project(/** @type {string} */ root, /** @type {object} */ theme, /** @type {object} */ scene) {
  const dir = join(root, "video");
  mkdirSync(dir);
  cpSync(join(engineSrc, "examples/sample/logo.png"), join(dir, "logo.png"));
  cpSync(join(engineSrc, "examples/sample/logo.png"), join(dir, "art.png"));
  writeFileSync(join(dir, "cover.json"), "{}");
  const short = {
    title: "T", format: { width: 1080, height: 1920 },
    brand: JSON.parse(readFileSync(join(engineSrc, "examples/sample/short.json"), "utf8")).brand,
    theme,
    lines: [{ vo: "Hello there.", scene: { kind: "hook", headline: "Hi", ...scene } }],
  };
  const file = join(dir, "short.json");
  writeFileSync(file, JSON.stringify(short, null, 2));
  return file;
}

/** @param {string} script @param {string[]} args */
function run(script, root, args) {
  return spawnSync(process.execPath, [join(scripts, script), ...args], { cwd: engine(root), encoding: "utf8" });
}

test("cover --write refuses a hook that already has storyCover and leaves short.json alone", () => {
  const root = mkdtempSync(join(tmpdir(), "visuals-"));
  try {
    const file = project(root, {}, { storyCover: "cover.json" });
    const before = readFileSync(file, "utf8");
    const r = run("cover.mjs", root, [file, "--prompt", "a launch", "--write"]);
    assert.notEqual(r.status, 0, r.stdout);
    assert.match(r.stderr, /replaces cover/);
    assert.equal(readFileSync(file, "utf8"), before);
    assert.deepEqual(readdirSync(join(root, "video")).sort(), ["art.png", "cover.json", "logo.png", "short.json"]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("cover --write still writes when the result is valid", () => {
  const root = mkdtempSync(join(tmpdir(), "visuals-"));
  try {
    const file = project(root, {}, {});
    const r = run("cover.mjs", root, [file, "--prompt", "a launch", "--write"]);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(JSON.parse(readFileSync(file, "utf8")).lines[0].scene.cover);
    assert.deepEqual(readdirSync(join(root, "video")).sort(), ["art.png", "cover.json", "logo.png", "short.json"]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("art-beat --write refuses to drop the storyCover hook while theme.wash is set", () => {
  const root = mkdtempSync(join(tmpdir(), "visuals-"));
  try {
    const file = project(root, { wash: "faint" }, { storyCover: "cover.json" });
    const before = readFileSync(file, "utf8");
    const r = run("art-beat.mjs", root, [file, "1", join(root, "video/art.png"), "--write"]);
    assert.notEqual(r.status, 0, r.stderr);
    assert.match(r.stderr, /theme\.wash/);
    assert.equal(readFileSync(file, "utf8"), before);
    assert.deepEqual(readdirSync(join(root, "video")).sort(), ["art.png", "cover.json", "logo.png", "short.json"]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("art-beat --write still writes when the result is valid", () => {
  const root = mkdtempSync(join(tmpdir(), "visuals-"));
  try {
    const file = project(root, {}, {});
    const r = run("art-beat.mjs", root, [file, "1", join(root, "video/art.png"), "--write"]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(JSON.parse(readFileSync(file, "utf8")).lines[0].scene.kind, "html");
    assert.deepEqual(readdirSync(join(root, "video")).sort(), ["art.png", "cover.json", "logo.png", "short.json"]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
