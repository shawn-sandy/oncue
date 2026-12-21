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
// music.json's credit line, the public posts in publish/log.json and the channel addresses in the project's
// onair.json (the folder above videos/). It replaces media-kit/ beside short.json, a folder meant to be committed:
//   index.html (the page, from the shared OnCue page template), covers/, stills/, synopsis.txt, social-post.txt,
//   credits.txt, press-kit.md (with "Where to watch and follow") and blog.md when OnAir's draft is approved
// and prints {folder, included, missing} as JSON. It never reads NOTES.md, critique.md, decisions.md or
// review notes, and drops any line holding an open "[YOUR FACT]", so nothing internal reaches the kit.
//
// covers prints the cover formats the video must have (16:9 always, 9:16 too for a Short) and which are missing.
//
// Exit: 0 built (or no cover missing), 1 a required file is missing or malformed, 2 usage, 3 covers missing.
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { esc, inline, md, pageHeader, pageSection, parseMarkdown, readText, templatePage } from "../../story/scripts/page.mjs";

/** @param {string} file @returns {any} */
function readJson(file) {
  if (!existsSync(file)) return undefined;
  try { return JSON.parse(readFileSync(file, "utf8")); } catch (e) { throw new Error(`${file}: ${e instanceof Error ? e.message : e}`); }
}

/** Text without the lines an author left for the kit's builder: any line holding an open "[YOUR FACT]" or an
 * HTML comment marker (the skill's own notes). Whole lines are dropped, nothing is parsed; the page escapes all text.
 * @param {string} text */
