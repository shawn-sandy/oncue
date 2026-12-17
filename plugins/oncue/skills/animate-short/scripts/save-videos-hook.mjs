#!/usr/bin/env node
// @ts-check
/**
 * Claude Code Stop hook: after each turn, copy any finished render under the session's working folder
 * that this session made or changed into the video library with save-videos.mjs --copy --since, so a
 * video is saved before its worktree can be deleted. Older renders are left for the collect-videos skill.
 * Reads the hook input ({ cwd, transcript_path }) on stdin; the session started at the transcript's
 * first timestamp. ONCUE_SAVE_VIDEOS=0 turns it off.
 *
 * Quiet and never in the way: it prints nothing unless it saved a video, then one line per video as
 * {"systemMessage"}. Every error is appended to $CLAUDE_PLUGIN_DATA/save-videos.log (the temp folder
 * outside Claude Code) and it always exits 0.
 *
 * Cheap when there is nothing new to save: it looks only inside a git checkout (never the home folder
 * or a checkout the home folder itself is), and runs the sweep only when the .mp4 files and cover
 * PNGs (and post kits) outside the folders the sweep skips differ, by path, size or time, from those of its last clean run here. A
 * sweep that takes over a minute ($ONCUE_SAVE_TIMEOUT_MS) is stopped and logged.
 *
 * Never mid-render: the engine's ffmpeg writes short.mp4 in place, often in the background, so while
 * any .mp4 here changed in the last minute ($ONCUE_SAVE_SETTLE_MS) the turn is skipped and nothing is
 * recorded; a later turn saves it once it has settled.
 * ponytail: a render that stalls over a minute mid-file could still be saved; publish renders atomically in the engine if that bites.
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Same folders save-videos.mjs skips.
const SKIP = new Set(["node_modules", ".git", "build", "previous", "oncue-engine"]);

/** @param {string} dir @returns {string[]} "path size mtime" of every .mp4 under dir, and every
 * cover-<format>.png in a cover/ folder (a cover made after its video was saved), and the post kit's
 * copy.md and log.json in a publish/ folder (approved copy, a recorded post), outside the skipped folders */
function mp4s(dir) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return SKIP.has(e.name) ? [] : mp4s(path);
    const cover = (basename(dir) === "cover" && /^cover-[\w-]+\.png$/.test(e.name)) || (basename(dir) === "publish" && /^(copy\.md|log\.json)$/.test(e.name));
    if (!e.isFile() || (extname(e.name) !== ".mp4" && !cover)) return [];
    try { const s = statSync(path); return [`${path} ${s.size} ${s.mtimeMs}`]; } catch { return []; }
  });
}

/** Inside a git checkout? Climbs to the checkout's root but never to the home folder, so a session in
 * ~ or ~/repos, or in ~/Downloads when ~ is a dotfiles checkout, never sweeps everything below it.
 * @param {string} dir */
function inCheckout(dir) {
  const home = resolve(homedir());
  for (let d = dir; d !== home; d = dirname(d)) {
    if (existsSync(join(d, ".git"))) return true;
    if (d === dirname(d)) return false;
  }
  return false;
}

/** Anything to save here? Only in a git checkout with at least one .mp4 outside the skipped folders.
 * @param {string} cwd */
export function worthSaving(cwd) {
  const dir = resolve(cwd);
  return existsSync(dir) && inCheckout(dir) && mp4s(dir).length > 0;
}

/** A millisecond setting from the environment, or def when unset or not a number of at least min.
 * @param {string} name @param {number} def @param {number} min */
function envMs(name, def, min) {
  const ms = Number(process.env[name] ?? "");
  return process.env[name] !== undefined && process.env[name] !== "" && Number.isFinite(ms) && ms >= min ? ms : def;
}

const dataDir = () => process.env.CLAUDE_PLUGIN_DATA || tmpdir();
const seenFile = () => join(dataDir(), process.env.CLAUDE_PLUGIN_DATA ? "save-videos-seen.json" : "oncue-save-videos-seen.json");

/** @returns {Record<string, string>} folder -> the .mp4 list of its last clean sweep */
function readSeen() {
  try { return JSON.parse(readFileSync(seenFile(), "utf8")); } catch { return {}; }
}

