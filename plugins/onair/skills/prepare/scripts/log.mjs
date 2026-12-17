// @ts-check
// Record one confirmed post for one video, so nothing is posted twice and the status is written down.
//
//   node log.mjs <video folder> <platform> --url <url> --visibility <public|unlisted|private> [--force]
//   node log.mjs --check <video folder> <platform>
//
// Appends to <video folder>/publish/log.json, rewrites the NOTES.md "Published:" line (one line per
// platform; CHECKLIST.md in an older project that has no NOTES.md) and fills the Published cell of the video's row in the project README when that row exists.
// A platform already in the log is refused; --force replaces its entry (a change of visibility).
// The video folder may also be a library folder or its video.md, resolved as prepare.mjs does, so the log stays in one place.
// Posts in a library folder's own log (made while the source was gone) are added to the source's records first, so a
// post is never made twice: the library folder given, or, given the source, every library folder whose video.md names it
// (the library is $ONCUE_VIDEOS, default ~/Movies/OnCue, as oncue's save-videos uses). --check only reads: the merge stays in memory.
// --check exits 0 only when the platform's URL is in log.json and, when that notes file exists, on its Published line.
// Exit 0 done, 1 refused or not recorded, 2 wrong arguments, 3 the records are damaged or disagree (never a reason to post again).
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { videoFolder } from "./prepare.mjs";

const LABELS = /** @type {Record<string, string>} */ ({ youtube: "YouTube", instagram: "Instagram", linkedin: "LinkedIn", facebook: "Facebook", x: "X" });
const VISIBILITY = ["public", "unlisted", "private"];
/** @param {string} p */
const label = (p) => LABELS[p] ?? p[0]?.toUpperCase() + p.slice(1);
const PUBLISHED = /^- \[[ x]\] Published:/;
/** A Published line this script wrote for the platform. @param {string} line @param {string} p */
const mine = (line, p) => PUBLISHED.test(line) && line.includes(`Published: ${label(p)} (`);
/** Read a text file as lines, remembering its line ending. @param {string} file @returns {{ lines: string[], eol: string }} */
const lines = (file) => { const text = readFileSync(file, "utf8"); return { lines: text.split(/\r?\n/), eol: text.includes("\r\n") ? "\r\n" : "\n" }; };

/** @returns {never} */
function usage() {
  console.error("usage: log.mjs <video folder> <platform> --url <http(s) url> --visibility <public|unlisted|private> [--force]\n       log.mjs --check <video folder> <platform>");
  process.exit(2);
}
/** @param {string} msg @returns {never} */
function refuse(msg, code = 1) { console.error(msg); process.exit(code); }

const args = process.argv.slice(2);
/** @type {string[]} */
const rest = [];
/** @type {Record<string, string | true>} */
const opt = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i] ?? "";
  if (a === "--check" || a === "--force") opt[a.slice(2)] = true;
  else if (a === "--url" || a === "--visibility") { const v = args[++i]; if (v === undefined) usage(); opt[a.slice(2)] = v; }
  else if (a.startsWith("--")) usage();
  else rest.push(a);
}
const [folderArg, platform] = rest;
if (rest.length !== 2 || !folderArg || !platform || !/^[a-z]+$/.test(platform)) usage();
const given = basename(resolve(folderArg)) === "video.md" ? dirname(resolve(folderArg)) : resolve(folderArg);
const folder = videoFolder(given), logFile = join(folder, "publish", "log.json");
// Projects made before new-project put everything in one folder keep the same checklist in CHECKLIST.md.
const notesName = existsSync(join(folder, "NOTES.md")) || !existsSync(join(folder, "CHECKLIST.md")) ? "NOTES.md" : "CHECKLIST.md", notesFile = join(folder, notesName);

/** @param {string} file @returns {{ posts: { platform: string, url: string, visibility: string, date: string }[] }} */
function load(file) {
  if (!existsSync(file)) return { posts: [] };
  try {
    const data = JSON.parse(readFileSync(file, "utf8"));
    if (!Array.isArray(data?.posts)) throw new Error("no posts list");
    for (const p of data.posts) for (const k of ["platform", "url", "visibility", "date"]) if (typeof p?.[k] !== "string" || !p[k]) throw new Error(`a post has no ${k}`);
    return data;
  } catch (e) { return refuse(`${file}: ${e instanceof Error ? e.message : e}`, 3); }
}
const log = load(logFile);
/** A path with its symlinks resolved, so one folder reached two ways compares equal. @param {string} p */
const real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
/** The library folders saved for this video: the one given, and every one in the library whose video.md names this source. @returns {string[]} */
function libraries() {
  const lib = resolve(process.env.ONCUE_VIDEOS || join(homedir(), "Movies", "OnCue")), me = real(folder);
  const found = given === folder ? [] : [given];
  try {
    // ponytail: walks the whole library on each run; index video.md sources if the library grows to many thousands of files
    if (existsSync(lib)) for (const f of readdirSync(lib, { recursive: true, encoding: "utf8" })) {
      const d = dirname(join(lib, f));
      if (basename(f) === "video.md" && real(videoFolder(d)) === me) found.push(d);
    }
  } catch (e) { refuse(`the video library ${lib} cannot be read, so earlier posts cannot be ruled out: ${e instanceof Error ? e.message : e}`, 3); }
  return [...new Map(found.map((d) => [real(d), d])).values()].filter((d) => real(d) !== me);
}
const fromLibrary = libraries().flatMap((d) => load(join(d, "publish", "log.json")).posts)
  .filter((p, i, all) => !log.posts.some((o) => o.platform === p.platform) && all.findIndex((o) => o.platform === p.platform) === i);
