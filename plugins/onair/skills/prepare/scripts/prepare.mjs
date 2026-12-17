// @ts-check
// Build the post kit for one finished video: captions, platform copy to fill in, and pre-flight checks.
//
//   node prepare.mjs <video folder> [--force]
//
// The video folder may also be a library folder saved by oncue's save-videos, or its video.md: see videoFolder().
// The first line printed names the folder the kit was built in.
//
// Reads only the files beside the video's short.json (words.json, music.json, research.md, short.mp4,
// build/timeline.json) and writes <video folder>/publish/captions.srt, copy.md and checks.json.
// copy.md is kept when it already exists, so reviewed copy survives a second run; --force rewrites it.
// Exit 0 written, 1 no short.json or malformed JSON, 2 wrong arguments.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_CHARS = 42, MAX_SECONDS = 3;
// The engine starts the voiceover this long into the render (LEAD in the engine's timeline); build/timeline.json overrides it.
const ENGINE_LEAD = 0.3;

/** @param {string} p @returns {string | null} */
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : null);
/** @param {string} p @returns {any} */
const json = (p) => {
  const t = read(p);
  try { return t === null ? null : JSON.parse(t); } catch (e) { throw new Error(`${p}: ${e instanceof Error ? e.message : e}`); }
};
/** @param {string} p @returns {number | null} */
const seconds = (p) => {
  try { return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], { stdio: ["ignore", "pipe", "ignore"] }).toString().trim()) || null; }
  catch { return null; } // ponytail: no ffprobe (or an unreadable file) means no length check, reported as unknown
};

/**
 * The folder to publish from. A library folder saved by oncue's save-videos (it holds video.md), or that
 * video.md, stands for its source folder while the source still holds short.json, so a video keeps one
 * kit and one publish log; once the source is gone (a deleted worktree), the library folder is used.
 * @param {string} path @returns {string}
 */
export function videoFolder(path) {
  const dir = basename(path) === "video.md" ? dirname(path) : path;
  const raw = read(join(dir, "video.md"))?.match(/^source: (".*")$/m)?.[1];
  let source;
  try { source = raw && JSON.parse(raw); } catch { /* not a quoted path: no source */ }
  return typeof source === "string" && existsSync(join(source, "short.json")) ? source : dir;
}

/**
 * Group timed words into caption cues: at most 42 characters and about 3 seconds, ending on a sentence.
 * @param {{ text: string, type?: string, start: number, end: number }[]} words @param {number} lead seconds added to every time
 * @returns {{ start: number, end: number, text: string }[]}
 */
