#!/usr/bin/env node
// @ts-check
/**
 * Copy every final render (short.mp4 beside a short.json) under a folder to one place outside the
 * checkout, so videos survive a deleted worktree or clone.
 *
 * Usage: node save-videos.mjs <video folder or any folder above videos>
 * Saves to $ONCUE_VIDEOS, default ~/Movies/OnCue, as <project>/<video>/short.mp4 (see place()), the newest render
 * by its file time. A video already saved there (same bytes) is skipped; any other render is kept
 * beside it as short-<YYYYMMDD-HHMMSS>.mp4, stamped with its render time. Nothing is ever overwritten.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";

const SKIP = new Set(["node_modules", ".git", "build", "previous", "oncue-engine"]);

const target = process.argv[2];
if (!target) {
  console.error("usage: save-videos.mjs <folder>");
  process.exit(2);
}
const dest = resolve(process.env.ONCUE_VIDEOS || join(homedir(), "Movies", "OnCue"));

/** @param {string} dir @returns {string[]} folders holding short.json and short.mp4 */
function find(dir) {
  let names;
  try { names = readdirSync(dir, { withFileTypes: true }); }
  catch (e) { console.error(`skipped ${dir}: ${/** @type {Error} */ (e).message}`); return []; }
  const here = names.some((n) => n.name === "short.json") && names.some((n) => n.name === "short.mp4") ? [dir] : [];
  return here.concat(...names.filter((n) => n.isDirectory() && !SKIP.has(n.name)).map((n) => find(join(dir, n.name))));
}

/** Where a video folder goes in the library: <project>/<video> for projects/<project>/videos/<video>;
 * otherwise <repository>/<path in the repository>, the same from every worktree, so two folders named
 * "launch" stay apart; outside git, <parent folder>/<video>.
 * ponytail: two workspaces with the same project name share a folder; add a workspace level if that bites.
 * @param {string} folder */
function place(folder) {
  const parts = folder.split(sep);
  const i = parts.lastIndexOf("videos");
  if (i >= 2 && parts[i - 2] === "projects") return join(/** @type {string} */ (parts[i - 1]), basename(folder));
  try {
    const git = (/** @type {string[]} */ ...args) => execFileSync("git", ["-C", folder, "rev-parse", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const common = git("--path-format=absolute", "--git-common-dir");
    const repo = basename(basename(common) === ".git" ? dirname(common) : common).replace(/\.git$/, "");
    return join(repo, git("--show-prefix") || basename(folder));
  } catch {
    return join(basename(dirname(folder)), basename(folder));
  }
}

/** A folder name of at most 40 characters: a longer one keeps its first 33 and adds "-" and a
 * 6-character hash of the whole name, so two long names that start alike stay apart.
 * @param {string} name */
const short = (name) => name.length <= 40 ? name : `${name.slice(0, 33)}-${createHash("sha256").update(name).digest("hex").slice(0, 6)}`;

/** @param {Date} d */
const stamp = (d) => d.toISOString().replace(/\.\d+Z$/, "").replace(/[-:]/g, "").replace("T", "-");

if (!existsSync(resolve(target))) {
  console.error(`no such folder: ${resolve(target)}`);
  process.exit(1);
}
const folders = find(resolve(target));
if (!folders.length) {
  console.error(`no short.mp4 beside a short.json under ${resolve(target)}`);
  process.exit(1);
}

/** A name in dir that does not exist yet: short-<stamp>.mp4, then short-<stamp>-2.mp4 and so on.
 * @param {string} dir @param {Date} time */
function freeName(dir, time) {
  for (let n = 1; ; n++) {
    const name = join(dir, `short-${stamp(time)}${n > 1 ? `-${n}` : ""}.mp4`);
    if (!existsSync(name)) return name;
  }
}

/** Copy keeping the render's file time, so the newest render is still known later.
 * @param {string} from @param {string} to */
function copy(from, to) {
  copyFileSync(from, to);
  const { atime, mtime } = statSync(from);
  utimesSync(to, atime, mtime);
}

/** Run fn holding outDir/.lock, so saves from several sessions into one video folder take turns.
 * mkdir is atomic: only one process creates the lock. A lock older than 10 minutes is left over
 * from a crashed run and is taken over.
 * @param {string} outDir @param {() => void} fn */
function locked(outDir, fn) {
  const lock = join(outDir, ".lock");
  for (;;) {
    try { mkdirSync(lock); break; }
    catch (e) {
      if (/** @type {NodeJS.ErrnoException} */ (e).code !== "EEXIST") throw e;
      try { if (Date.now() - statSync(lock).mtimeMs > 600_000) rmSync(lock, { recursive: true, force: true }); } catch { /* released meanwhile */ }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
  try { fn(); } finally { rmSync(lock, { recursive: true, force: true }); }
}

let failed = false;
for (const folder of folders) {
  try {
    const from = join(folder, "short.mp4");
    const outDir = join(dest, ...place(folder).split(sep).filter(Boolean).map(short));
    const to = join(outDir, "short.mp4");
    mkdirSync(outDir, { recursive: true });
    locked(outDir, () => {
      const src = statSync(from);
      const bytes = readFileSync(from);
      const same = readdirSync(outDir).find((f) => /^short.*\.mp4$/.test(f) && statSync(join(outDir, f)).size === src.size && readFileSync(join(outDir, f)).equals(bytes));
      if (same) {
        console.log(`already saved: ${join(outDir, same)}`);
        return;
      }
      if (!existsSync(to)) {
        copy(from, to);
        console.log(`saved: ${to}`);
      } else if (src.mtimeMs >= statSync(to).mtimeMs) {
        renameSync(to, freeName(outDir, statSync(to).mtime));
        copy(from, to);
        console.log(`saved: ${to} (the earlier copy is kept beside it)`);
      } else {
        const older = freeName(outDir, src.mtime);
        copy(from, older);
        console.log(`saved: ${older} (an older render; ${to} is newer)`);
      }
    });
  } catch (e) {
    failed = true;
    console.error(`failed ${folder}: ${/** @type {Error} */ (e).message}`);
  }
}
if (failed) process.exitCode = 1;
