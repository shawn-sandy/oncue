// @ts-check
// Build a production record page for one video: what was asked, the story, every beat with its time,
// the voice, the sound effects, the music and its credit, and the notes.
//
//   node record.mjs <video folder> [--format html|md] [--out <file>]
//
// Reads only the files beside the video's short.json (prompt.md, story.md, NOTES.md, foley.json,
// music.json, words.json, voiceover.mp3, short.mp4 and build/); anything missing is shown as
// "Not recorded", never guessed. Writes <video folder>/build/production.html by default.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const NONE = '<p class="none">Not recorded</p>';

/** @param {string} p @returns {string | null} */
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : null);
/** @param {string} p @returns {any} */
const json = (p) => {
  const t = read(p);
  try { return t === null ? null : JSON.parse(t); } catch (e) { throw new Error(`${p}: ${e instanceof Error ? e.message : e}`); }
};
/** @param {string} p @returns {number | null} */
const seconds = (p) => {
  if (!existsSync(p)) return null;
  try { return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]).toString().trim()) || null; }
  catch { return null; } // ponytail: no ffprobe means no length, shown as "Not recorded"
};

/** Everything the record shows, read from one video folder. Only short.json is required.
 * @param {string} dir @param {string} [video] @returns {any} */
export function loadRecord(dir, video = basename(resolve(dir))) {
  const short = json(join(dir, "short.json"));
  if (!short) throw new Error(`No short.json in ${dir}`);
  const up = resolve(dir, ".."), project = basename(up) === "videos" ? basename(resolve(up, "..")) : basename(up);
  return {
    project, video, short,
    story: read(join(dir, "story.md")), prompt: read(join(dir, "prompt.md")), notes: read(join(dir, "NOTES.md")),
    decisions: read(join(dir, "decisions.md")),
    foley: json(join(dir, "foley.json")), takes: json(join(dir, "build", "foley-takes.json")),
    timeline: json(join(dir, "build", "timeline.json")), music: json(join(dir, "music.json")),
    words: json(join(dir, "words.json")), voiceSeconds: seconds(join(dir, "voiceover.mp3")),
    renderSeconds: seconds(join(dir, "short.mp4")),
  };
}

