#!/usr/bin/env node
// @ts-check
// The press kit for one finished OnCue video: the public face of the video, built only from files that exist.
//
//   node presskit.mjs build <video folder> [--video-url <url>]
//   node presskit.mjs covers <video folder>
//
// build reads story.md (title, logline, social post, series), press-kit.md (Synopsis and an optional
// How it was made, written by the skill), the covers in cover/, the current render's stills in build/stills/
// (named from build/timeline.json), OnAir's approved blog draft in publish/blog.md,
// music.json's credit line and the published links in publish/log.json. It writes
//   build/press-kit/index.html   the page, with its pictures beside it, from the shared OnCue page template
//   build/press-kit.zip          covers, stills, synopsis.txt, social-post.txt, credits.txt and press-kit.md
// and prints {page, zip, included, missing} as JSON. It never reads NOTES.md, critique.md, decisions.md or
// review notes, and drops any line holding an open "[YOUR FACT]", so nothing internal reaches the kit.
//
// covers prints the cover formats the video must have (16:9 always, 9:16 too for a Short) and which are missing.
//
// Exit: 0 built (or no cover missing), 1 a required file is missing or malformed, 2 usage, 3 covers missing.
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { esc, inline, md, pageHeader, pageSection, parseMarkdown, readText, templatePage } from "../../story/scripts/page.mjs";

/** @param {string} file @returns {any} */
function readJson(file) {
  if (!existsSync(file)) return undefined;
  try { return JSON.parse(readFileSync(file, "utf8")); } catch (e) { throw new Error(`${file}: ${e instanceof Error ? e.message : e}`); }
}

/** Text with every line that holds an open fact, and every HTML comment, removed. Comments are stripped until
 * none is left (a nested "<!<!-- -->--" leaves another behind), then any stray marker. The page escapes all text anyway.
 * @param {string} text */
export function scrub(text) {
  let out = text, prev;
  do { prev = out; out = out.replace(/<!--[\s\S]*?-->/g, ""); } while (out !== prev);
  out = out.replace(/<!--|-->/g, "");
  return out.split("\n").filter((l) => !/\[YOUR FACT\]/i.test(l)).join("\n").trim();
}

/** The cover formats a video must have: 16:9 always, and 9:16 for a vertical video. @param {string} dir */
export function requiredCovers(dir) {
  const f = readJson(join(dir, "short.json"))?.format;
  return f && typeof f.width === "number" && typeof f.height === "number" && f.height > f.width ? ["9:16", "16:9"] : ["16:9"];
}

/** Cover PNGs present in cover/, by format, in the usual order. @param {string} dir */
export function coverFiles(dir) {
  return ["9:16", "4:5", "1:1", "16:9"].map((format) => ({ format, file: join(dir, "cover", `cover-${format.replace(":", "x")}.png`) })).filter((c) => existsSync(c.file));
}

const require = createRequire(import.meta.url);

/** The current render's still names, from build/timeline.json as the review page lists them; older frames left
 * in build/stills/ by an earlier render are never picked. None without a timeline. @param {string} dir */
export function currentStills(dir) {
  const tl = readJson(join(dir, "build", "timeline.json"));
  if (!tl) return [];
  const { stillTimes } = require("../../../engine/dist/timeline.js");
  return /** @type {number[]} */ (stillTimes(tl)).map((t) => `frame-${t.toFixed(2)}s.png`);
}

/** Up to n review stills of the current render, spread across the video. @param {string} dir @param {number} [n] */
export function pickStills(dir, n = 6) {
  const stills = join(dir, "build", "stills");
  const all = currentStills(dir).filter((f) => existsSync(join(stills, f)));
  if (all.length <= n) return all.map((f) => join(stills, f));
  return Array.from({ length: n }, (_, i) => join(stills, /** @type {string} */ (all[Math.round((i * (all.length - 1)) / (n - 1))])));
}

/** OnAir's blog draft (publish/blog.md) when the post kit is approved and the draft has no write markers left.
 * @param {string} dir @returns {{ state: "ready", text: string, title: string } | { state: "unapproved" | "none" }} */
