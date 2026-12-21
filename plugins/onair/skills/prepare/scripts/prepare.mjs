// @ts-check
// Build the post kit for one finished video: captions, platform copy to fill in, and pre-flight checks.
//
//   node prepare.mjs <video folder> [--force]
//   node prepare.mjs <video folder> --check-copy
//
// The video folder may also be a library folder saved by oncue's save-videos, or its video.md: see videoFolder().
// The first line printed names the folder the kit was built in.
//
// Reads only the files beside the video's short.json (words.json, music.json, research.md, short.mp4,
// build/timeline.json, story.md) and writes <video folder>/publish/captions.srt, copy.md, blog.md and checks.json.
// copy.md and blog.md are kept when they already exist, so reviewed copy survives a second run; --force rewrites them.
// --check-copy measures the written copy against each platform's limits (LIMITS) and lists any marker left.
// Exit 0 written or within limits, 1 no short.json, malformed JSON or copy over a limit, 2 wrong arguments.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, readSync, closeSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_CHARS = 42, MAX_SECONDS = 3;

/**
 * Each platform's limits, checked 2026-12-17. A group shares one draft in copy.md: the section named here.
 * Every limit is a character count except `tags`, a hashtag count. `with` names a field the connector pastes after
 * this one (a blank line between), so the limit applies to both together. `count: "x"` uses X's weighted count;
 * `count: "tags"` YouTube's tag count (tagsLength). `optional` fields may be missing: a kit approved before them.
 * @type {{ platform: string, section: string, field: string, limit: number, unit?: "tags", with?: string, count?: "x" | "tags", optional?: true }[]}
 */
export const LIMITS = [
  { platform: "YouTube", section: "YouTube", field: "Title", limit: 100 },
  { platform: "YouTube", section: "YouTube", field: "Description", limit: 5000, with: "Hashtags" },
  { platform: "YouTube", section: "YouTube", field: "Tags", limit: 500, count: "tags", optional: true },
  { platform: "Instagram", section: "Instagram", field: "Caption", limit: 2200, with: "Hashtags" },
  { platform: "Instagram", section: "Instagram", field: "Hashtags", limit: 30, unit: "tags" },
  { platform: "TikTok", section: "Instagram", field: "Caption", limit: 2200, with: "Hashtags" },
  { platform: "LinkedIn", section: "LinkedIn and Facebook", field: "Post", limit: 3000 },
  { platform: "Facebook", section: "LinkedIn and Facebook", field: "Post", limit: 3000 },
  { platform: "X", section: "X, Threads and Bluesky", field: "Post", limit: 280, count: "x" },
  { platform: "Bluesky", section: "X, Threads and Bluesky", field: "Post", limit: 300 },
  { platform: "Threads", section: "X, Threads and Bluesky", field: "Post", limit: 500 },
];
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
 * The fields of copy.md: each `## Section`, its `Title:` line and each `### Field` text, trimmed.
 * @param {string} md @returns {Record<string, Record<string, string>>}
 */
