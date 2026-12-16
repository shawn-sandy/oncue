#!/usr/bin/env node
// @ts-check
/**
 * Find every finished render under a folder and copy it to one library outside the checkout, so
 * videos survive a deleted worktree or clone. Never moves, deletes or overwrites a file.
 *
 * Usage: node save-videos.mjs <folder> [--copy]
 * Without --copy it is a dry run: it prints a table of what it would copy and copies nothing.
 * Library: $ONCUE_VIDEOS, default ~/Movies/OnCue (see place()).
 *
 * Finished renders:
 *   short.mp4 beside a short.json            -> <project>/<video>/short.mp4 or <repo>/<path in repo>/short.mp4
 *   projects/<project>/renders/<name>.mp4    -> <repo>/<project>/<name>.mp4
 *   <folder>/<folder>.mp4                    -> <repo>/<path in repo>/<folder>.mp4
 * Never: anything under build/, previous/, node_modules/; preview-*.mp4, short-silent.mp4, clean.mp4.
 *
 * A render whose bytes are anywhere in the library already is skipped. Otherwise the newest render
 * keeps the plain name and every other one is kept beside it as <name>-<YYYYMMDD-HHMMSS>.mp4,
 * stamped with its render time.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";

const SKIP = new Set(["node_modules", ".git", "build", "previous", "oncue-engine"]);
const JUNK = (/** @type {string} */ name) => /^preview-.*\.mp4$/.test(name) || name === "short-silent.mp4" || name === "clean.mp4";

const args = process.argv.slice(2);
const target = args.find((a) => !a.startsWith("--"));
if (!target || args.some((a) => a.startsWith("--") && a !== "--copy")) {
  console.error("usage: save-videos.mjs <folder> [--copy]");
  process.exit(2);
}
const doCopy = args.includes("--copy");
const dest = resolve(process.env.ONCUE_VIDEOS || join(homedir(), "Movies", "OnCue"));

/** @param {string} dir */
const isRenders = (dir) => basename(dir) === "renders" && basename(dirname(dirname(dir))) === "projects";

/** @param {string} dir @param {string} name @param {string[]} names */
function finished(dir, name, names) {
  if (extname(name) !== ".mp4" || JUNK(name)) return false;
  return (name === "short.mp4" && names.includes("short.json")) || isRenders(dir) || name === `${basename(dir)}.mp4`;
}

/** @param {string} dir @returns {string[]} finished renders under dir */
function find(dir) {
  if (dir === dest) return [];
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); }
  catch (e) { console.error(`skipped ${dir}: ${/** @type {Error} */ (e).message}`); return []; }
  const names = entries.map((e) => e.name);
  return entries.flatMap((e) => {
    if (e.isDirectory()) return SKIP.has(e.name) ? [] : find(join(dir, e.name));
    return e.isFile() && finished(dir, e.name, names) ? [join(dir, e.name)] : [];
  });
}

/** The library folder for a render: <project>/<video> for projects/<project>/videos/<video>/short.mp4;
 * <repository>/<project> for projects/<project>/renders/; otherwise <repository>/<path in the
 * repository>. The repository name comes from the shared git folder, so every worktree saves to the
 * same place and two folders named "launch" stay apart. Outside git, the folder above stands in.
 * ponytail: two workspaces with the same project name share a folder; add a workspace level if that bites.
 * @param {string} file */