export function blogDraft(dir) {
  const blog = readText(join(dir, "publish", "blog.md"));
  if (!blog) return { state: "none" };
  const copy = readText(join(dir, "publish", "copy.md")) ?? "";
  if (!/^Approved: \d{4}-\d{2}-\d{2}$/m.test(copy) || blog.includes("<!-- write:")) return { state: "unapproved" };
  return { state: "ready", text: blog, title: blog.match(/^# (.+)$/m)?.[1]?.trim() ?? "Blog post" };
}

/** The kit's content, gathered from the folder. @param {string} dir @param {{ videoUrl?: string }} [opt] */
export function loadKit(dir, opt = {}) {
  const storyText = readText(join(dir, "story.md"));
  if (!storyText) throw new Error(`${join(dir, "story.md")}: not found; a press kit is built from the story`);
  const kitText = readText(join(dir, "press-kit.md"));
  if (!kitText) throw new Error(`${join(dir, "press-kit.md")}: not found; write its Synopsis first (press-kit skill, step 2)`);
  const story = parseMarkdown(storyText), kit = parseMarkdown(kitText);
  const synopsis = scrub(kit.section("Synopsis"));
  if (!synopsis) throw new Error(`${join(dir, "press-kit.md")}: its Synopsis section is empty`);
  const log = readJson(join(dir, "publish", "log.json"));
  /** @type {{ platform: string, url: string }[]} */
  const links = Array.isArray(log?.posts) ? log.posts.filter((/** @type {any} */ p) => p?.visibility === "public" && typeof p.url === "string").map((/** @type {any} */ p) => ({ platform: String(p.platform), url: String(p.url) })) : [];
  if (opt.videoUrl) links.unshift({ platform: "video", url: opt.videoUrl });
  const music = readJson(join(dir, "music.json"));
  const required = requiredCovers(dir), covers = coverFiles(dir), blog = blogDraft(dir);
  const missing = [
    ...required.filter((f) => !covers.some((c) => c.format === f)).map((f) => `cover ${f}`),
    ...(pickStills(dir).length ? [] : ["stills (build/stills)"]),
    ...(links.length ? [] : ["a public video link (publish/log.json or --video-url)"]),
    ...(scrub(story.section("Social post")) ? [] : ["social post (story.md)"]),
    ...(blog.state === "ready" ? [] : [blog.state === "none" ? "blog post (draft it with OnAir's prepare skill)" : "blog post (approve OnAir's post kit and finish publish/blog.md)"]),
  ];
  return {
    title: story.front.title || story.heading || basename(resolve(dir)),
    logline: scrub(story.section("Logline")),
    synopsis,
    made: scrub(kit.section("How it was made")),
    social: scrub(story.section("Social post")),
    series: story.front.series || "",
    covers, stills: pickStills(dir), links,
    credits: [music?.credit, "Made with OnCue"].filter((c) => typeof c === "string" && c.trim()).map(String),
    kitText: scrub(kitText),
    blog,
    missing,
  };
}

/** The page's HTML, with pictures referenced by file name beside it. @param {ReturnType<typeof loadKit>} k */
export function renderKit(k) {
  const img = (/** @type {string} */ f, /** @type {string} */ alt) => `<figure><img src="${esc(basename(f))}" alt="${esc(alt)}" loading="lazy"><figcaption>${esc(basename(f))}</figcaption></figure>`;
  const body = [
    pageHeader({ kicker: [k.series].filter(Boolean).map(esc).join(""), title: k.title, lede: inline(k.logline) || "", meta: [] }),
    pageSection("synopsis", "Synopsis", md(k.synopsis)),
    k.links.length ? pageSection("watch", "Watch", `<ul>${k.links.map((l) => `<li>${esc(l.platform)}: ${inline(l.url)}</li>`).join("")}</ul>`) : "",
    k.covers.length ? pageSection("covers", "Covers", k.covers.map((c) => img(c.file, `Cover, ${c.format}`)).join("\n")) : "",
    k.stills.length ? pageSection("stills", "Stills", k.stills.map((s, i) => img(s, `Still ${i + 1}`)).join("\n")) : "",
    k.social ? pageSection("social", "Social post", `<div class="pw"><div class="ph"><p>Ready to post.</p><button id="cp" type="button">Copy prompt</button></div>\n<pre id="pr">${esc(k.social)}</pre>\n</div>\n<p id="msg" role="status"></p>`) : "",
    k.blog.state === "ready" ? pageSection("blog", "Blog post", `<p>${esc(k.blog.title)}: the approved draft is in the download as <code>blog.md</code>. OnAir's prepare skill can drop it into your site as an unpublished post.</p>`) : "",
    k.made ? pageSection("made", "How it was made", md(k.made), "notes") : "",
    pageSection("credits", "Credits", `<ul>${k.credits.map((c) => `<li>${inline(c)}</li>`).join("")}</ul>`, "notes"),
  ].filter(Boolean).join("\n");
  // The template's copy button is labelled for prompts; here it copies the social post.
  return templatePage({ label: "OnCue press kit", title: k.title, body: body.replace(">Copy prompt<", ">Copy post<"), search: `The press kit for ${k.title}: synopsis, covers, stills, a ready social post and credits.` });
}

// ---- A minimal zip writer (stored, no compression): PNGs are already compressed. ----
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
/** @param {Buffer} buf */
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = (/** @type {number} */ (CRC[(c ^ b) & 0xff])) ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** A zip archive of the given entries. @param {{ name: string, data: Buffer }[]} entries */
export function zip(entries) {
  /** @type {Buffer[]} */
  const parts = [], central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const n = Buffer.from(name, "utf8"), crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0, 8);
    local.writeUInt32LE(0, 10); local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(n.length, 26); local.writeUInt16LE(0, 28);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(0, 10);
    cen.writeUInt32LE(0, 12); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(data.length, 20); cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(n.length, 28); cen.writeUInt32LE(offset, 42);
    parts.push(local, n, data); central.push(cen, n);
    offset += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}

/** Write the page, its pictures and the zip. @param {string} dir @param {{ videoUrl?: string }} [opt] */
export function buildKit(dir, opt = {}) {
  const k = loadKit(dir, opt);
  const out = join(dir, "build", "press-kit");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of [...k.covers.map((c) => c.file), ...k.stills]) copyFileSync(f, join(out, basename(f)));
  writeFileSync(join(out, "index.html"), renderKit(k));
  const text = (/** @type {string} */ s) => Buffer.from(`${s.trim()}\n`, "utf8");
  const entries = [
    ...k.covers.map((c) => ({ name: `covers/${basename(c.file)}`, data: readFileSync(c.file) })),
    ...k.stills.map((s) => ({ name: `stills/${basename(s)}`, data: readFileSync(s) })),
    { name: "synopsis.txt", data: text(`${k.title}\n\n${k.logline}\n\n${k.synopsis}`) },
    ...(k.social ? [{ name: "social-post.txt", data: text(k.social) }] : []),
    { name: "credits.txt", data: text(k.credits.join("\n")) },
    { name: "press-kit.md", data: text(k.kitText) },
    ...(k.blog.state === "ready" ? [{ name: "blog.md", data: text(scrub(k.blog.text)) }] : []),
  ];
  const zipFile = join(dir, "build", "press-kit.zip");
  writeFileSync(zipFile, zip(entries));
  return { page: join(out, "index.html"), zip: zipFile, included: entries.map((e) => e.name), missing: k.missing };
}