export function copyFields(md) {
  /** @type {Record<string, Record<string, string>>} */
  const out = {};
  for (const block of md.split(/^## /m).slice(1)) {
    const [head = "", ...rest] = block.split("\n");
    const body = rest.join("\n"), fields = /** @type {Record<string, string>} */ ({});
    const title = body.match(/^Title: (.*)$/m)?.[1];
    if (title !== undefined) fields.Title = title.trim();
    for (const f of body.split(/^### /m).slice(1)) {
      const [name = "", ...text] = f.split("\n");
      fields[name.trim()] = text.join("\n").trim();
    }
    out[head.trim()] = fields;
  }
  return out;
}

/**
 * X's weighted length: every link counts 23, and a character outside the Latin and general punctuation ranges
 * counts 2 (https://docs.x.com/fundamentals/counting-characters). @param {string} text
 */
export function xLength(text) {
  const links = text.match(/https?:\/\/\S+/g) ?? [];
  let n = links.length * 23;
  for (const ch of text.replace(/https?:\/\/\S+/g, "")) {
    const c = /** @type {number} */ (ch.codePointAt(0));
    n += c <= 0x10ff || (c >= 0x2000 && c <= 0x200d) || (c >= 0x2010 && c <= 0x201f) || (c >= 0x2032 && c <= 0x2037) ? 1 : 2;
  }
  return n;
}

/**
 * The length YouTube counts for a comma-separated Tags line: each tag, the commas between them, and two quote marks
 * around a tag with a space in it, which Studio adds. @param {string} text
 */
export function tagsLength(text) {
  const tags = text.split(",").map((t) => t.trim()).filter(Boolean);
  // ponytail: counts the quotes Studio adds to a multi-word tag, so a line that passes here never overflows the box.
  return tags.reduce((n, t) => n + [...t].length + (/\s/.test(t) ? 2 : 0), 0) + Math.max(0, tags.length - 1);
}

/** Whether a file starts as a PNG or a JPEG does. A folder or an unreadable file is neither. @param {string} p */
const isImage = (p) => {
  const b = Buffer.alloc(8);
  try { const fd = openSync(p, "r"); try { readSync(fd, b, 0, 8, 0); } finally { closeSync(fd); } } catch { return false; }
  return b.toString("hex") === "89504e470d0a1a0a" || b.toString("hex", 0, 3) === "ffd8ff";
};
// YouTube's thumbnail limit, checked 2026-12-21 (support.google.com/youtube/answer/72431).
const THUMB_BYTES = 2 * 1024 * 1024;

/**
 * The size of one LIMITS entry in a section's fields, measured on the text the connector pastes.
 * @param {typeof LIMITS[number]} l @param {Record<string, string>} f @returns {number | null} null when the field is missing
 */
export function measure(l, f) {
  const text = f[l.field];
  if (text === undefined) return null;
  if (l.unit === "tags") return (text.match(/#[\p{L}\p{N}_]+/gu) ?? []).length;
  const extra = l.with && f[l.with] ? `\n\n${f[l.with]}` : "";
  if (l.count === "tags") return tagsLength(text);
  return l.count === "x" ? xLength(text + extra) : [...(text + extra)].length;
}

/**
 * Measure copy.md against LIMITS. A section deleted on purpose (a platform the video is not ready for) is skipped;
 * a field missing from a section that is there is a problem.
 * @param {string} md @returns {{ problems: string[], markers: number }}
 */
export function checkCopy(md) {
  const fields = copyFields(md), problems = [];
  for (const l of LIMITS) {
    const f = fields[l.section];
    if (!f) continue;
    const size = measure(l, f);
    if (size === null) { if (!l.optional) problems.push(`${l.platform}: no ${l.field} in the "${l.section}" section`); continue; }
    if (size > l.limit) problems.push(`${l.platform}: ${l.field}${l.with && f[l.with] ? ` with ${l.with.toLowerCase()}` : ""} is ${size} ${l.unit === "tags" ? "hashtags" : "characters"}; the limit is ${l.limit}`);
  }
  return { problems: [...new Set(problems)], markers: (md.match(/<!-- write:/g) ?? []).length };
}

/** The bullets under "## Facts used" in story.md, for the blog draft. @param {string | null} story */
const storyFacts = (story) => (story?.split(/^## Facts used\s*$/m)[1]?.split(/^## /m)[0] ?? "").split("\n").filter((l) => l.startsWith("- ")).join("\n");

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
  // A credit saved with its own "Music:" label (as the music skill writes it) would print the label twice.
  const credit = String(json(join(dir, "music.json"))?.credit ?? "").trim().replace(/^Music:\s*/i, "");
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
  // Instagram takes Reels up to 20 minutes but recommends none over 3 to new audiences (help.instagram.com/2720958398006062, checked 2026-12-17).
  if (length !== null && (length < 3 || length > 180)) instagram.push(`a Reel runs 3 s to 3 minutes; this video is ${length.toFixed(1)} s`);
  // In a video folder the covers are in cover/; in a library folder they sit beside short.mp4.
  const covers = Object.fromEntries(["16x9", "9x16"].map((f) => [f, [`cover/cover-${f}.png`, `cover-${f}.png`].find((p) => existsSync(join(dir, p))) ?? null]));
  // The thumbnail is always the cover in the video's own shape, used as it is: none means no upload.
  const shape = portrait ? "9x16" : "16x9", cover = covers[shape];
  if (!cover) youtube.push(`no ${shape} cover (cover/cover-${shape}.png) for the thumbnail: render it with oncue's cover skill`);
  else if (!isImage(join(dir, cover))) youtube.push(`${cover} is not a PNG or JPEG, so YouTube will not take it as the thumbnail`);
  else if (statSync(join(dir, cover)).size >= THUMB_BYTES) youtube.push(`${cover} is ${(statSync(join(dir, cover)).size / 1048576).toFixed(1)} MB; a YouTube thumbnail must be under 2 MB`);
  const checks = {
    video: { file: "short.mp4", exists, seconds: length, width, height, aspect: portrait ? "portrait" : "landscape" },
    captions: { file: "captions.srt", cues: list.length, lead },
    covers,
    platforms: {
      youtube: { ok: youtube.length === 0, kind: portrait ? "short" : "video", thumbnail: cover, problems: youtube, warnings: /** @type {string[]} */ ([]) },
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

### Tags

<!-- write: four or five tags, comma-separated, specific first: the product, the feature or command shown, the topic -->

## Instagram

The caption and hashtags are also the TikTok caption.

### Caption

<!-- write: the caption, one short paragraph -->
${credit ? `\nMusic: ${credit}\n` : ""}
### Hashtags

<!-- write: five to ten hashtags -->

## LinkedIn and Facebook

### Post

<!-- write: who this helps and the one thing to take away, in two or three short paragraphs; the link goes last -->

## X, Threads and Bluesky

### Post

<!-- write: one or two lines and the link, at most 280 characters so it fits X, Threads and Bluesky -->
`;

  const storyList = storyFacts(read(join(dir, "story.md")));
  const blog = `# <!-- write: the post's title -->

Approved with copy.md: one approval covers the post kit and this draft.
Write it only from story.md, the vo lines of short.json and research.md. Keep every fact in the list at the foot, and add none.

## Summary

<!-- write: one sentence on what the reader learns -->

## Post

<!-- write: 300 to 600 words in two to four sections, each with its own "### " heading -->

## Video

<!-- write: the video's link, once it is posted -->
${storyList ? `\n## Facts used\n\n${storyList}\n` : ""}`;

  const out = join(dir, "publish"), written = [], kept = [];
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "captions.srt"), srt(list));
  written.push("publish/captions.srt");
  for (const [name, text] of /** @type {const} */ ([["copy.md", copy], ["blog.md", blog]])) {
    if (force || !existsSync(join(out, name))) { writeFileSync(join(out, name), text); written.push(`publish/${name}`); }
    else kept.push(`publish/${name}`);
  }
  // Warnings, not problems: a kit approved before tags existed must still upload.
  const tags = copyFields(read(join(out, "copy.md")) ?? "").YouTube?.Tags;
  if (!tags) checks.platforms.youtube.warnings.push("copy.md has no Tags line in the YouTube block, or it is empty: the video uploads without tags");
  else if (tagsLength(tags) > 500) checks.platforms.youtube.warnings.push(`the YouTube tags are ${tagsLength(tags)} characters; YouTube allows 500`);
  writeFileSync(join(out, "checks.json"), JSON.stringify(checks, null, 2) + "\n");
  written.push("publish/checks.json");
  return { folder: dir, written, kept, checks };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), force = args.includes("--force"), check = args.includes("--check-copy");
  const rest = args.filter((a) => a !== "--force" && a !== "--check-copy");
  if (rest.length !== 1 || rest[0]?.startsWith("-") || (force && check)) { console.error("usage: prepare.mjs <video folder> [--force | --check-copy]"); process.exit(2); }
  if (check) {
    const md = read(join(videoFolder(resolve(/** @type {string} */ (rest[0]))), "publish", "copy.md"));
    if (md === null) { console.error("No publish/copy.md: run prepare.mjs first"); process.exit(1); }
    const { problems, markers } = checkCopy(md);
    for (const p of problems) console.log(p);
    if (markers) console.log(`${markers} write marker(s) left in copy.md`);
    if (!problems.length && !markers) console.log("copy.md fits every platform's limits");
    process.exit(problems.length ? 1 : 0);
  }
  try {
    const { folder, written, kept, checks } = prepare(resolve(/** @type {string} */ (rest[0])), { force });
    console.log(`video folder: ${folder}`);
    console.log(`written: ${written.join(", ")}`);
    if (kept.length) console.log(`kept (already there; --force rewrites): ${kept.join(", ")}`);
    for (const [name, p] of Object.entries(checks.platforms)) console.log(`${name}: ${p.ok ? "ready" : p.problems.join("; ")}${p.warnings?.length ? ` (warning: ${p.warnings.join("; ")})` : ""}`);
  } catch (e) { console.error(e instanceof Error ? e.message : e); process.exit(1); }
}