log.posts.push(...fromLibrary);
if (fromLibrary.length && !opt.check) { // --check only reads: the source's records are filled in on the next write
  console.log(`added from the library's log: ${fromLibrary.map((p) => `${p.platform} ${p.url}`).join(", ")}; updated: ${records().join(", ")}`);
}
const had = log.posts.find((p) => p.platform === platform);

if (opt.check) {
  if (!had) refuse(`${platform}: no post recorded in publish/log.json`);
  // A post found only in a library log is not on the source's Published line yet; the log is enough.
  if (!fromLibrary.includes(had) && existsSync(notesFile) && !readFileSync(notesFile, "utf8").split("\n").some((l) => mine(l, platform) && l.includes(had.url))) refuse(`${platform}: ${had.url} is in publish/log.json but not on a Published line of ${notesName}`, 3);
  console.log(`${platform}: ${had.url} (${had.visibility}, ${had.date})`);
  process.exit(0);
}

const url = opt.url, visibility = opt.visibility;
// The URL ends up in Markdown files, so it must be a plain web address with nothing that breaks a link or a table.
if (typeof url !== "string" || !/^https?:\/\/[^\s()|<>]+$/.test(url) || !URL.canParse(url)) usage();
if (typeof visibility !== "string" || !VISIBILITY.includes(visibility)) usage();
if (!existsSync(join(folder, "short.json"))) refuse(`No short.json in ${folder}: that is not a video folder`);
if (had && !opt.force) refuse(`${platform} is already recorded for this video: ${had.url} (${had.visibility}, ${had.date}). Nothing changed; pass --force to replace the entry.`);

const now = new Date(), two = (/** @type {number} */ n) => String(n).padStart(2, "0");
const post = { platform, url, visibility, date: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}` }; // the local date, as the person would write it
if (had) log.posts[log.posts.indexOf(had)] = post; else log.posts.push(post);
const done = records();
console.log(`${label(platform)} recorded as ${visibility}: ${url}\nupdated: ${done.join(", ")}`);

/** Write log.json, the notes file's Published lines and the project README row from `log`. @returns {string[]} what was updated */
function records() {
  mkdirSync(join(folder, "publish"), { recursive: true });
  writeFileSync(logFile, JSON.stringify(log, null, 2) + "\n");
  const done = ["publish/log.json"];

  // The notes file: one Published line per logged platform, where the scaffolded line was. A Published line for
  // a platform this log does not hold (added by hand) is kept.
  if (existsSync(notesFile)) {
    const { lines: all, eol } = lines(notesFile);
    const ours = (/** @type {string} */ l) => /^- \[ \] Published: URL: _*\s/.test(l) || log.posts.some((p) => mine(l, p.platform));
    const fresh = log.posts.map((p) => `- [x] Published: ${label(p.platform)} (${p.visibility}): URL: ${p.url} Date: ${p.date}`);
    // The new lines go where this log's first line (or the placeholder) was; failing that, after the last Published line.
    let at = all.findIndex(ours);
    if (at < 0) at = all.findLastIndex((l) => PUBLISHED.test(l)) + 1 || (all.at(-1) === "" ? all.length - 1 : all.length);
    const kept = [...all.slice(0, at).filter((l) => !ours(l)), ...fresh, ...all.slice(at).filter((l) => !ours(l))];
    writeFileSync(notesFile, kept.join(eol));
    done.push(notesName);
  }

  // Project README: | `video` | Format | Status | Published |. Links for other platforms already in the cell are kept.
  const readme = resolve(folder, "..", "..", "README.md"), video = basename(folder);
  if (existsSync(readme)) { // only a row naming this video is touched
    const { lines: all, eol } = lines(readme);
    const at = all.findIndex((l) => l.startsWith(`| \`${video}\` |`));
    const cells = at >= 0 ? (all[at] ?? "").split("|") : [];
    if (cells.length >= 6) { // "", video, format, status, published, ""
      const others = (cells[4] ?? "").split(",").map((c) => c.trim()).filter((c) => c && !log.posts.some((p) => c.startsWith(`[${label(p.platform)}](`)));
      cells[4] = ` ${[...others, ...log.posts.map((p) => `[${label(p.platform)}](${p.url})`)].join(", ")} `;
      all[at] = cells.join("|");
      writeFileSync(readme, all.join(eol));
      done.push("the project README row");
    }
  }
  return done;
}
