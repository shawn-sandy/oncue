// @ts-check
// Every private page OnCue makes for a video is built here, from the one template beside this
// skill (references/story-page.html): its CSS, top bar, footer and scripts are copied as they are,
// and each page puts its own sections inside <main>.
//
//   node page.mjs story     <folder>   story.md        -> <folder>/build/story.html
//   node page.mjs decisions <folder>   decisions.md    -> <folder>/build/decisions.html
//   node page.mjs critique  <folder>   critique.md     -> <folder>/build/critique.html
//   node page.mjs visuals   <folder>   story.md's Visual notes: fresh (0), stale (4) or none (3)
//
// The Markdown file each page is read from stays beside short.json; it holds the same content.
// The production record (record skill) and the beat review page (preview skill) use templatePage too.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const TEMPLATE = fileURLToPath(new URL("../references/story-page.html", import.meta.url));
export const NOT_RECORDED = '<p class="none">Not recorded</p>';

/** @param {unknown} v @returns {string} */
export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => /** @type {Record<string, string>} */ ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/** @param {string} p @returns {string | null} */
export const readText = (p) => (existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : null);

// One pass, so a link is never made inside code or inside another link.
/** @param {unknown} t @returns {string} */
export const inline = (t) => esc(t).replace(/`([^`]+)`|\[([^\]]+)\]\((https?:[^)\s]+)\)|(https?:\/\/[^\s<]*[^\s<.,;:!?)])|\*\*([^*`]+)\*\*/g,
  (/** @type {string} */ _, /** @type {string} */ code, /** @type {string} */ label, /** @type {string} */ href, /** @type {string} */ url, /** @type {string} */ bold) =>
    code ? `<code>${code}</code>` : label ? `<a href="${href}">${label}</a>` : url ? `<a href="${url}">${url}</a>` : `<strong>${bold}</strong>`);

/** Just enough Markdown for notes, checklists and logs: headings, list items with checkboxes, paragraphs.
 * @param {string} text @returns {string} */
