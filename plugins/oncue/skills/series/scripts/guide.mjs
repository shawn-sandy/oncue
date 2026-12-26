#!/usr/bin/env node
// @ts-check
/**
 * Series guides: write one from a finished video, or find one by name.
 *
 *   node guide.mjs init <video folder> --name "<series name>" [--out <file>]
 *   node guide.mjs find <workspace> "<series name>"
 *   node guide.mjs list <workspace>
 *   node guide.mjs of <video folder>
 *
 * init copies values from the video's files (short.json, cover.json, foley.json, music.json,
 * NOTES.md, story.md) and writes "Not recorded" for any that is missing; it never overwrites.
 * Default output: projects/<project>/series/<slug>.md, for a video in projects/<project>/videos/.
 *
 * find searches projects/<project>/series/*.md and projects/<project>/SERIES.md. A name matches a
 * guide when, ignoring case and punctuation, it equals the file slug or project folder name, or is
 * contained in the guide's first heading.
 *
 * list prints every series as JSON with its reference video folder and its episodes: the reference
 * plus each video in the project whose story.md front matter names the series (`series:`).
 *
 * of prints the series a video belongs to: the one its story.md names, or the one whose reference
 * it is. A one-off prints {"series": null} and exits 3, as does a name that matches several.
 *
 * Exit: 0 written, listed, or exactly one match (printed as JSON); 1 a file is missing or malformed, or the
 * guide exists; 2 usage; 3 several or no matches (every series printed as JSON, so the caller asks).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const NONE = "Not recorded.";
const TODO = "To be written with the person.";

/** @param {string} s */
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** @param {string} file @returns {any} */
function readJson(file) {
  if (!existsSync(file)) return undefined;
  try { return JSON.parse(readFileSync(file, "utf8")); } catch (e) { throw new Error(`${file}: ${e instanceof Error ? e.message : e}`); }
}

/** @param {string} file */
const readText = (file) => (existsSync(file) ? readFileSync(file, "utf8") : undefined);

/** @param {unknown} v */
const block = (v) => "```json\n" + JSON.stringify(v, null, 2) + "\n```";

/**
 * The guide's Markdown, built only from what the folder holds. `project` is the folder the guide's
 * Reference line is read from: the project holding series/<slug>.md, or the folder of a SERIES.md.
 * @param {string} folder @param {string} name @param {string} [project]
 */