export function cues(words, lead) {
  /** @type {{ start: number, end: number, text: string }[]} */
  const out = [];
  /** @type {{ start: number, end: number, text: string } | null} */
  let cue = null;
  for (const w of words) {
    const text = String(w.text ?? "").trim();
    if (!text || (w.type && w.type !== "word") || !Number.isFinite(w.start) || !Number.isFinite(w.end)) continue; // an untimed word cannot be placed
    if (cue && (cue.text.length + 1 + text.length > MAX_CHARS || w.end + lead - cue.start > MAX_SECONDS || /[.!?]["')\]]?$/.test(cue.text))) { out.push(cue); cue = null; }
    if (cue) { cue.text += ` ${text}`; cue.end = w.end + lead; }
    else cue = { start: w.start + lead, end: w.end + lead, text };
  }
  if (cue) out.push(cue);
  return out;
}

/** @param {number} t seconds @returns {string} HH:MM:SS,mmm */
const stamp = (t) => {
  const ms = Math.round(t * 1000), p = (/** @type {number} */ n, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
/** @param {{ start: number, end: number, text: string }[]} list */
export const srt = (list) => list.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join("\n");

/** Every http(s) URL in a Markdown file, once, without the punctuation Markdown puts after it. @param {string | null} md */
export const sources = (md) => [...new Set([...(md ?? "").matchAll(/https?:\/\/[^\s<>"'`\]]+/g)].map((m) => {
  let u = m[0];
  // Trailing punctuation is the sentence's or Markdown's; a ")" is the link's own only while its "(" is in the URL.
  for (let was = ""; was !== u;) { was = u; u = u.replace(/[.,;:!?*_]+$/, ""); if (u.endsWith(")") && u.split("(").length <= u.split(")").length - 1) u = u.slice(0, -1); }
  return u;
}))];

/**
 * @param {string} dir @param {{ force?: boolean }} [options]
 * @returns {{ folder: string, written: string[], kept: string[], checks: any }}
 */
export function prepare(path, { force = false } = {}) {
  const dir = videoFolder(path);
  const short = json(join(dir, "short.json"));
  if (!short && existsSync(join(dir, "video.md"))) throw new Error(`No short.json in the library folder ${dir}, and its source folder is gone: run oncue's collect-videos while a checkout of the video still exists, so its files are saved with it`);
  if (!short) throw new Error(`No short.json in ${dir}`);
  const title = String(short.title ?? "").trim();
  const width = Number(short.format?.width) || 1080, height = Number(short.format?.height) || 1920;
  const portrait = width <= height; // the engine's rule: only wider than tall is the landscape layout
  const mp4 = join(dir, "short.mp4"), exists = existsSync(mp4), length = exists ? seconds(mp4) : null;
  const wordsFile = json(join(dir, "words.json"));
  const words = Array.isArray(wordsFile) ? wordsFile : wordsFile?.words ?? [];
  const lead = Number(json(join(dir, "build", "timeline.json"))?.lead ?? ENGINE_LEAD);
  const list = cues(words, lead);
  const credit = String(json(join(dir, "music.json"))?.credit ?? "").trim();
  const urls = sources(read(join(dir, "research.md")));

  /** @type {string[]} */
  const shared = [];
  if (!exists) shared.push("short.mp4 is missing: render the video first");
  if (!title) shared.push("short.json has no title");
  const youtube = [...shared], instagram = [...shared];
  if (title.length > 100) youtube.push(`the title is ${title.length} characters; YouTube allows 100`);
  if (!list.length) youtube.push("words.json has no timed words, so there are no captions");
  if (portrait && length !== null && length > 180) youtube.push(`a vertical video of ${length.toFixed(1)} s is over the 3 minute limit for a Short`);
  if (height <= width) instagram.push(`a Reel must be vertical; this video is ${width}x${height}`);
  if (length !== null && (length < 3 || length > 90)) instagram.push(`a Reel runs 3 to 90 s; this video is ${length.toFixed(1)} s`);
  const checks = {
    video: { file: "short.mp4", exists, seconds: length, width, height, aspect: portrait ? "portrait" : "landscape" },
    captions: { file: "captions.srt", cues: list.length, lead },
    // In a video folder the covers are in cover/; in a library folder they sit beside short.mp4.
    covers: Object.fromEntries(["16x9", "9x16"].map((f) => [f, [`cover/cover-${f}.png`, `cover-${f}.png`].find((p) => existsSync(join(dir, p))) ?? null])),
    platforms: {
      youtube: { ok: youtube.length === 0, kind: portrait ? "short" : "video", problems: youtube },
      instagram: { ok: instagram.length === 0, kind: "reel", problems: instagram },
    },
  };

  const facts = [credit ? `Music: ${credit}` : "", urls.length ? `Sources:\n${urls.map((u) => `- ${u}`).join("\n")}` : ""].filter(Boolean).join("\n\n");
  const copy = `# Post kit: ${title || "(untitled)"}

Approved: no

Change \`Approved: no\` to \`Approved: <date>\` only when the person has read this file and said yes.
Fill in every spot marked with a write comment, and remove the comment. The music credit comes from the video's own files: keep it as it is.
Sources lists every link in research.md: remove any that is not a source for something the video says,
such as a review page or a private link.

Video: short.mp4, ${width}x${height} (${checks.video.aspect})${length === null ? "" : `, ${length.toFixed(1)} s`}
Captions: captions.srt, ${list.length} cues

## YouTube

Title: ${title}
Made for kids: no

### Description

<!-- write: the description, two or three short paragraphs -->
${facts ? `\n${facts}\n` : ""}
### Hashtags

${portrait ? "#Shorts " : ""}<!-- write: three to five hashtags -->

## Instagram

### Caption

<!-- write: the caption, one short paragraph -->
${credit ? `\nMusic: ${credit}\n` : ""}
### Hashtags

<!-- write: five to ten hashtags -->
`;

  const out = join(dir, "publish"), written = [], kept = [];
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "captions.srt"), srt(list));
  writeFileSync(join(out, "checks.json"), JSON.stringify(checks, null, 2) + "\n");
  written.push("publish/captions.srt", "publish/checks.json");
  if (force || !existsSync(join(out, "copy.md"))) { writeFileSync(join(out, "copy.md"), copy); written.push("publish/copy.md"); }
  else kept.push("publish/copy.md");
  return { folder: dir, written, kept, checks };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), force = args.includes("--force"), rest = args.filter((a) => a !== "--force");
  if (rest.length !== 1 || rest[0]?.startsWith("-")) { console.error("usage: prepare.mjs <video folder> [--force]"); process.exit(2); }
  try {
    const { folder, written, kept, checks } = prepare(resolve(/** @type {string} */ (rest[0])), { force });
    console.log(`video folder: ${folder}`);
    console.log(`written: ${written.join(", ")}`);
    if (kept.length) console.log(`kept (already there; --force rewrites): ${kept.join(", ")}`);
    for (const [name, p] of Object.entries(checks.platforms)) console.log(`${name}: ${p.ok ? "ready" : p.problems.join("; ")}`);
  } catch (e) { console.error(e instanceof Error ? e.message : e); process.exit(1); }
}