export function md(text) {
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

/** Front matter fields and level-two sections of a Markdown file. @param {string} text */
export function parseMarkdown(text) {
  const front = Object.fromEntries([...(text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "").matchAll(/^(\w+):[ \t]*(.*?)(?:[ \t]+#(?:[ \t].*)?)?[ \t]*$/gm)].map((m) => [m[1], m[2]]));
  /** @param {string} name */
  const section = (name) => text.match(new RegExp(`^## ${name}[ \\t]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"))?.[1].trim() ?? "";
  return { front, section, heading: text.match(/^# (.+)$/m)?.[1].trim() ?? "" };
}

/** The page header every page shares: a small label, the title, a lede and a row of facts.
 * @param {{ kicker?: string, title: string, lede?: string, meta?: string[] }} h already-escaped HTML except title */
export const pageHeader = ({ kicker, title, lede, meta = [] }) =>
  `<header>\n${kicker ? `<span class="lab">${kicker}</span>\n` : ""}<h1>${esc(title)}</h1>\n${lede ? `<p class="log">${lede}</p>\n` : ""}${meta.length ? `<div class="meta">${meta.map((m) => `<span>${m}</span>`).join("")}</div>\n` : ""}</header>`;

/** A titled section. @param {string} id @param {string} title @param {string} body HTML @param {string} [cls] */
export const pageSection = (id, title, body, cls = "") => `<section${cls ? ` class="${cls}"` : ""}><h2 id="${id}">${esc(title)}</h2>\n${body}\n</section>`;

/** A whole page: the template's head, bar, footer and scripts around this page's own <main> content.
 * @param {{ label: string, title: string, search: string, status?: string, body: string }} p */
export function templatePage({ label, title, search, status, body }) {
  const t = readFileSync(TEMPLATE, "utf8");
  const open = '<main class="w">', start = t.indexOf(open), end = t.indexOf("</main>");
  if (start < 0 || end < start) throw new Error(`${TEMPLATE} has no <main class="w"> ... </main>`);
  // Drop the template's authoring note (its first comment); the template is ours, not user input.
  const note = t.indexOf("<!--"), noteEnd = t.indexOf("-->\n", note);
  const top = note >= 0 && noteEnd > note && noteEnd < start ? t.slice(0, note) + t.slice(noteEnd + 4, start) : t.slice(0, start);
  const head = top
    .replace("<title>{{title}}</title>", () => `<title>${esc(title)}</title>`)
    .replace(/content="\{\{search:[^"]*\}\}"/, () => `content="${esc(search)}"`)
    .replace('<span class="lab">OnCue story</span>', () => `<span class="lab">${esc(label)}</span>`)
    .replace(/<span class="st">\{\{status[^}]*\}\}<\/span>/, () => (status ? `<span class="st">${esc(status)}</span>` : ""));
  if (head.includes("{{")) throw new Error(`${TEMPLATE}: a placeholder in its head was not filled; update templatePage`);
  return `${head}${open}\n${body}\n${t.slice(end)}`;
}

/** The script prompt by "The script prompt" in story-format.md, for a story.md that has no Script prompt section.
 * @param {Record<string, string>} f front matter @param {string} title @param {string} [file] story.md's path
 * @param {boolean} [visuals] whether story.md has Visual notes */
export function scriptPrompt(f, title, file, visuals = false) {
  const promo = f.purpose === "promote" || /promo/.test(f.shape ?? "");
  const status = f.status === "approved" ? `approved${f.approved ? ` on ${f.approved}` : ""}` : promo ? "still in review: approve this story before scripting" : "still in review: ask me before scripting it";
  const shape = f.shape === "custom" && f.shape_notes ? f.shape_notes : f.shape || "Not recorded";
  return [`Write a script for the OnCue story "${title}".`, "",
    ...(f.story_url ? [`Story page: ${f.story_url}`] : []), ...(file ? [`Story file: ${file}`] : []), `Story status: ${status}`,
    ...(f.series ? [`Series: ${f.series}${f.series_guide ? `, guide ${f.series_guide}` : ""}: follow it.`] : []), "",
    `Use the OnCue storyboard skill with the story as its source${visuals ? ", and the story's Visual notes as suggested scene kinds and image prompts" : ""}. Keep the logline, ${f.shape === "direct-promo" ? "the offer, sourced benefits and optional verified proof" : "the central change"}, and the single ask, and follow the story's shape (${shape}). Write new narration for the ear; do not paste the story's sentences. Make it a ${f.target_seconds || "Not recorded"}-second ${f.format === "p" ? "widescreen video (1920x1080)" : "vertical Short (1080x1920)"}, tone ${f.tone || "Not recorded"}, purpose ${f.purpose || "Not recorded"}. Show me the beats before recording any audio.`].join("\n");
}

/** The Story section's fingerprint, written into Visual notes as "Story hash:" so later edits show.
 * Whitespace is folded, so reflowing a paragraph is not a change. @param {string} story */
export const storyHash = (story) => createHash("sha256").update(story.replace(/\s+/g, " ").trim()).digest("hex").slice(0, 8);

/** Whether story.md's Visual notes were written for its current Story.
 * @param {string} text story.md @returns {{ state: "none" | "fresh" | "stale" | "unhashed", hash: string, notes?: string }} */
export function visualsState(text) {
  const { section } = parseMarkdown(text);
  const hash = storyHash(section("Story")), visuals = section("Visual notes");
  if (!visuals) return { state: "none", hash };
  const notes = visuals.match(/^Story hash:[ \t]*([0-9a-f]{8})\s*$/m)?.[1];
  return { state: notes === undefined ? "unhashed" : notes === hash ? "fresh" : "stale", hash, ...(notes ? { notes } : {}) };
}

/** The story page, from story.md, as story-format.md lays it out. @param {string} text story.md @param {string} [file] its path, for the script prompt */
export function storyPage(text, file) {
  const { front: f, section, heading } = parseMarkdown(text);
  const title = f.title || heading || "Untitled story";
  const approved = f.status === "approved";
  const status = approved ? `Approved${f.approved ? ` ${f.approved}` : ""}` : f.status === "in-review" ? "In review" : "Draft";
  const meta = [f.target_seconds && `${esc(f.target_seconds)} s ${f.format === "p" ? "video" : "Short"}`, f.words && `${esc(f.words)} words`].filter(Boolean);
  const story = section("Story"), visuals = section("Visual notes");
  const prompt = section("Script prompt").replace(/^```\w*\n([\s\S]*?)\n```$/, "$1") || scriptPrompt(f, title, file, Boolean(visuals));
  const yourFact = (/** @type {string} */ h) => h.replace(/\[YOUR FACT\]\s*/g, "<mark>Your fact</mark> ");
  const notes = (/** @type {string} */ id, /** @type {string} */ name, /** @type {string} */ body) => pageSection(id, name, body ? yourFact(md(body)) : NOT_RECORDED, "notes");
  const body = [
    pageHeader({ kicker: [f.series, f.shape, f.purpose, f.tone].filter(Boolean).map(esc).join(" &middot; "), title, lede: inline(section("Logline")) || "Not recorded", meta }),
    `<div class="story">\n${story ? story.split(/\n\s*\n/).map((p) => `<p>${inline(p.replace(/\s*\n\s*/g, " "))}</p>`).join("\n") : NOT_RECORDED}\n</div>`,
    pageSection("ask", "The ask", `<p class="ask">${inline(section("The ask")) || "Not recorded"}</p>`),
    pageSection("prompt", "Script prompt", `<div class="pw">\n<div class="ph"><p>${approved ? `Approved${f.approved ? ` on ${esc(f.approved)}` : ""}: ready to script.` : "In review: approve the story before scripting."}</p><button id="cp" type="button">Copy prompt</button></div>\n<pre id="pr">${esc(prompt)}</pre>\n</div>\n<p id="msg" role="status"></p>`),
    visuals ? pageSection("visuals", "Visual notes", `${visualsState(text).state === "stale" ? "<p><mark>Out of date</mark> The story changed after these notes were written: refresh them before scripting.</p>\n" : ""}${yourFact(md(visuals))}`, "notes") : "",
    notes("who", "Who it's for", section("Who it's for")),
    notes("facts", "Facts used", section("Facts used")),
    section("Open questions") ? notes("questions", "Open questions", section("Open questions")) : "",
  ].filter(Boolean).join("\n");
  return templatePage({ label: "OnCue story", title, status, body, search: `A one-page OnCue story, ${title}: read the story, check its sourced facts and copy a prompt to start the script. Set in black ink on white paper with a serif headline.` });
}

/** The director's decisions page, from decisions.md: one section per fork. @param {string} text @param {string} video */
export function decisionsPage(text, video) {
  const [intro = "", ...forks] = text.split(/^## /m);
  const lede = intro.replace(/^# .*\n/, "").trim();
  const body = [
    pageHeader({ kicker: esc(video), title: `Decisions: ${video}`, lede: lede ? inline(lede) : "", meta: [`${forks.length} ${forks.length === 1 ? "decision" : "decisions"}`] }),
    ...(forks.length ? forks.map((f, i) => { const [name = "", ...rest] = f.split("\n"); return pageSection(`fork-${i + 1}`, name.trim(), md(rest.join("\n").trim()) || NOT_RECORDED, "notes"); })
      : [pageSection("forks", "Decisions", NOT_RECORDED)]),
  ].join("\n");
  return templatePage({ label: "OnCue decisions", title: `Decisions: ${video}`, body, search: `The OnCue director's decision log for ${video}: every creative choice, the options weighed, the pick, the reason, the cost and the line that redoes it.` });
}

/** The critique page, from critique.md: one section per area; each finding a checkbox heading over its fields.
 * @param {string} text @param {string} video */
export function critiquePage(text, video) {
  const [intro = "", ...areas] = text.split(/^## /m);
  const title = intro.match(/^# (.+)$/m)?.[1].trim() || `Critique: ${video}`;
  // "- [ ] **1. What** · Medium · 0:06" becomes a heading; its indented "  - Field: ..." lines a list under it.
  const finding = (/** @type {string} */ body) => body.replace(/^- \[[ xX]\] (.*)$/gm, (_, h) => `### \u2610 ${h.replace(/\*\*/g, "")}`).replace(/^\s+- /gm, "- ");
  const body = [
    pageHeader({ kicker: esc(video), title, lede: md(intro.replace(/^# .*\n/, "").trim()) }),
    ...areas.map((a) => { const [name = "", ...rest] = a.split("\n"); return pageSection(name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"), name.trim(), md(finding(rest.join("\n").trim())) || NOT_RECORDED, "notes"); }),
  ].join("\n");
  return templatePage({ label: "OnCue critique", title, body, search: `The OnCue critique of ${video}: a checklist of findings on its story, pictures, music and sound effects, each with why it matters, a suggested fix and a redo line.` });
}

/** Build a page from the Markdown beside short.json and write it to build/. Missing Markdown builds a page that says Not recorded.
 * @param {"story" | "decisions" | "critique"} kind @param {string} dir @returns {string} the page's path */
export function writePage(kind, dir) {
  const src = readText(join(dir, `${kind}.md`)) ?? "";
  const video = basename(resolve(dir));
  const html = kind === "story" ? storyPage(src, ((p) => (p.startsWith("..") ? resolve(dir, "story.md") : p))(relative(process.cwd(), join(dir, "story.md"))))
    : kind === "critique" ? critiquePage(src, video) : decisionsPage(src, video);
  const file = join(dir, "build", `${kind}.html`);
  mkdirSync(join(dir, "build"), { recursive: true });
  writeFileSync(file, html);
  return file;
}

// realpath: Node resolves import.meta.url through symlinks, argv[1] keeps the path as launched.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [kind, dir] = process.argv.slice(2);
  if (kind === "visuals" && dir) {
    const v = visualsState(readText(join(dir, "story.md")) ?? "");
    console.log(JSON.stringify(v));
    process.exit(v.state === "stale" ? 4 : v.state === "none" ? 3 : 0);
  }
  if ((kind !== "story" && kind !== "decisions" && kind !== "critique") || !dir) {
    console.error("usage: node page.mjs story|decisions|critique|visuals <folder>");
    process.exit(2);
  }
  try { console.log(writePage(kind, dir)); }
  catch (e) { console.error(e instanceof Error ? e.message : e); process.exit(1); }
}