export function scrub(text) {
  return text.split("\n").filter((l) => !l.toUpperCase().includes("[YOUR FACT]") && !l.includes("<!--") && !l.includes("-->") && !l.includes("--!>")).join("\n").trim();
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

const LABELS = /** @type {Record<string, string>} */ ({ youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok", linkedin: "LinkedIn", facebook: "Facebook", x: "X", video: "Video" });
/** @param {string} p */
const label = (p) => LABELS[p] ?? p.charAt(0).toUpperCase() + p.slice(1);

/** The channel or profile of each platform that has a public post, from the project's onair.json (the folder
 * holding videos/ or scripts/): YouTube's from its handle, any platform's from a recorded `url`. Never guessed:
 * a platform with a public post and no recorded address is returned in unknown.
 * @param {string} dir @param {{ platform: string }[]} links */
export function channelLinks(dir, links) {
  const cfg = readJson(join(resolve(dir), "..", "..", "onair.json")) ?? {};
  /** @type {{ platform: string, url: string }[]} */
  const channels = [];
  /** @type {string[]} */
  const unknown = [];
  for (const p of new Set(links.map((l) => l.platform).filter((p) => p !== "video"))) {
    const c = cfg[p], handle = typeof c?.handle === "string" ? c.handle.trim().replace(/^@/, "") : "";
    const url = typeof c?.url === "string" && /^https?:\/\//.test(c.url) ? c.url : p === "youtube" && /^[\p{L}\p{M}\p{N}_.·-]+$/u.test(handle) ? `https://youtube.com/@${encodeURIComponent(handle)}` : "";
    if (url) channels.push({ platform: p, url }); else unknown.push(p);
  }
  return { channels, unknown };
}

/** The "Where to watch and follow" section as Markdown, or "" with nothing to show.
 * @param {{ links: { platform: string, url: string }[], channels: { platform: string, url: string }[] }} k */
export function watchSection(k) {
  if (!k.links.length && !k.channels.length) return "";
  // Parentheses would end the Markdown link early; their percent-encoded form is the same address.
  const u = (/** @type {string} */ url) => url.replace(/\(/g, "%28").replace(/\)/g, "%29");
  return ["## Where to watch and follow", "", ...k.links.map((l) => `- Watch on [${label(l.platform)}](${u(l.url)})`), ...k.channels.map((c) => `- Follow on [${label(c.platform)}](${u(c.url)})`)].join("\n");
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
  const { channels, unknown } = channelLinks(dir, links);
  const music = readJson(join(dir, "music.json"));
  const required = requiredCovers(dir), covers = coverFiles(dir), blog = blogDraft(dir);
  const missing = [
    ...required.filter((f) => !covers.some((c) => c.format === f)).map((f) => `cover ${f}`),
    ...(pickStills(dir).length ? [] : ["stills (build/stills)"]),
    ...(links.length ? [] : ["a public video link (publish/log.json or --video-url)"]),
    ...unknown.map((p) => `channel link for ${label(p)}`),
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
    covers, stills: pickStills(dir), links, channels,
    credits: [music?.credit, "Made with OnCue"].filter((c) => typeof c === "string" && c.trim()).map(String),
    kitText: scrub(kitText),
    blog,
    missing,
  };
}

/** The page's HTML, with pictures referenced by file name beside it. @param {ReturnType<typeof loadKit>} k */
export function renderKit(k) {
  const img = (/** @type {string} */ f, /** @type {string} */ sub, /** @type {string} */ alt) => `<figure><img src="${esc(`${sub}/${basename(f)}`)}" alt="${esc(alt)}" loading="lazy"><figcaption>${esc(basename(f))}</figcaption></figure>`;
  const body = [
    pageHeader({ kicker: [k.series].filter(Boolean).map(esc).join(""), title: k.title, lede: inline(k.logline) || "", meta: [] }),
    pageSection("synopsis", "Synopsis", md(k.synopsis)),
    watchSection(k) ? pageSection("watch", "Where to watch and follow", md(watchSection(k).replace(/^## .*\n\n/, ""))) : "",
    k.covers.length ? pageSection("covers", "Covers", k.covers.map((c) => img(c.file, "covers", `Cover, ${c.format}`)).join("\n")) : "",
    k.stills.length ? pageSection("stills", "Stills", k.stills.map((s, i) => img(s, "stills", `Still ${i + 1}`)).join("\n")) : "",
    k.social ? pageSection("social", "Social post", `<div class="pw"><div class="ph"><p>Ready to post.</p><button id="cp" type="button">Copy prompt</button></div>\n<pre id="pr">${esc(k.social)}</pre>\n</div>\n<p id="msg" role="status"></p>`) : "",
    k.blog.state === "ready" ? pageSection("blog", "Blog post", `<p>${esc(k.blog.title)}: the approved draft is in this folder as <code>blog.md</code>. OnAir's prepare skill can drop it into your site as an unpublished post.</p>`) : "",
    k.made ? pageSection("made", "How it was made", md(k.made), "notes") : "",
    pageSection("credits", "Credits", `<ul>${k.credits.map((c) => `<li>${inline(c)}</li>`).join("")}</ul>`, "notes"),
  ].filter(Boolean).join("\n");
  // The template's copy button is labelled for prompts; here it copies the social post.
  return templatePage({ label: "OnCue press kit", title: k.title, body: body.replace(">Copy prompt<", ">Copy post<"), search: `The press kit for ${k.title}: synopsis, covers, stills, a ready social post and credits.` });
}

/** Replace media-kit/ beside short.json with the page, its pictures and the text files. The page links the
 * pictures in covers/ and stills/, so nothing is copied twice. @param {string} dir @param {{ videoUrl?: string }} [opt] */
export function buildKit(dir, opt = {}) {
  const k = loadKit(dir, opt);
  const out = join(dir, "media-kit");
  rmSync(out, { recursive: true, force: true });
  const text = (/** @type {string} */ s) => `${s.trim()}\n`;
  const watch = watchSection(k);
  /** @type {[string, string | { from: string }][]} */
  const entries = [
    ["index.html", renderKit(k)],
    ...k.covers.map((c) => /** @type {[string, { from: string }]} */ ([`covers/${basename(c.file)}`, { from: c.file }])),
    ...k.stills.map((s) => /** @type {[string, { from: string }]} */ ([`stills/${basename(s)}`, { from: s }])),
    ["synopsis.txt", text(`${k.title}\n\n${k.logline}\n\n${k.synopsis}`)],
    ...(k.social ? [/** @type {[string, string]} */ (["social-post.txt", text(k.social)])] : []),
    ["credits.txt", text(k.credits.join("\n"))],
    ["press-kit.md", text(watch ? `${k.kitText}\n\n${watch}` : k.kitText)],
    ...(k.blog.state === "ready" ? [/** @type {[string, string]} */ (["blog.md", text(scrub(k.blog.text))])] : []),
  ];
  for (const [name, body] of entries) {
    mkdirSync(dirname(join(out, name)), { recursive: true });
    if (typeof body === "string") writeFileSync(join(out, name), body); else copyFileSync(body.from, join(out, name));
  }
  return { folder: out, included: entries.map(([name]) => name), missing: k.missing };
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
