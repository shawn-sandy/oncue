#!/usr/bin/env node
// @ts-check
/**
 * Find every finished render under a folder and copy it to one library outside the checkout, so
 * videos survive a deleted worktree or clone. Never moves, deletes or overwrites a file.
 *
 * Usage: node save-videos.mjs <folder> [--copy] [--since <ms>]
 * Without --copy it is a dry run: it prints a table of what it would copy and copies nothing.
 * --since keeps only renders changed at or after that time (ms since 1970): the render, one of its covers,
 * or its post kit's copy.md or log.json. The Stop hook passes the session's start, so it saves only the
 * session's own videos; with none, it prints nothing and exits 0.
 * Library: $ONCUE_VIDEOS, default ~/Movies/OnCue (see place()).
 *
 * Finished renders:
 *   short.mp4 beside a short.json            -> <project>/<video>/short.mp4 or <repo>/<path in repo>/short.mp4
 *   projects/<project>/renders/<name>.mp4    -> <repo>/<project>/<name>/<name>.mp4
 *     with projects/<project>/scripts/<name>/short.json, also <repo>/<project>/<name>-cover-<format>.png
 *     and <repo>/<project>/<name>.md (one folder holds every render of the project, so names carry <name>)
 *   <folder>/<folder>.mp4                    -> <repo>/<path in repo>/<folder>.mp4
 * Never: anything under build/, previous/, node_modules/; preview-*.mp4, short-silent.mp4, clean.mp4.
 *
 * A render whose bytes are anywhere in the library already is skipped. Otherwise the newest render
 * keeps the plain name and every other one is kept beside it as <name>-<YYYYMMDD-HHMMSS>.mp4,
 * stamped with its render time.
 *
 * A render with a source folder (a short.mp4 beside a short.json, or a renders/<name>.mp4 whose
 * scripts/<name>/ holds a short.json; see sourceOf()) also brings its cover: every
 * cover/cover-<format>.png and .mp4 in the source is saved into the video's library folder the same
 * way, checked against that folder only, so a cover made after the video was saved is saved on the
 * next run. With --copy the folder also gets video.md (<name>.md for a renders/ render), rewritten
 * each run: the title, source folder, video and cover file names, and the
 * story, review page and production record links from story.md and NOTES.md, as front matter, and
 * for a short.mp4 only, the files onair needs to publish the video once its source is gone (INPUTS), kept
 * as they are named beside short.json; a publish/log.json already in the library keeps its posts (see mergeLog()).
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";

const SKIP = new Set(["node_modules", ".git", "build", "previous", "oncue-engine"]);
const JUNK = (/** @type {string} */ name) => /^preview-.*\.mp4$/.test(name) || name === "short-silent.mp4" || name === "clean.mp4";

const args = process.argv.slice(2);
const sinceAt = args.indexOf("--since");
const sinceArg = sinceAt < 0 ? undefined : (args[sinceAt + 1] ?? "");
// Number("") is 0, which would keep every render: a blank value is a usage error, not "since 1970".
const since = sinceArg === undefined ? undefined : sinceArg.trim() ? Number(sinceArg) : NaN;
const rest = sinceAt < 0 ? args : args.filter((_, i) => i !== sinceAt && i !== sinceAt + 1);
const target = rest.find((a) => !a.startsWith("--"));
if (!target || rest.some((a) => a.startsWith("--") && a !== "--copy") || (since !== undefined && !Number.isFinite(since))) {
  console.error("usage: save-videos.mjs <folder> [--copy] [--since <ms>]");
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
 * <repository>/<project>/<name> for projects/<project>/renders/<name>.mp4; otherwise <repository>/<path in the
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
    return renders ? join(repo, project, basename(file, ".mp4")) : join(repo, git("--show-prefix") || basename(folder));
  } catch {
    return renders ? join(basename(dirname(dirname(dirname(folder)))), project, basename(file, ".mp4")) : join(basename(dirname(folder)), basename(folder));
  }
}

/** A folder name of at most 40 characters: a longer one keeps its first 33 and adds "-" and a
 * 6-character hash of the whole name, so two long names that start alike stay apart.
 * @param {string} name */
const short = (name) => name.length <= 40 ? name : `${name.slice(0, 33)}-${createHash("sha256").update(name).digest("hex").slice(0, 6)}`;

/** A short.mp4 beside a short.json: the renders that bring a cover, a video.md and the publish inputs. @param {string} render */
function isShort(render) { return basename(render) === "short.mp4" && existsSync(join(dirname(render), "short.json")); }