function place(file) {
  const folder = dirname(file);
  const parts = folder.split(sep);
  const i = parts.lastIndexOf("videos");
  if (i >= 2 && parts[i - 2] === "projects") return join(/** @type {string} */ (parts[i - 1]), basename(folder));
  const renders = isRenders(folder);
  const project = basename(dirname(folder));
  try {
    const git = (/** @type {string[]} */ ...a) => execFileSync("git", ["-C", folder, "rev-parse", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const common = git("--path-format=absolute", "--git-common-dir");
    const repo = basename(basename(common) === ".git" ? dirname(common) : common).replace(/\.git$/, "");
    return join(repo, renders ? project : git("--show-prefix") || basename(folder));
  } catch {
    return renders ? join(basename(dirname(dirname(dirname(folder)))), project) : join(basename(dirname(folder)), basename(folder));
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
const files = find(resolve(target)).sort();
if (!files.length) {
  console.error(`no short.mp4 beside a short.json, projects/<project>/renders/*.mp4 or <folder>/<folder>.mp4 under ${resolve(target)}`);
  process.exit(1);
}

/** @param {string} dir @returns {string[]} every .mp4 under dir */
const mp4s = (dir) => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (e.name === ".lock" ? [] : mp4s(join(dir, e.name))) : extname(e.name) === ".mp4" ? [join(dir, e.name)] : []);

/** A file among `among` with the same bytes as `from`, compared by size first. A candidate that
 * cannot be read (gone, or no permission) is not a match; an unreadable `from` throws.
 * @param {string} from @param {string[]} among */
function sameAs(from, among) {
  const size = statSync(from).size;
  /** @param {() => boolean} test */
  const safe = (test) => { try { return test(); } catch { return false; } };
  const fits = among.filter((f) => safe(() => statSync(f).size === size));
  if (!fits.length) return undefined;
  const bytes = readFileSync(from);
  return fits.find((f) => safe(() => readFileSync(f).equals(bytes)));
}

/** A name in dir that does not exist yet: <stem>-<stamp>.mp4, then <stem>-<stamp>-2.mp4 and so on.
 * @param {string} dir @param {string} stem @param {Date} time */
function freeName(dir, stem, time) {
  for (let n = 1; ; n++) {
    const name = join(dir, `${stem}-${stamp(time)}${n > 1 ? `-${n}` : ""}.mp4`);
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

// The plan: each render against the whole library and the renders before it in this run.
// ponytail: reads every same-sized library file per render; index by hash if the library gets large.
const library = mp4s(dest);
/** @type {Map<string, string>} planned copy: source file -> library path */
const planned = new Map();
let failed = false;
const rows = files.flatMap((from) => {
  try { return [plan(from)]; }
  catch (e) {
    failed = true;
    console.error(`failed ${from}: ${/** @type {Error} */ (e).message}`);
    return [];
  }
});
/** @param {string} from */
function plan(from) {
  const have = sameAs(from, library);
  if (have) return { action: "in library", from, to: have };
  const twin = sameAs(from, [...planned.keys()]);
  if (twin) return { action: "duplicate", from, to: /** @type {string} */ (planned.get(twin)) };
  const to = join(dest, ...place(from).split(sep).filter(Boolean).map(short), basename(from));
  planned.set(from, to);
  return { action: "copy", from, to };
}

const root = resolve(target);
const table = rows.map((r) => [r.action, relative(root, r.from) || basename(r.from), relative(dest, r.to)]);
const w = [0, 1].map((i) => Math.max(...table.map((t) => /** @type {string} */ (t[i]).length), 6));
console.log(`${"action".padEnd(/** @type {number} */ (w[0]))}  ${"source".padEnd(/** @type {number} */ (w[1]))}  library (${dest})`);
for (const t of table) console.log(`${t[0]?.padEnd(/** @type {number} */ (w[0]))}  ${t[1]?.padEnd(/** @type {number} */ (w[1]))}  ${t[2]}`);
const todo = rows.filter((r) => r.action === "copy");
console.log(`\n${todo.length} to copy, ${rows.length - todo.length} already in the library or identical to another render.`);
if (!doCopy) {
  if (todo.length) console.log("Dry run: nothing copied. Run again with --copy to copy.");
  process.exit(failed ? 1 : 0);
}

for (const r of rows) if (r.action !== "copy") console.log(`already saved: ${r.to}`);
for (const { from, to } of todo) {
  try {
    const outDir = dirname(to);
    const stem = basename(to, ".mp4");
    mkdirSync(outDir, { recursive: true });
    locked(outDir, () => {
      const same = sameAs(from, mp4s(outDir));
      if (same) {
        console.log(`already saved: ${same}`);
        return;
      }
      if (!existsSync(to)) {
        copy(from, to);
        console.log(`saved: ${to}`);
      } else if (statSync(from).mtimeMs >= statSync(to).mtimeMs) {
        renameSync(to, freeName(outDir, stem, statSync(to).mtime));
        copy(from, to);
        console.log(`saved: ${to} (the earlier copy is kept beside it)`);
      } else {
        const older = freeName(outDir, stem, statSync(from).mtime);
        copy(from, older);
        console.log(`saved: ${older} (an older render; ${to} is newer)`);
      }
    });
  } catch (e) {
    failed = true;
    console.error(`failed ${from}: ${/** @type {Error} */ (e).message}`);
  }
}
if (failed) process.exitCode = 1;
