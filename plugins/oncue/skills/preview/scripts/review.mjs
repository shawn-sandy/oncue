// @ts-check
// The beat review page, built from the OnCue page template (story/references/story-page.html).
// Run it after `node dist/cli.js stills <short.json>`, which renders one frame per beat and the timeline:
//
//   node review.mjs <video folder>
//
// Replaces <video folder>/build/stills/index.html with the template version (each beat's frame,
// number, kind, time range and narration with its cue words marked) and writes the same content as
// review.md beside short.json. Exits 1 when short.json or the stills are missing, 2 on bad arguments.
// Reads the engine's own dist for the cue slots and frame times; it changes nothing in the engine.
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { NOT_RECORDED, esc, pageHeader, pageSection, templatePage } from "../../story/scripts/page.mjs";

const require = createRequire(import.meta.url);
const { slots } = require("../../../engine/dist/cues.js");
const { norm, stillTimes } = require("../../../engine/dist/timeline.js");

/** Seconds as m:ss.s, rounded once so 59.96 reads 1:00.0, as the engine's review page does. @param {number} t */
const clock = (t) => { const tenths = Math.round(t * 10); return `${Math.floor(tenths / 600)}:${((tenths % 600) / 10).toFixed(1).padStart(4, "0")}`; };

/** Each beat's frame, time, narration and cue words, read from the folder. @param {string} dir */
export function loadReview(dir) {
  const read = (/** @type {string} */ p) => { const f = join(dir, p); if (!existsSync(f)) throw new Error(`No ${p} in ${dir}: run \`node dist/cli.js stills\` first`); return JSON.parse(readFileSync(f, "utf8")); };
  const short = read("short.json"), tl = read("build/timeline.json"), lines = short.lines ?? [];
  if ((tl.scenes ?? []).length !== lines.length) throw new Error(`build/timeline.json has ${tl.scenes?.length ?? 0} beats, short.json ${lines.length}: run stills again`);
  const frames = stillTimes(tl).map((/** @type {number} */ t) => `frame-${t.toFixed(2)}s.png`);
  const beats = lines.map((/** @type {any} */ l, /** @type {number} */ i) => {
    const sc = tl.scenes[i], vo = String(l.vo ?? "");
    /** @type {{ word: string, nth?: number }[]} */
    let cues = [];
    try { cues = slots(l.scene).flatMap((/** @type {any} */ s) => (s.cue ? [{ ...s.cue, at: sc.cues?.[s.id] }] : [])); } catch { /* a scene missing a list shows no cue words */ }
    const parts = vo.split(/(\s+)/);
    const found = cues.map((c) => parts.flatMap((p, k) => (p.trim() && norm(p).startsWith(norm(c.word)) ? [k] : []))[(c.nth ?? 1) - 1]);
    return { n: i + 1, kind: l.scene?.kind ?? "", start: sc.start, end: sc.end, frame: frames[i], parts, hit: new Set(found.filter((k) => k !== undefined)), cues, found };
  });
  return { short, beats, missing: beats.filter((/** @type {any} */ b) => !existsSync(join(dir, "build", "stills", b.frame))).map((/** @type {any} */ b) => b.frame) };
}

/** @param {any} b a beat from loadReview @param {(t: string) => string} mark how a heard cue word is shown @returns {string[]} */
const cueList = (b, mark) => b.cues.map((/** @type {any} */ c, /** @type {number} */ k) => `${mark(c.word)}${b.found[k] === undefined ? ": not in this line, spaced evenly" : c.at === undefined ? "" : ` at ${clock(c.at)}`}`);

/** @param {ReturnType<typeof loadReview>} r @param {string} video */
export function renderReview(r, video) {
  const name = r.short.brand?.name ?? r.short.title ?? video, n = r.beats.length;
  const body = [
    pageHeader({ kicker: esc(video), title: `${name}: ${n} beats`, lede: "Approve, or ask for changes. Marked words bring each element in. To ask for a change, name the beat, such as &quot;Beat 3&quot;." }),
    ...r.beats.map((/** @type {any} */ b) => pageSection(`beat-${b.n}`, `Beat ${b.n} - ${b.kind}`,
      `<figure><img src="${esc(b.frame)}" alt="Beat ${b.n}, ${esc(b.kind)}"></figure>\n<p class="lab">${clock(b.start)}-${clock(b.end)}</p>\n` +
      `<p>${b.parts.map((/** @type {string} */ p, /** @type {number} */ k) => (b.hit.has(k) ? `<strong class="cue">${esc(p)}</strong>` : esc(p))).join("") || "Not recorded"}</p>` +
      (b.cues.length ? `\n<ul>${cueList(b, esc).map((x) => `<li>${x}</li>`).join("")}</ul>` : ""))),
  ];
  if (!n) body.push(pageSection("beats", "Beats", NOT_RECORDED));
  return templatePage({ label: "OnCue beat review", title: `${name}: review the design`, body: body.join("\n"), search: `The OnCue beat review page for ${video}: one rendered frame per beat with its time range and narration, the cue words that bring each element in marked, to approve before the voiceover or render.` });
}

/** The same review as Markdown, beside short.json. @param {ReturnType<typeof loadReview>} r @param {string} video */
export function reviewMarkdown(r, video) {
  const name = r.short.brand?.name ?? r.short.title ?? video;
  return `# ${name}: ${r.beats.length} beats\n\nApprove, or ask for changes. Marked words bring each element in. To ask for a change, name the beat, such as "Beat 3".\n${r.beats.map((/** @type {any} */ b) =>
    `\n## Beat ${b.n} - ${b.kind}\n\n![Beat ${b.n}, ${b.kind}](build/stills/${b.frame})\n\n${clock(b.start)}-${clock(b.end)}\n\n${b.parts.map((/** @type {string} */ p, /** @type {number} */ k) => (b.hit.has(k) ? `**${p}**` : p)).join("") || "Not recorded"}\n${b.cues.length ? `\n${cueList(b, (t) => t).map((x) => `- ${x}`).join("\n")}\n` : ""}`).join("")}`;
}

// realpath: Node resolves import.meta.url through symlinks, argv[1] keeps the path as launched.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [folder, extra] = process.argv.slice(2);
  if (!folder || extra) { console.error("usage: node review.mjs <video folder>"); process.exit(2); }
  try {
    const dir = resolve(folder), video = dir.split(/[\\/]/).pop() ?? "", r = loadReview(dir);
    if (r.missing.length) throw new Error(`frames missing from build/stills: ${r.missing.join(", ")}; run stills again without --at`);
    const page = join(dir, "build", "stills", "index.html");
    writeFileSync(page, renderReview(r, video));
    writeFileSync(join(dir, "review.md"), reviewMarkdown(r, video));
    console.log(`review page: ${page}`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