/** The folder holding a render's short.json and cover/: beside a short.mp4, or for
 * projects/<project>/renders/<name>.mp4, projects/<project>/scripts/<name>/ when it holds a short.json.
 * @param {string} render @returns {string | undefined} */
function sourceOf(render) {
  if (isShort(render)) return dirname(render);
  if (!isRenders(dirname(render))) return undefined;
  const scripts = join(dirname(dirname(render)), "scripts"), src = join(scripts, basename(render, ".mp4"));
  // Real folders only, as find() keeps: a symlinked scripts/ or scripts/<name>/ could copy files from outside the checkout.
  const real = (/** @type {string} */ d) => { try { return lstatSync(d).isDirectory(); } catch { return false; } };
  return real(scripts) && real(src) && existsSync(join(src, "short.json")) ? src : undefined;
}

/** The library name of a cover: its own name beside a short.mp4; <name>-cover-<format> beside a
 * renders/<name>.mp4, which is saved in the render's own library folder.
 * @param {string} render @param {string} cover */
const coverName = (render, cover) => isShort(render) ? basename(cover) : `${basename(render, ".mp4")}-${basename(cover)}`;

/** The cover files of a render with a source folder: cover/cover-<format>.png and .mp4 in it.
 * @param {string} render */
function coversOf(render) {
  const src = sourceOf(render);
  if (!src) return [];
  const dir = join(src, "cover");
  // A real folder of regular files only, as find() keeps: a symlinked cover or cover/ could copy
  // files from outside the checkout.
  // ponytail: a swap to a symlink between this check and the copy is not caught; open with O_NOFOLLOW if that matters.
  try {
    if (!lstatSync(dir).isDirectory()) return [];
    return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && /^cover-[\w-]+\.(png|mp4)$/.test(e.name)).map((e) => join(dir, e.name)).sort();
  } catch { return []; }
}

/** What onair's prepare and connectors read beside short.json, copied with --copy from the source of
 * the folder's short.mp4. Regular files only, as coversOf() keeps. */
const INPUTS = ["short.json", "words.json", "music.json", "research.md", "story.md", "build/timeline.json",
  "publish/copy.md", "publish/captions.srt", "publish/checks.json", "publish/log.json"];

/** @param {Date} d */
const stamp = (d) => d.toISOString().replace(/\.\d+Z$/, "").replace(/[-:]/g, "").replace("T", "-");

if (!existsSync(resolve(target))) {
  console.error(`no such folder: ${resolve(target)}`);
  process.exit(1);
}
const found = find(resolve(target)).sort();
if (!found.length) {
  console.error(`no short.mp4 beside a short.json, projects/<project>/renders/*.mp4 or <folder>/<folder>.mp4 under ${resolve(target)}`);
  process.exit(1);
}
const files = since === undefined ? found : found.filter((render) => changedSince(render, /** @type {number} */ (since)));
if (!files.length) process.exit(0);

/** Did the render, one of its covers, or its post kit's copy.md or log.json change at or after `ms`? The
 * publish/ folder counts too: its time changes when a file in it is deleted, which the sync below must mirror.
 * @param {string} render @param {number} ms */
function changedSince(render, ms) {
  const src = sourceOf(render);
  const kit = src ? [join(src, "publish"), join(src, "publish", "copy.md"), join(src, "publish", "log.json")] : [];
  return [render, ...coversOf(render), ...kit].some((f) => { try { return statSync(f).mtimeMs >= ms; } catch { return false; } });
}

/** @param {string} dir @param {string} [ext] @returns {string[]} every file with ext (default .mp4) under dir */
const mp4s = (dir, ext = ".mp4") => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (e.name === ".lock" ? [] : mp4s(join(dir, e.name), ext)) : extname(e.name) === ext ? [join(dir, e.name)] : []);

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

/** A name in dir that does not exist yet: <stem>-<stamp><ext>, then <stem>-<stamp>-2<ext> and so on.
 * @param {string} dir @param {string} stem @param {Date} time @param {string} ext */
function freeName(dir, stem, time, ext) {
  for (let n = 1; ; n++) {
    const name = join(dir, `${stem}-${stamp(time)}${n > 1 ? `-${n}` : ""}${ext}`);
    if (!existsSync(name)) return name;
  }
}

/** Copy keeping the render's file time, so the newest render is still known later. The bytes go to
 * <to>.part first and are renamed into place, so a sweep stopped partway (the Stop hook times out
 * after a minute) never leaves a cut-off file under the real name; mp4s() ignores *.part.
 * @param {string} from @param {string} to */
