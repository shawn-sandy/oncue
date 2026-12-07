// @ts-check
/**
 * In an installed plugin the bundled engine has no node_modules, so the visuals scripts must use the engine folder
 * they are run from (the workspace oncue-engine/), not the one beside the skill. The scripts are copied into a plugin
 * tree with no engine at all, so a pass can only come from the working directory's engine.
 */
import { spawnSync } from "node:child_process";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "oncue-visuals-workspace-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const scripts = join(dir, "plugin", "skills", "visuals", "scripts");
mkdirSync(scripts, { recursive: true });
for (const s of ["diagram.mjs", "art-beat.mjs", "cover.mjs"]) copyFileSync(join(engine, "..", "skills", "visuals", "scripts", s), join(scripts, s));
const video = join(dir, "video");
mkdirSync(video);
for (const f of ["short.json", "logo.png"]) copyFileSync(join(engine, "examples", "sample", f), join(video, f));
const art = join(dir, "art.png");
await sharp({ create: { width: 320, height: 568, channels: 3, background: "#225577" } }).png().toFile(art);

/** @param {string} script @param {string[]} args @param {string} cwd */
const run = (script, args, cwd) => spawnSync(process.execPath, [join(scripts, script), join(video, "short.json"), ...args], { cwd, encoding: "utf8" });

test("diagram.mjs runs from the workspace engine folder when the plugin's own engine is unusable", () => {
  const r = run("diagram.mjs", ["5"], engine);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).kind, "html");
});

test("art-beat.mjs runs from the workspace engine folder when the plugin's own engine is unusable", () => {
  const r = run("art-beat.mjs", ["1", art], engine);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).kind, "html");
});

test("cover.mjs picks and renders a cover from the workspace engine folder when the plugin's own engine is unusable", async (t) => {
  try { await (await launchBrowser()).close(); } catch (e) { t.skip(`Chromium can't launch: ${String(e).split("\n")[0]}`); return; }
  const out = join(dir, "cover.png");
  const r = run("cover.mjs", ["--prompt", "make an explainer short about our CLI", "--out", out], engine);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).cover.style, "blueprint");
});

test("outside an engine folder the scripts say to run them from one", () => {
  for (const [script, args] of [["diagram.mjs", ["5"]], ["art-beat.mjs", ["1", art]], ["cover.mjs", ["--prompt", "a CLI"]]]) {
    const r = run(/** @type {string} */ (script), /** @type {string[]} */ (args), dir);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /engine folder/);
  }
});
