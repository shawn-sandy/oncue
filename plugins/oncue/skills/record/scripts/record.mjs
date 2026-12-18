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
import { NOT_RECORDED as NONE, esc, inline, md, pageHeader, pageSection, parseMarkdown, templatePage } from "../../story/scripts/page.mjs";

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

/** @param {number} t @returns {string} */
const clock = (t) => { const r = Math.round(t * 10) / 10, m = Math.floor(r / 60); return `${m}:${(r - m * 60).toFixed(1).padStart(4, "0")}`; };
/** The narrator, from the "Voice and model:" note new-project's NOTES.md has; empty means not recorded. */
/** Spoken words in a transcript: a bare array or { words }, spacing entries skipped, as the engine's readWords does.
 * @param {any} transcript @returns {number} */
const wordCount = (transcript) => {
  const list = Array.isArray(transcript) ? transcript : transcript?.words ?? [];
  return list.filter((/** @type {any} */ w) => (w?.type ?? "word") === "word" && Number.isFinite(w?.start)).length;
};

/** @param {string | null | undefined} notes @returns {string | undefined} */
const voiceOf = (notes) => notes?.match(/^\s*(?:- )?Voice and model:[ \t]*(\S.*?)\s*$/m)?.[1];

/** @param {string | null | undefined} text */
function storyParts(text) {
  if (!text) return null;
  const { front, section } = parseMarkdown(text);
  return { front, logline: section("Logline"), ask: section("The ask"), facts: section("Facts used") };
}

/** @param {any} [sc] @returns {string} */
const onScreen = (sc = {}) => (sc.headline ?? sc.title ?? sc.card?.title ?? "").replace(/[{}`]/g, ""); // drop short.json accent and mono marks
/** @param {string} k @param {string | number} v */
const row = (k, v) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`;

/** @param {any} d what loadRecord returns @returns {string} the page, built from the story page template */
export function renderRecord(d) {
  const { short } = d, lines = short.lines ?? [];
  const size = short.format ? `${esc(short.format.width)}&times;${esc(short.format.height)}` : "";
  const story = storyParts(d.story), f = story?.front ?? {};
  const voiceLine = voiceOf(d.notes);
  const scenes = d.timeline?.scenes ?? [];
  /** @type {Record<string, number>} */
  const count = {};
  for (const t of d.takes ?? []) count[t.role] = (count[t.role] ?? 0) + 1;
  /** @param {string} body */
  const table = (body) => `<div class="scroll"><table>${body}</table></div>`;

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
  const nav = [["record", "Record"], ["prompt", "Prompt"], ["story", "Story"], ["beats", "Beats"], ["voiceover", "Voiceover"], ["sfx", "Sound effects"], ["music", "Music"], ["decisions", "Decisions"], ["credits", "Credits"], ["notes", "Notes"]];

  const body = [
    pageHeader({ kicker: [esc(d.project), esc(d.video), size].filter(Boolean).join(" &middot; "), title: short.title ?? d.video, lede: "How this video was made: the request, the story, every beat, the sound and the credits.", meta: nav.map(([id, name]) => `<a href="#${id}">${name}</a>`) }),
    pageSection("record", "Record", table(`<tbody>
${row("Video", esc(d.video))}${row("Project", esc(d.project))}
${row("Format", size || "Not recorded")}
${row("Beats", lines.length)}
${row("Render length", d.renderSeconds ? `${d.renderSeconds.toFixed(1)} s` : "Not recorded")}
${row("Voiceover length", d.voiceSeconds ? `${d.voiceSeconds.toFixed(1)} s, ${wordCount(d.words)} words` : "Not recorded")}
${row("Story", story ? esc([f.shape, f.purpose, f.tone].filter(Boolean).join(", ")) : "Not recorded")}
${row("Story status", story ? esc(`${f.status ?? ""}${f.approved ? ` ${f.approved}` : ""}`) : "Not recorded")}
${row("Story page", f.story_url ? inline(f.story_url) : "Not recorded")}
</tbody>`)),
    pageSection("prompt", "Prompt", d.prompt ? md(d.prompt.replace(/^# .*\n/, "")) : NONE),
    pageSection("story", "Story", story ? `${story.logline ? `<p class="log">${inline(story.logline)}</p>` : NONE}<h3>The ask</h3>${story.ask ? md(story.ask) : NONE}<h3>Facts used</h3>${story.facts ? md(story.facts) : NONE}` : NONE),
    pageSection("beats", "Beats", `${table(`<thead><tr><th>#</th><th>Time</th><th>Scene</th><th>Narration</th><th>On screen</th></tr></thead><tbody>${beats}</tbody>`)}
${d.timeline ? "" : '<p class="none">Times not recorded: no build/timeline.json</p>'}`),
    pageSection("voiceover", "Voiceover", voiceLine || d.voiceSeconds ? `<p>${esc(voiceLine ?? "Voice not recorded")}${d.voiceSeconds ? ` &middot; ${d.voiceSeconds.toFixed(1)} s` : ""}</p>` : NONE),
    pageSection("sfx", "Sound effects", d.foley ? `<p>Preset: ${esc(d.foley.preset ?? "custom")}${d.takes ? ` &middot; ${d.takes.length} takes placed` : ""}</p>${table(`<thead><tr><th>Role</th><th>Sound</th><th>Level</th><th>Takes</th></tr></thead><tbody>${kit}</tbody>`)}` : NONE),
    pageSection("music", "Music", d.music ? table(`<tbody>${row("Track", esc(d.music.title ?? ""))}${row("Artist", esc(d.music.creator ?? ""))}${row("License", d.music.licenseUrl ? inline(d.music.licenseUrl) : esc(d.music.license ?? ""))}${row("Source", d.music.page ? inline(d.music.page) : "Not recorded")}${row("Credit line", esc(d.music.credit ?? ""))}</tbody>`) : NONE),
    pageSection("decisions", "Decisions", d.decisions ? md(d.decisions.replace(/^# .*\n/, "")) : NONE, "notes"),
    pageSection("credits", "Credits", `<ul>${credits.map((x) => `<li>${inline(x)}</li>`).join("")}</ul>`, "notes"),
    pageSection("notes", "Notes", d.notes ? md(d.notes.replace(/^# .*\n/, "")) : NONE, "notes"),
  ].join("\n");
  return templatePage({
    label: "OnCue production record", title: `Production record: ${d.video}`, body,
    search: "A production record for one short video: the original request, the story, every beat with its timing, the voiceover, the sound effects, the background music and its credit line, and the notes. Also called a production log, credits sheet or video spec sheet.",
  });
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
    const dir = resolve(folder), data = loadRecord(dir);
    // The Markdown copy always sits beside short.json; the page goes to build/.
    const copy = join(dir, "production.md"), file = out ? resolve(out) : format === "md" ? copy : join(dir, "build", "production.html");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, format === "md" ? renderMarkdown(data) : renderRecord(data));
    if (format === "html") writeFileSync(copy, renderMarkdown(data));
    console.log(file);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