function copy(from, to) {
  const part = `${to}.part`;
  copyFileSync(from, part);
  const { atime, mtime } = statSync(from);
  utimesSync(part, atime, mtime);
  renameSync(part, to);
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
      // Move a stale lock aside before removing it: only one waiting run can move it, so two never both take it over.
      // ponytail: a run that checked the age just before another took the lock over can still move the new lock; a lock file holding the owner's pid closes that.
      try {
        if (Date.now() - statSync(lock).mtimeMs > 600_000) {
          const stale = `${lock}-stale-${process.pid}`;
          renameSync(lock, stale);
          rmSync(stale, { recursive: true, force: true });
        }
      } catch { /* released or taken over meanwhile */ }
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
  try {
    const video = plan(from);
    // Only into the video's own folder: not where identical bytes were found under another name.
    if (!ownFolder(video)) return [video];
    const covers = coversOf(from).map((c) => {
      const to = join(dirname(video.to), coverName(from, c));
      return { action: sameAs(c, [to]) ? "in library" : "copy", from: c, to };
    });
    return [video, ...covers];
  }
  catch (e) {
    failed = true;
    console.error(`failed ${from}: ${/** @type {Error} */ (e).message}`);
    return [];
  }
});
/** Is the video's library copy in the folder place() gives it? @param {{ from: string, to: string }} row */
function ownFolder(row) {
  const parts = place(row.from).split(sep).filter(Boolean).map(short);
  const folders = [join(dest, ...parts)];
  // A render saved before per-video folders sits flat in its project folder: its covers and index stay there.
  if (isRenders(dirname(row.from))) folders.push(join(dest, ...parts.slice(0, -1)));
  return folders.includes(dirname(row.to));
}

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
    const ext = extname(to);
    const stem = basename(to, ext);
    mkdirSync(outDir, { recursive: true });
    locked(outDir, () => {
      // Only this file's own name and its stamped copies: another video's identical cover is not this one's.
      /** @param {string} n */
      const own = (n) => n === `${stem}${ext}` || (n.startsWith(`${stem}-`) && n.endsWith(ext) && /^\d{8}-\d{6}(-\d+)?$/.test(n.slice(stem.length + 1, -ext.length)));
      const same = sameAs(from, mp4s(outDir, ext).filter((f) => dirname(f) === outDir && own(basename(f))));
      if (same) {
        console.log(`already saved: ${same}`);
        return;
      }
      if (!existsSync(to)) {
        copy(from, to);
        console.log(`saved: ${to}`);
      } else if (statSync(from).mtimeMs >= statSync(to).mtimeMs) {
        renameSync(to, freeName(outDir, stem, statSync(to).mtime, ext));
        copy(from, to);
        console.log(`saved: ${to} (the earlier copy is kept beside it)`);
      } else {
        const older = freeName(outDir, stem, statSync(from).mtime, ext);
        copy(from, older);
        console.log(`saved: ${older} (an older render; ${to} is newer)`);
      }
    });
  } catch (e) {
    failed = true;
    console.error(`failed ${from}: ${/** @type {Error} */ (e).message}`);
  }
}

/** The first value after "<label>:" in text, unless it is a blank (______) or a YAML comment.
 * @param {string} text @param {string} label */