/** When the session began, in ms: the first timestamp in its transcript, else the transcript's creation
 * time. Only the start of the file is read. null when neither is known.
 * @param {unknown} transcript @returns {number | null} */
export function sessionStart(transcript) {
  if (typeof transcript !== "string" || !transcript) return null;
  try {
    const fd = openSync(transcript, "r");
    const head = Buffer.alloc(65_536);
    let n;
    try { n = readSync(fd, head, 0, head.length, 0); } finally { closeSync(fd); }
    const ms = Date.parse(head.toString("utf8", 0, n).match(/"timestamp":"([^"]+)"/)?.[1] ?? "");
    if (Number.isFinite(ms)) return ms;
    const born = statSync(transcript).birthtimeMs;
    return born > 0 ? born : null;
  } catch { return null; }
}

/** @param {string} message */
function log(message) {
  try {
    const dir = dataDir();
    mkdirSync(dir, { recursive: true });
    appendFileSync(join(dir, process.env.CLAUDE_PLUGIN_DATA ? "save-videos.log" : "oncue-save-videos.log"), `${new Date().toISOString()} ${message.trim()}\n`);
  } catch { /* nowhere to log: stay quiet */ }
}

function main() {
  if (process.env.ONCUE_SAVE_VIDEOS === "0") return;
  /** @type {string} */
  let cwd;
  /** @type {unknown} */
  let transcript;
  try { ({ cwd, transcript_path: transcript } = JSON.parse(readFileSync(0, "utf8"))); cwd ||= process.cwd(); }
  catch (e) { log(`bad hook input: ${/** @type {Error} */ (e).message}`); return; }
  const dir = resolve(cwd);
  if (!existsSync(dir) || !inCheckout(dir)) return;
  const files = mp4s(dir).sort().join("\n");
  if (!files) return;
  const since = sessionStart(transcript);
  if (since === null) { log(`${dir}\nno session start in transcript ${String(transcript)}: nothing saved; run collect-videos to save by hand`); return; }
  // What a sweep saves depends on the session's start, so a sweep is recorded for these files and that start:
  // another session's sweep that saved nothing never stops this one saving its own render.
  const found = `${files}\nsince ${since}`;
  const seen = readSeen();
  if (seen[dir] === found) return;
  const settle = envMs("ONCUE_SAVE_SETTLE_MS", 60_000, 0);
  if (settle > 0 && files.split("\n").some((line) => Date.now() - Number(line.slice(line.lastIndexOf(" ") + 1)) < settle)) return;
  const script = join(dirname(fileURLToPath(import.meta.url)), "save-videos.mjs");
  const timeout = envMs("ONCUE_SAVE_TIMEOUT_MS", 60_000, 1);
  const r = spawnSync(process.execPath, [script, dir, "--copy", "--since", String(since)], { encoding: "utf8", timeout });
  // "no short.mp4 beside a short.json ..." only means the .mp4 here is not a finished render.
  const errors = (r.stderr || "").split("\n").filter((l) => l && !l.startsWith("no short.mp4 beside"));
  if (r.error) errors.push(r.signal ? `sweep timed out after ${timeout} ms: ${r.error.message}` : r.error.message);
  if (errors.length) log(`${dir}\n${errors.join("\n")}`);
  // A timed-out sweep is recorded too, so the next turn does not wait on the same stuck lock again:
  // it runs again once the .mp4 files change. Other errors retry on the next turn.
  if (!errors.length || r.signal) {
    try {
      mkdirSync(dataDir(), { recursive: true });
      writeFileSync(seenFile(), JSON.stringify({ ...readSeen(), [dir]: found }));
    } catch (e) { log(`could not record the sweep: ${/** @type {Error} */ (e).message}`); }
  }
  const saved = (r.stdout || "").split("\n").filter((l) => l.startsWith("saved: ")).map((l) => `OnCue ${l}`);
  if (saved.length) process.stdout.write(JSON.stringify({ systemMessage: saved.join("\n") }));
}

// realpath: Node resolves import.meta.url through symlinks, argv[1] keeps the path as launched.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (e) { log(`hook failed: ${/** @type {Error} */ (e).stack}`); }
  process.exitCode = 0;
}