export function buildGuide(folder, name, project = dirname(dirname(folder))) {
  const short = readJson(join(folder, "short.json"));
  if (!short) throw new Error(`${join(folder, "short.json")}: not found`);
  const cover = readJson(join(folder, "cover.json"));
  const foley = readJson(join(folder, "foley.json"));
  const music = readJson(join(folder, "music.json"));
  const notes = readText(join(folder, "NOTES.md"));
  const story = readText(join(folder, "story.md"));

  const lines = Array.isArray(short.lines) ? short.lines : [];
  const kinds = [...new Set(lines.map((/** @type {any} */ l) => l?.scene?.kind).filter(Boolean))];
  const words = lines.reduce((/** @type {number} */ n, /** @type {any} */ l) => n + String(l?.vo ?? "").split(/\s+/).filter(Boolean).length, 0);
  const hook = lines[0]?.scene;
  // Same rule as the record skill: a "Voice and model:" line, list item or not, with a value after it.
  const voice = notes?.match(/^\s*(?:- )?Voice and model:[ \t]*(\S.*?)\s*$/m)?.[1];
  const storyFront = story?.match(/^---\n([\s\S]*?)\n---/)?.[1]?.split("\n").filter((l) => /^(purpose|tone|shape|format):/.test(l));

  // A video outside the project gets an absolute path: a relative one would climb out of the workspace.
  const ref = relative(project, folder).split(sep).join("/");
  const out = [`# ${name}`, "", `Reference: ${ref.startsWith("..") || isAbsolute(ref) ? folder : ref}`, "",
    "This guide is the recipe for every episode. When it and the reference folder disagree, the folder is right: copy from its files, then fix this guide.", ""];

  out.push("## What makes an episode part of the series", "", TODO, "");

  out.push("## Story", "");
  out.push(storyFront?.length ? ["Front matter of the reference story:", "", ...storyFront.map((l) => `- \`${l}\``)].join("\n") : `Reference story: ${NONE}`);
  out.push("", `The reference narration runs ${words} words over ${lines.length} beats.`, "", `Shape and length for new episodes: ${TODO}`, "");

  out.push("## Look", "", "Copy these from the reference `short.json` unchanged.", "", block({ format: short.format, brand: short.brand, theme: short.theme, voice: short.voice }), "");
  out.push(`Scene kinds used: ${kinds.join(", ") || NONE}`, "");
  if (hook?.storyCover) out.push(`The hook beat opens on its story cover: \`"storyCover": "${hook.storyCover}"\`, with its headline equal to the cover's title.`, "");

  out.push("## Cover", "");
  out.push("Every episode gets a new picture of its own key moment, in the series art style. Never reuse another episode's art; what carries over is the style and the layout below.", "");
  out.push("Art style (`brand.art`):", "", short.brand?.art ? block(short.brand.art) : NONE, "");
  if (cover) {
    const row = (/** @type {string} */ k, /** @type {unknown} */ v) => `| ${k} | ${v === undefined ? NONE : typeof v === "string" ? v : JSON.stringify(v).replace(/,/g, ", ")} |`;
    out.push("| Field | Reference value |", "| --- | --- |",
      row("style", cover.style), row("kicker", cover.kicker), row("cta", cover.cta), row("formats", cover.formats),
      row("motion", cover.motion), "",
      "Title and tagline are the episode's own; mark one to three accent words in `{braces}`. So is `art.focus`: set it where the subject is in the new picture.", "");
  } else out.push(`Reference cover.json: ${NONE}`, "");

  out.push("## Voice", "", `Voice and model: ${voice ?? NONE}`, "", `Direction tags: ${TODO}`, "");

  out.push("## Sound effects", "");
  if (foley) {
    out.push(`Preset: ${foley.preset ?? NONE}`, "", "| Role | Sound | Level (dB) |", "| --- | --- | --- |");
    for (const [role, k] of Object.entries(foley.kit ?? {})) out.push(`| ${role} | ${k?.sound ?? NONE} | ${k?.gain ?? NONE} |`);
    out.push("");
  } else out.push(`Reference foley.json: ${NONE}`, "");

  out.push("## Music", "");
  if (music) {
    out.push(`Series track: "${music.title ?? NONE}" by ${music.creator ?? NONE}, license ${music.license ?? NONE}.`, "", `Openverse id: ${music.id ?? NONE}`, "", `Page: ${music.page ?? NONE}`, "", `Credit line: ${music.credit ?? NONE}`, "",
      "Offer this track first for each episode, beside new search results; the person picks.", "");
  } else out.push(`Reference music.json: ${NONE}`, "");

  const wash = short.theme?.wash;
  out.push("## Background", "", wash
    ? `Faint cover background: \`theme.wash\` "${wash}", in the Look above. The engine draws each episode's own cover art behind its beats.`
    : `Faint cover background: ${TODO} \`theme.wash\` "none", "faint" (7%) or "light" (12%).`, "");
  out.push("## Cost per episode", "", `${TODO} Any spend beyond this needs the person's yes.`, "");
  return out.join("\n");
}

/**
 * Every series guide in a workspace.
 * @param {string} workspace
 * @returns {{ name: string, project: string, slug: string, file: string }[]}
 */
export function listSeries(workspace) {
  const projects = join(workspace, "projects");
  if (!existsSync(projects)) return [];
  /** @type {{ name: string, project: string, slug: string, file: string }[]} */
  const all = [];
  for (const project of readdirSync(projects, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
    const dir = join(projects, project, "series");
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".md")).sort().map((f) => join(dir, f)) : [];
    const own = join(projects, project, "SERIES.md");
    if (existsSync(own)) files.push(own);
    for (const file of files) {
      // The first "# " heading outside code fences, where a "# comment" is not a heading.
      const heading = readFileSync(file, "utf8").replace(/^```[\s\S]*?^```/gm, "").match(/^# (.+)$/m)?.[1]?.trim();
      const fileSlug = basename(file) === "SERIES.md" ? project : basename(file, ".md");
      all.push({ name: heading ?? fileSlug, project, slug: fileSlug, file });
    }
  }
  return all;
}