function field(text, label) {
  const v = text.match(new RegExp(`${label}:[ \\t]*(\\S+)`, "i"))?.[1];
  return v && !/^[#_]/.test(v) ? v : undefined;
}

/** video.md for a render with a source folder, saved as `to`: front matter a publish step can read, then links.
 * @param {string} from @param {string} to */
function videoMd(from, to) {
  const src = /** @type {string} */ (sourceOf(from));
  const read = (/** @type {string} */ f) => { try { return readFileSync(join(src, f), "utf8"); } catch { return ""; } };
  let title = basename(src);
  try { title = JSON.parse(read("short.json")).title || title; } catch { /* no title: the folder name */ }
  const notes = read("NOTES.md"), story = read("story.md");
  const links = {
    story_url: field(story, "story_url") ?? field(notes, "Story URL"),
    review_url: field(notes, "Review page URL") ?? field(notes, "Review URL"),
    production_record: field(notes, "Production record"),
  };
  const covers = coversOf(from).map((c) => coverName(from, c));
  const q = JSON.stringify;
  return [
    "---",
    `title: ${q(title)}`,
    `source: ${q(src)}`,
    `video: ${q(basename(to))}`,
    ...(covers.length ? ["covers:", ...covers.map((c) => `  - ${q(c)}`)] : []),
    ...Object.entries(links).flatMap(([k, v]) => v ? [`${k}: ${q(v)}`] : []),
    "---",
    "",
    `# ${title}`,
    "",
    `- Video: [${basename(to)}](${basename(to)})`,
    ...covers.map((c) => `- Cover: [${c}](${c})`),
    ...(links.story_url ? [`- Story: ${links.story_url}`] : []),
    ...(links.review_url ? [`- Storyboard review: ${links.review_url}`] : []),
    ...(links.production_record ? [`- Production record: ${links.production_record}`] : []),
    `- Source: \`${src}\``,
    "",
  ].join("\n");
}

/** The source's publish/log.json plus every post the library's log holds for a platform the source
 * has none of: a post made from the library after its source was gone is never forgotten, so it is
 * never made twice. Throws, naming the file, on a log that is not { posts: [...] }.
 * @param {Buffer} source @param {string} sourceName @param {string} library */
function mergeLog(source, sourceName, library) {
  const posts = (/** @type {string} */ text, /** @type {string} */ name) => {
    let list;
    try { list = JSON.parse(text)?.posts; } catch (e) { throw new Error(`${name}: ${/** @type {Error} */ (e).message}`); }
    if (!Array.isArray(list)) throw new Error(`${name}: no posts list`);
    return /** @type {{ platform?: string }[]} */ (list);
  };
  const ours = posts(source.toString("utf8"), sourceName), theirs = posts(readFileSync(library, "utf8"), library);
  return Buffer.from(JSON.stringify({ posts: [...ours, ...theirs.filter((p) => !ours.some((o) => o?.platform === p?.platform))] }, null, 2) + "\n");
}

/** Copy each of INPUTS that src has into outDir, when it differs. One src lacks is removed from outDir,
 * so the inputs always belong to the render kept as short.mp4: never publish/log.json, the record of posts.
 * @param {string} src @param {string} outDir */
function saveInputs(src, outDir) {
  for (const f of INPUTS) {
    const from = join(src, f), to = join(outDir, f);
    let bytes;
    // A regular file in a real folder only: a symlinked file, publish/ or build/ could copy from outside the checkout.
    /** @param {string} p */
    const kind = (p) => { try { return lstatSync(p); } catch (e) { if (/** @type {NodeJS.ErrnoException} */ (e).code === "ENOENT") return null; throw e; } };
    const parent = dirname(f) === "." ? null : kind(join(src, dirname(f)));
    const file = parent && !parent.isDirectory() ? null : kind(from);
    if (!file?.isFile()) {
      if (f !== "publish/log.json" && existsSync(to)) { rmSync(to); console.log(`removed: ${to} (not beside the saved render)`); }
      continue;
    }
    bytes = readFileSync(from); // a file that cannot be read throws: the library's copy is kept and the failure reported
    if (f === "publish/log.json" && existsSync(to)) bytes = mergeLog(bytes, from, to);
    if (existsSync(to) && readFileSync(to).equals(bytes)) continue;
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, bytes);
    console.log(`copied: ${to}`); // not "saved:", which the Stop hook reports: one line per video
  }
}

// video.md beside each saved short.mp4 (<name>.md beside a renders/<name>.mp4), so the library folder
// says what it holds and where it came from. Several worktrees can save renders of one video into one
// place: the index describes the source whose bytes are the kept render (the newest), and is left as
// it is when none is. Only a short.mp4's folder gets the publish inputs: a renders/ library folder
// holds every render of its project, and their short.json files would overwrite one another.
/** @type {Map<string, string[]>} kept render in the library -> the sources saved as it */
const sources = new Map();
for (const r of rows) {
  if (!sourceOf(r.from) || extname(r.to) !== ".mp4" || !ownFolder(r)) continue;
  const kept = join(dirname(r.to), basename(r.from));
  sources.set(kept, [...(sources.get(kept) ?? []), r.from]);
}
for (const [kept, froms] of sources) {
  const outDir = dirname(kept);
  try {
    const md = froms.some(isShort) ? join(outDir, "video.md") : join(outDir, `${basename(kept, ".mp4")}.md`);
    locked(outDir, () => {
      const from = froms.find((f) => sameAs(f, [kept]));
      if (!from) return;
      const text = videoMd(from, kept);
      if (!existsSync(md) || readFileSync(md, "utf8") !== text) writeFileSync(md, text);
      if (isShort(from)) saveInputs(dirname(from), outDir);
    });
  } catch (e) {
    failed = true;
    console.error(`failed video.md or publish files in ${outDir}: ${/** @type {Error} */ (e).message}`);
  }
}
if (failed) process.exitCode = 1;
