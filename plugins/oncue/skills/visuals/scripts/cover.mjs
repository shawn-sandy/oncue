// @ts-check
/**
 * Picks a video's cover from the prompt the video was asked for, so no two videos share one. The cover is the hook
 * beat's poster, drawn by the engine; this script only chooses scene.cover: the composition (style: poster, blueprint,
 * burst, split or orbit), the fill and the side (flip). The prompt's words pick the style; a hash of the prompt picks
 * the fill and the side, so the same prompt always gets the same cover. Free and offline.
 *
 *   node <skills>/visuals/scripts/cover.mjs <short.json> --prompt "<the video's prompt>" [--write] [--out cover.png]   (run from oncue-engine/)
 *
 * Prints the chosen cover as JSON. --write sets it on the first hook beat in short.json. --out renders the cover
 * frame (t = 0) to a PNG with the engine, from a scratch copy, so build/ beside short.json is left alone.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const die = (/** @type {string} */ msg, code = 1) => { console.error(`cover: ${msg}`); process.exit(code); };
const args = process.argv.slice(2);
/** @param {string} name */
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const file = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--prompt" && args[i - 1] !== "--out");
const prompt = opt("--prompt"), out = opt("--out"), write = args.includes("--write");
if (!file || !prompt?.trim()) die('usage: node cover.mjs <short.json> --prompt "<prompt>" [--write] [--out cover.png]', 2);

// The engine is the folder this runs from (the workspace oncue-engine/): an installed plugin's own engine has no node_modules.
const root = process.cwd();
if (!existsSync(join(root, "dist", "spec.js")) || !existsSync(join(root, "node_modules", "sharp"))) die(`run this from the OnCue engine folder (oncue-engine/, with npm install done); ${root} is not one`, 2);
const require = createRequire(join(root, "package.json"));
const engine = (/** @type {string} */ p) => join(root, p);
try { require(engine("dist/spec.js")).loadSpec(file); } catch (e) { die(String(/** @type {Error} */ (e).message ?? e)); }
const raw = JSON.parse(readFileSync(file, "utf8"));
const hookAt = raw.lines.findIndex((/** @type {any} */ l) => l.scene.kind === "hook");
if (hookAt < 0) die(`${file} has no hook beat; the cover is the hook's poster`, 2);

/** The words that call for each style, matched whole (a plural "s" allowed); a trailing * matches a stem. Order breaks ties. */
const STYLES = {
  blueprint: ["cli", "command", "terminal", "shell", "code", "api", "script*", "build*", "data", "table", "spreadsheet", "system", "structur*", "deploy*"],
  split: ["load", "demand", "layer", "context", "prompt", "stack", "works", "inside", "architecture", "file", "folder", "memory"],
  orbit: ["team", "org", "share", "sharing", "shared", "collaborat*", "govern*", "version*", "together", "network", "connect*", "company", "everyone"],
  burst: ["launch*", "new", "announc*", "release", "idea", "spark", "beginner", "non-technical", "simple", "everyday", "users", "anyone", "start"],
  poster: ["remember", "once", "habit", "repeat", "loop", "cycle", "reuse", "routine", "again", "focus"],
};
/** FNV-1a, so the same prompt always picks the same cover. @param {string} s */
const hash = (s) => { let h = 0x811c9dc5; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0; return h; };
const seed = hash(prompt.trim().toLowerCase());
const words = prompt.toLowerCase().split(/[^a-z0-9-]+/).filter(Boolean);
const scores = Object.entries(STYLES).map(([k, ws]) => /** @type {const} */ ([k, words.filter((w) => ws.some((p) => (p.endsWith("*") ? w.startsWith(p.slice(0, -1)) : w === p || w === `${p}s`))).length]));
const best = Math.max(...scores.map(([, n]) => n));
const names = Object.keys(STYLES);
// ponytail: keyword scoring, not understanding; a prompt naming none of these words falls back to its hash.
const style = best > 0 ? scores.find(([, n]) => n === best)?.[0] : names[seed % names.length];
const cover = { style, fill: (seed >>> 3) & 1 ? "ink" : "accent", flip: Boolean((seed >>> 7) & 1) };

if (out) {
  // A scratch spec holding only the hook (so image beats and style files need not travel), with the logo by absolute path.
  const scratch = mkdtempSync(join(tmpdir(), "oncue-cover-"));
  let failed = "";
  try {
    const hook = { ...raw.lines[hookAt], scene: { ...raw.lines[hookAt].scene, cover } };
    const { htmlStyle: _drop, ...theme } = raw.theme ?? {};
    const spec = join(scratch, "short.json");
    writeFileSync(spec, JSON.stringify({ ...raw, theme, brand: { ...raw.brand, logo: resolve(dirname(file), raw.brand.logo) }, lines: [hook] }));
    const r = spawnSync(process.execPath, [engine("dist/cli.js"), "stills", spec, "--at", "0"], { cwd: root, encoding: "utf8" });
    const frame = r.status === 0 ? r.stdout.split("\n").find((l) => l.endsWith(".png")) : undefined;
    if (frame) copyFileSync(frame, out);
    else failed = r.status !== 0 ? `rendering the cover failed:\n${r.stderr || r.stdout}` : `the engine wrote no frame:\n${r.stdout}`;
  } finally { rmSync(scratch, { recursive: true, force: true }); }
  // After the finally: process.exit skips it, which would leave the scratch folder behind.
  if (failed) die(failed);
}

// Written only after a render succeeds, so a failed --out leaves short.json as it was.
if (write) {
  raw.lines[hookAt].scene.cover = cover;
  // Check the edited spec on a temp file beside short.json (paths resolve the same) and swap it in only if the engine accepts it.
  const tmp = join(dirname(file), `.short.${process.pid}.tmp.json`);
  writeFileSync(tmp, JSON.stringify(raw, null, 2) + "\n");
  try { require(engine("dist/spec.js")).loadSpec(tmp); } catch (e) { rmSync(tmp, { force: true }); die(String(/** @type {Error} */ (e).message ?? e)); }
  renameSync(tmp, file);
}

console.log(JSON.stringify({ prompt, cover, ...(write ? { wrote: file } : {}), ...(out ? { out } : {}) }));