/** @param {unknown} v @returns {string} */
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => /** @type {Record<string, string>} */ ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
/** @param {number} t @returns {string} */
const clock = (t) => { const r = Math.round(t * 10) / 10, m = Math.floor(r / 60); return `${m}:${(r - m * 60).toFixed(1).padStart(4, "0")}`; };
/** Header text colour that stays readable on the accent: black on a light one, white otherwise. */
/** @param {string} v */
const onAccent = (v) => {
  const h = v.slice(1), full = h.length <= 4 ? [...h.slice(0, 3)].map((x) => x + x).join("") : h.slice(0, 6);
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#000" : "#fff";
};
/** @param {any} v @param {string} fallback @returns {string} */
const hex = (v, fallback) => (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) ? v : fallback);
// One pass, so a link is never made inside code or inside another link.
/** @param {unknown} t @returns {string} */
const inline = (t) => esc(t).replace(/`([^`]+)`|\[([^\]]+)\]\((https?:[^)\s]+)\)|(https?:\/\/[^\s<]*[^\s<.,;:!?)])/g,
  (/** @type {string} */ _, /** @type {string} */ code, /** @type {string} */ label, /** @type {string} */ href, /** @type {string} */ url) => code ? `<code>${code}</code>` : label ? `<a href="${href}">${label}</a>` : `<a href="${url}">${url}</a>`);

/** The narrator, from the "Voice and model:" note new-project's NOTES.md has; empty means not recorded. */
/** Spoken words in a transcript: a bare array or { words }, spacing entries skipped, as the engine's readWords does.
 * @param {any} transcript @returns {number} */
const wordCount = (transcript) => {
  const list = Array.isArray(transcript) ? transcript : transcript?.words ?? [];
  return list.filter((/** @type {any} */ w) => (w?.type ?? "word") === "word" && Number.isFinite(w?.start)).length;
};

/** @param {string | null | undefined} notes @returns {string | undefined} */
const voiceOf = (notes) => notes?.match(/^\s*(?:- )?Voice and model:[ \t]*(\S.*?)\s*$/m)?.[1];

/** Just enough Markdown for checklists and notes: headings, list items with checkboxes, paragraphs. */
/** @param {string} text @returns {string} */
function md(text) {
  const out = [];
  let list = false;
  for (const line of text.split("\n")) {
    const item = line.match(/^\s*- (\[[ xX]\] )?(.*)$/);
    if (item && !list) { out.push("<ul>"); list = true; }
    if (!item && list) { out.push("</ul>"); list = false; }
    if (item) out.push(`<li>${item[1] ? (/x/i.test(item[1]) ? "&#9745; " : "&#9744; ") : ""}${inline(item[2])}</li>`);
    else if (/^#+ /.test(line)) out.push(`<h3>${inline(line.replace(/^#+ /, ""))}</h3>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push("</ul>");
  return out.join("\n");
}

/** @param {string | null | undefined} text */
function storyParts(text) {
  if (!text) return null;
  const front = Object.fromEntries([...(text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "").matchAll(/^(\w+):[ \t]*(.*)$/gm)].map((m) => [m[1], m[2]]));
  /** @param {string} name */
  const section = (name) => text.match(new RegExp(`^## ${name}\\n+([\\s\\S]*?)(?=\\n## |(?![\\s\\S]))`, "m"))?.[1].trim() ?? "";
  return { front, logline: section("Logline"), ask: section("The ask"), facts: section("Facts used") };
}

/** @param {any} [sc] @returns {string} */
const onScreen = (sc = {}) => (sc.headline ?? sc.title ?? sc.card?.title ?? "").replace(/[{}`]/g, ""); // drop short.json accent and mono marks
/** @param {string} k @param {string | number} v */
const row = (k, v) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`;

/** @param {any} d what loadRecord returns @returns {string} the page */
export function renderRecord(d) {
  const { short } = d, c = short.brand?.colors ?? {}, lines = short.lines ?? [];
  const size = short.format ? `${esc(short.format.width)}&times;${esc(short.format.height)}` : "";
  const story = storyParts(d.story), f = story?.front ?? {};
  const voiceLine = voiceOf(d.notes);
  const scenes = d.timeline?.scenes ?? [];
  /** @type {Record<string, number>} */
  const count = {};
  for (const t of d.takes ?? []) count[t.role] = (count[t.role] ?? 0) + 1;

  const beats = lines.map((/** @type {any} */ l, /** @type {number} */ i) => {
    const s = scenes[i], timed = Number.isFinite(s?.start) && Number.isFinite(s?.end);
    return `<tr><td>${i + 1}</td><td>${timed ? `${clock(s.start)}&ndash;${clock(s.end)}` : "&mdash;"}</td><td>${esc(l.scene?.kind ?? "")}</td><td>${esc(l.vo ?? "")}</td><td>${esc(onScreen(l.scene))}</td></tr>`;
  }).join("");

  const kit = d.foley?.kit ? Object.entries(d.foley.kit).map(([role, k]) =>
    `<tr><td>${esc(role)}</td><td>${esc(k?.sound ?? k?.file ?? "")}</td><td>${k?.gain != null ? `${esc(k.gain)} dB` : ""}</td><td>${d.takes ? count[role] ?? 0 : "&mdash;"}</td></tr>`).join("") : "";

  const credits = [
    voiceLine && `Narration: ${voiceLine}`,
    d.music?.credit,
    d.foley && "Sound effects: rendered in code with earshot, no credit required",
    short.brand?.name && `Design: ${short.brand.name} design system`,
    "Made with OnCue",
  ].filter(Boolean);

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Production record: ${esc(d.video)}</title>
<meta name="claude:search" content="A production record for one short video: the original request, the story, every beat with its timing, the voiceover, the sound effects, the background music and its credit line, and the notes. Also called a production log, credits sheet or video spec sheet.">
<style>
:root{color-scheme:light dark;--bg:light-dark(${hex(c.ground, "#fff")},#111);--ink:light-dark(${hex(c.ink, "#000")},#f2f2f2);--muted:light-dark(${hex(c.muted, "#606060")},#a8a8a8);--card:light-dark(${hex(c.card, "#f0f0f0")},#1c1c1c);--rule:light-dark(${hex(c.rule, "#dedede")},#333);--accent:${hex(c.accent, "#c7342b")};--link:light-dark(${hex(c.accent, "#c7342b")},#ff8a80)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif;overflow-x:clip}
header{background:var(--accent);color:${onAccent(hex(c.accent, "#c7342b"))};padding:36px 20px}
.w{max-width:1000px;margin:0 auto}
h1{font-size:clamp(30px,5vw,44px);line-height:1.05;margin:0 0 8px}
header p{margin:0;opacity:.9}
nav{display:flex;flex-wrap:wrap;gap:6px 16px;padding:12px 20px;border-bottom:1px solid var(--rule);font-size:14px}
nav a,main a{color:var(--link)}
main{padding:8px 20px 56px}
h2{font-size:22px;margin:40px 0 12px;scroll-margin-top:16px}
h3{font-size:17px;margin:20px 0 6px}
table{width:100%;border-collapse:collapse;font-size:15px}
th,td{text-align:start;vertical-align:top;padding:8px 10px;border-bottom:1px solid var(--rule);overflow-wrap:anywhere}
thead th{font-size:13px;color:var(--muted);font-weight:600}
tbody th{width:12em;color:var(--muted);font-weight:600}
.scroll{overflow-x:auto}
.log{font-size:19px;font-weight:600;background:var(--card);padding:16px 18px;border-radius:12px}
pre{white-space:pre-wrap;background:var(--card);padding:16px;border-radius:12px;font:14px/1.55 ui-monospace,monospace}
code{overflow-wrap:anywhere;font-family:ui-monospace,monospace}
.none{color:var(--muted);font-style:italic}
.credits li{margin-bottom:6px}
</style></head><body>
<header><div class="w"><h1>${esc(short.title ?? d.video)}</h1><p>${esc(d.project)} &middot; ${esc(d.video)} &middot; ${size} &middot; production record</p></div></header>
<nav class="w"><a href="#record">Record</a><a href="#prompt">Prompt</a><a href="#story">Story</a><a href="#beats">Beats</a><a href="#voiceover">Voiceover</a><a href="#sfx">Sound effects</a><a href="#music">Music</a><a href="#decisions">Decisions</a><a href="#credits">Credits</a><a href="#notes">Notes</a></nav>
<main class="w">
<h2 id="record">Record</h2>
<div class="scroll"><table><tbody>
${row("Video", esc(d.video))}${row("Project", esc(d.project))}
${row("Format", size || "Not recorded")}
${row("Beats", lines.length)}
${row("Render length", d.renderSeconds ? `${d.renderSeconds.toFixed(1)} s` : "Not recorded")}
${row("Voiceover length", d.voiceSeconds ? `${d.voiceSeconds.toFixed(1)} s, ${wordCount(d.words)} words` : "Not recorded")}
${row("Story", story ? esc([f.shape, f.purpose, f.tone].filter(Boolean).join(", ")) : "Not recorded")}
${row("Story status", story ? esc(`${f.status ?? ""}${f.approved ? ` ${f.approved}` : ""}`) : "Not recorded")}
${row("Story page", f.story_url ? inline(f.story_url) : "Not recorded")}
</tbody></table></div>
<h2 id="prompt">Prompt</h2>
${d.prompt ? md(d.prompt.replace(/^# .*\n/, "")) : NONE}
<h2 id="story">Story</h2>
${story ? `${story.logline ? `<p class="log">${inline(story.logline)}</p>` : NONE}<h3>The ask</h3>${story.ask ? md(story.ask) : NONE}<h3>Facts used</h3>${story.facts ? md(story.facts) : NONE}` : NONE}
<h2 id="beats">Beats</h2>
<div class="scroll"><table><thead><tr><th>#</th><th>Time</th><th>Scene</th><th>Narration</th><th>On screen</th></tr></thead><tbody>${beats}</tbody></table></div>
${d.timeline ? "" : '<p class="none">Times not recorded: no build/timeline.json</p>'}
<h2 id="voiceover">Voiceover</h2>
${voiceLine || d.voiceSeconds ? `<p>${esc(voiceLine ?? "Voice not recorded")}${d.voiceSeconds ? ` &middot; ${d.voiceSeconds.toFixed(1)} s` : ""}</p>` : NONE}
<h2 id="sfx">Sound effects</h2>
${d.foley ? `<p>Preset: ${esc(d.foley.preset ?? "custom")}${d.takes ? ` &middot; ${d.takes.length} takes placed` : ""}</p><div class="scroll"><table><thead><tr><th>Role</th><th>Sound</th><th>Level</th><th>Takes</th></tr></thead><tbody>${kit}</tbody></table></div>` : NONE}
<h2 id="music">Music</h2>
${d.music ? `<div class="scroll"><table><tbody>${row("Track", esc(d.music.title ?? ""))}${row("Artist", esc(d.music.creator ?? ""))}${row("License", d.music.licenseUrl ? inline(d.music.licenseUrl) : esc(d.music.license ?? ""))}${row("Source", d.music.page ? inline(d.music.page) : "Not recorded")}${row("Credit line", esc(d.music.credit ?? ""))}</tbody></table></div>` : NONE}
<h2 id="decisions">Decisions</h2>
${d.decisions ? md(d.decisions.replace(/^# .*\n/, "")) : NONE}
<h2 id="credits">Credits</h2>
<ul class="credits">${credits.map((x) => `<li>${inline(x)}</li>`).join("")}</ul>
<h2 id="notes">Notes</h2>
${d.notes ? md(d.notes.replace(/^# .*\n/, "")) : NONE}
</main></body></html>
`;
}

/** The same record as plain Markdown, for a session with no way to publish a page. */
/** @param {any} d what loadRecord returns @returns {string} */
export function renderMarkdown(d) {
  const { short } = d, lines = short.lines ?? [], scenes = d.timeline?.scenes ?? [], NR = "Not recorded";
  /** @param {unknown} v */
  const cell = (v) => String(v ?? "").replace(/[\\|]/g, "\\$&").replace(/\s*\n\s*/g, " ");
  /** @param {string[]} head @param {unknown[][]} rows */
  const table = (head, rows) => `| ${head.join(" | ")} |\n| ${head.map(() => "---").join(" | ")} |\n${rows.map((r) => `| ${r.map(cell).join(" | ")} |`).join("\n")}`;
  const story = storyParts(d.story), f = story?.front ?? {};
  const voiceLine = voiceOf(d.notes);
  /** @type {Record<string, number>} */
  const count = {};
  for (const t of d.takes ?? []) count[t.role] = (count[t.role] ?? 0) + 1;
  /** @param {string} t */
  const strip = (t) => t.replace(/^# .*\n/, "").trim();
  /** @param {string} h @param {unknown} body */
  const sec = (h, body) => `## ${h}\n\n${body || NR}\n`;
  const beats = lines.map((/** @type {any} */ l, /** @type {number} */ i) => {
    const s = scenes[i], timed = Number.isFinite(s?.start) && Number.isFinite(s?.end);
    return [i + 1, timed ? `${clock(s.start)}\u2013${clock(s.end)}` : "\u2014", l.scene?.kind ?? "", l.vo ?? "", onScreen(l.scene)];
  });
  const kit = d.foley?.kit ? Object.entries(d.foley.kit).map(([role, k]) => [role, k?.sound ?? k?.file ?? "", k?.gain != null ? `${k.gain} dB` : "", d.takes ? count[role] ?? 0 : "\u2014"]) : [];
  const m = d.music;
  const credits = [voiceLine && `Narration: ${voiceLine}`, m?.credit, d.foley && "Sound effects: rendered in code with earshot, no credit required", short.brand?.name && `Design: ${short.brand.name} design system`, "Made with OnCue"].filter(Boolean);
  return `# Production record: ${short.title ?? d.video}

${[d.project, d.video, short.format && `${short.format.width}x${short.format.height}`].filter(Boolean).join(" \u00b7 ")}

${sec("Record", table(["Field", "Value"], [
    ["Beats", lines.length], ["Render length", d.renderSeconds ? `${d.renderSeconds.toFixed(1)} s` : NR],
    ["Voiceover length", d.voiceSeconds ? `${d.voiceSeconds.toFixed(1)} s, ${wordCount(d.words)} words` : NR],
    ["Story", story ? [f.shape, f.purpose, f.tone].filter(Boolean).join(", ") : NR], ["Story page", f.story_url ?? NR]]))}
${sec("Prompt", d.prompt && strip(d.prompt))}
${sec("Story", story && `${story.logline || NR}\n\n**The ask**\n\n${story.ask || NR}\n\n**Facts used**\n\n${story.facts || NR}`)}
${sec("Beats", beats.length && table(["#", "Time", "Scene", "Narration", "On screen"], beats))}
${sec("Voiceover", (voiceLine || d.voiceSeconds) && `${voiceLine ?? "Voice not recorded"}${d.voiceSeconds ? ` \u00b7 ${d.voiceSeconds.toFixed(1)} s` : ""}`)}
${sec("Sound effects", d.foley && `Preset: ${d.foley.preset ?? "custom"}${d.takes ? ` \u00b7 ${d.takes.length} takes placed` : ""}\n\n${kit.length ? table(["Role", "Sound", "Level", "Takes"], kit) : ""}`)}
${sec("Music", m && table(["Field", "Value"], [["Track", m.title], ["Artist", m.creator], ["License", m.licenseUrl ?? m.license], ["Source", m.page ?? NR], ["Credit line", m.credit]]))}
${sec("Decisions", d.decisions && strip(d.decisions))}
${sec("Credits", credits.map((x) => `- ${x}`).join("\n"))}
${sec("Notes", d.notes && strip(d.notes))}`;
}

// realpath: Node resolves import.meta.url through symlinks, argv[1] keeps the path as launched.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [folder, ...rest] = process.argv.slice(2);
  let out, format = "html";
  for (let i = 0; i < rest.length; i += 2) {
    if (rest[i] === "--out" && rest[i + 1]) out = rest[i + 1];
    else if (rest[i] === "--format" && ["html", "md"].includes(rest[i + 1])) format = rest[i + 1];
    else { out = null; break; }
  }
  if (!folder || out === null) {
    console.error("usage: node record.mjs <video folder> [--format html|md] [--out <file>]");
    process.exit(2);
  }
  try {
    const dir = resolve(folder), file = out ? resolve(out) : join(dir, "build", `production.${format}`);
    const data = loadRecord(dir), html = format === "md" ? renderMarkdown(data) : renderRecord(data);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, html);
    console.log(file);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