/** @param {string[]} argv */
function main(argv) {
  const [cmd, dir, ...rest] = argv;
  if (!dir || (cmd !== "build" && cmd !== "covers")) return usage();
  try {
    if (!existsSync(join(resolve(dir), "short.json"))) throw new Error(`${resolve(dir)}: no short.json; give the video's folder`);
    if (cmd === "covers") {
      if (rest.length) return usage();
      const need = requiredCovers(dir), have = coverFiles(dir).map((c) => c.format);
      const missing = need.filter((f) => !have.includes(f));
      console.log(JSON.stringify({ required: need, present: have, missing, art: existsSync(join(dir, "cover.json")) }));
      return missing.length ? 3 : 0;
    }
    /** @type {{ videoUrl?: string }} */
    const opt = {};
    for (let i = 0; i < rest.length; i += 2) {
      if (rest[i] !== "--video-url" || !/^https?:\/\//.test(rest[i + 1] ?? "")) return usage();
      opt.videoUrl = rest[i + 1];
    }
    console.log(JSON.stringify(buildKit(dir, opt)));
    return 0;
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    return 1;
  }
}

function usage() {
  console.error("usage: node presskit.mjs build <video folder> [--video-url <url>]\n       node presskit.mjs covers <video folder>");
  return 2;
}

// realpath: Node resolves import.meta.url through symlinks, argv[1] keeps the path as launched.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