/** The series name a video's story.md records, if any. @param {string} folder */
export function storySeries(folder) {
  const front = readText(join(folder, "story.md"))?.match(/^---\n([\s\S]*?)\n---/)?.[1];
  const v = front?.match(/^series:[ \t]*(.*?)[ \t]*(?:#.*)?$/m)?.[1]?.replace(/^["']|["']$/g, "").trim();
  return v || undefined;
}

/** The folder a guide's Reference line names, resolved from its project, if it exists.
 * @param {{ project: string, file: string }} s @param {string} workspace */
export function referenceOf(s, workspace) {
  const ref = readText(s.file)?.match(/^Reference:[ \t]*(\S.*?)\s*$/m)?.[1];
  if (!ref) return undefined;
  const dir = isAbsolute(ref) ? ref : join(workspace, "projects", s.project, ref);
  return existsSync(dir) ? realpathSync(dir) : undefined;
}

/** Every series with its reference video and episode folders.
 * @param {string} workspace */
export function seriesWithEpisodes(workspace) {
  const all = listSeries(workspace);
  return all.map((s) => {
    const reference = referenceOf(s, workspace);
    const videos = join(workspace, "projects", s.project, "videos");
    /** @type {Set<string>} */
    const episodes = new Set(reference ? [reference] : []);
    if (existsSync(videos)) {
      for (const d of readdirSync(videos, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
        // Resolve against every guide in the project first, so "Basics" counts only for Basics, not Basics Advanced.
        const named = storySeries(join(videos, d));
        const hits = named ? matchSeries(all.filter((g) => g.project === s.project), named) : [];
        if (hits.length === 1 && hits[0]?.file === s.file) episodes.add(realpathSync(join(videos, d)));
      }
    }
    return { ...s, reference, episodes: [...episodes].sort() };
  });
}

/** The workspace root above a folder: the nearest folder holding projects/. @param {string} folder */
export function workspaceOf(folder) {
  for (let dir = resolve(folder); ; dir = dirname(dir)) {
    if (existsSync(join(dir, "projects"))) return dir;
    if (dirname(dir) === dir) return undefined;
  }
}

/** The series a video belongs to: its story.md's named series, else the guide it is the reference of.
 * @param {string} folder @returns {{ series: ReturnType<typeof listSeries>[number] | null, matches?: ReturnType<typeof listSeries> }} */
export function seriesOf(folder) {
  const workspace = workspaceOf(folder);
  if (!workspace) return { series: null };
  const all = listSeries(workspace);
  const named = storySeries(folder);
  if (named) {
    const hits = matchSeries(all, named);
    return hits.length === 1 ? { series: /** @type {ReturnType<typeof listSeries>[number]} */ (hits[0]) } : { series: null, matches: hits };
  }
  const real = realpathSync(resolve(folder));
  const ref = all.filter((s) => referenceOf(s, workspace) === real);
  return ref.length === 1 ? { series: /** @type {ReturnType<typeof listSeries>[number]} */ (ref[0]) } : { series: null, ...(ref.length ? { matches: ref } : {}) };
}

/** @param {ReturnType<typeof listSeries>} all @param {string} asked */
export function matchSeries(all, asked) {
  const want = slug(asked);
  if (!want) return [];
  const exact = all.filter((s) => s.slug === want || slug(s.project) === want || slug(s.name) === want);
  return exact.length ? exact : all.filter((s) => slug(s.name).includes(want));
}

/** @param {string[]} argv */
function main(argv) {
  const [cmd, a, ...rest] = argv;
  try {
    if (cmd === "find" && a && rest.length === 1) {
      const all = listSeries(resolve(a));
      const hits = matchSeries(all, /** @type {string} */ (rest[0]));
      if (hits.length === 1) { console.log(JSON.stringify(hits[0])); return 0; }
      console.log(JSON.stringify({ matches: hits.length, series: all }));
      return 3;
    }
    if (cmd === "list" && a && rest.length === 0) {
      const ws = resolve(a);
      console.log(JSON.stringify(seriesWithEpisodes(ws).map((s) => ({ name: s.name, project: s.project, file: s.file, reference: s.reference ?? null, episodes: s.episodes.length }))));
      return 0;
    }
    if (cmd === "of" && a && rest.length === 0) {
      if (!existsSync(resolve(a))) throw new Error(`${resolve(a)}: not found`);
      const found = seriesOf(a);
      console.log(JSON.stringify(found));
      return found.series ? 0 : 3;
    }
    if (cmd === "init" && a) {
      /** @type {Record<string, string>} */
      const opt = {};
      for (let i = 0; i < rest.length; i += 2) {
        const k = rest[i]; const v = rest[i + 1];
        if ((k !== "--name" && k !== "--out") || v === undefined) return usage();
        opt[k.slice(2)] = v;
      }
      if (!opt.name?.trim()) return usage();
      if (!slug(opt.name)) throw new Error(`series name "${opt.name}" needs a letter or digit (a-z, 0-9) for its file name; pass --out <file> or another name`);
      const folder = resolve(a);
      const project = dirname(dirname(folder));
      if (!opt.out && basename(dirname(folder)) !== "videos") throw new Error(`${folder} is not in a projects/<project>/videos/ folder; pass --out <file>`);
      const out = resolve(opt.out ?? join(project, "series", `${slug(opt.name)}.md`));
      if (existsSync(out)) throw new Error(`${out} exists; nothing was changed`);
      const guide = buildGuide(folder, opt.name.trim(), basename(dirname(out)) === "series" ? dirname(dirname(out)) : dirname(out));
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, guide);
      console.log(JSON.stringify({ file: out }));
      return 0;
    }
    return usage();
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    return 1;
  }
}

function usage() {
  console.error('usage: node guide.mjs init <video folder> --name "<series name>" [--out <file>]\n       node guide.mjs find <workspace> "<series name>"\n       node guide.mjs list <workspace>\n       node guide.mjs of <video folder>');
  return 2;
}

// realpath: Node resolves import.meta.url through symlinks, argv[1] keeps the path as launched.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
