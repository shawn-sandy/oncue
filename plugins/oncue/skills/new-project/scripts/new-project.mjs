#!/usr/bin/env node
// @ts-check
/**
 * Scaffold an OnCue media workspace, a project in it, and optionally the project's next video.
 * Usage: node new-project.mjs <workspace> <project> [<s|p> <video-slug>]
 * Idempotent: creates only what is missing and never overwrites a file. No dependencies.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FORMATS = { s: { label: "Short (9:16)", size: "1080x1920" }, p: { label: "Presentation (16:9)", size: "1920x1080" } };
const IGNORE = [".DS_Store", "node_modules/", "oncue-engine/", "oncue-engine.old*/", "build/", "*.mp4"];

/** @param {string} msg @param {number} code @returns {never} */
function die(msg, code) { console.error(msg); process.exit(code); }

const args = process.argv.slice(2);
if (args.length !== 2 && args.length !== 4) die("usage: new-project.mjs <workspace> <project> [<s|p> <video-slug>]", 2);
const [workspaceArg = "", project = "", format, videoSlug] = args;
if (!SLUG.test(project)) die(`error: project '${project}' is not kebab-case (lowercase letters, digits, single hyphens)`, 1);
if (format !== undefined && !(format === "s" || format === "p")) die(`error: format '${format}' must be s (short, 9:16) or p (presentation, 16:9)`, 1);
if (videoSlug !== undefined && !SLUG.test(videoSlug)) die(`error: video slug '${videoSlug}' is not kebab-case`, 1);

const root = resolve(workspaceArg);
const projectDir = join(root, "projects", project);
const videosDir = join(projectDir, "videos");

// Pick the video name before writing anything, so a rejected video changes nothing.
let video = "";
if (format && videoSlug) {
  const names = existsSync(videosDir) ? readdirSync(videosDir).filter((n) => /^\d{3}-[sp]-/.test(n)) : [];
  const clash = names.find((n) => n.slice(6) === videoSlug);
  if (clash) die(`error: projects/${project}/videos/${clash} already uses '${videoSlug}'; nothing changed`, 1);
  const next = Math.max(0, ...names.map((n) => Number(n.slice(0, 3)))) + 1;
  if (next > 999) die("error: this project has used every number up to 999; nothing changed", 1);
  video = `${String(next).padStart(3, "0")}-${format}-${videoSlug}`;
}

/** @type {string[]} */
const created = [];
/** Create a file only if nothing (not even a dangling link) is at the path. @param {string} path @param {string} text */
function write(path, text) {
  mkdirSync(join(path, ".."), { recursive: true });
  try { writeFileSync(path, text, { flag: "wx" }); }
  catch (e) { if (/** @type {NodeJS.ErrnoException} */ (e).code === "EEXIST") return; throw e; }
  created.push(relative(root, path));
}
/** Empty folders stay in git through a .gitkeep. @param {string} dir */
const keep = (dir) => write(join(dir, ".gitkeep"), "");

// Workspace
write(join(root, "README.md"), `# Media projects

Explainer videos made with OnCue, one folder per project and one folder per video.

## Layout

\`\`\`
oncue-engine/              shared engine copy for every project (gitignored)
projects/<project>/
  README.md                about, links, brand notes, videos table
  assets/                  logos, fonts, screenshots shared by the project's videos
  videos/<video>/          everything for one video, side by side
    NOTES.md               checklist, chosen take and voice, review URL, published URL
    story.md               the story behind the video (story skill)
    short.json             the spec (storyboard skill)
    research.md            sources and topic notes (research skill)
    images/                pictures for image beats (visuals skill)
    voiceover.mp3          chosen take, plus words.json word timings (voiceover skill)
    deck.pptx              the deck (vertical-deck skill)
    short.mp4              the render (gitignored)
    build/                 stills, scenes, review page (gitignored, rebuilt on demand)
\`\`\`

## Naming

- Project: kebab-case, \`^[a-z0-9]+(-[a-z0-9]+)*$\`.
- Video: \`NNN-F-slug\`. \`NNN\` is one zero-padded sequence per project; \`F\` is \`s\` for a short
  (1080x1920) or \`p\` for a presentation (1920x1080).

## Working here

- Start sessions from this folder, so the engine copy is made once here and shared.
- In \`short.json\`, \`brand.logo\` is relative to the video folder: \`../../assets/logo.png\`.
- Commit only the chosen voiceover take. Renders stay local; record the published URL in
  \`NOTES.md\`.
`);
const ignorePath = join(root, ".gitignore");
if (existsSync(ignorePath)) {
  const have = new Set(readFileSync(ignorePath, "utf8").split(/\r?\n/));
  const missing = IGNORE.filter((l) => !have.has(l));
  if (missing.length) {
    const text = readFileSync(ignorePath, "utf8");
    appendFileSync(ignorePath, (text.endsWith("\n") || !text ? "" : "\n") + missing.join("\n") + "\n");
    created.push(`.gitignore (+${missing.join(", ")})`);
  }
} else write(ignorePath, IGNORE.join("\n") + "\n");

// Project
write(join(projectDir, "README.md"), `# ${project}

## About

One or two lines: what the project is and who the videos are for.

## Links

- Source, site or channel.

## Brand

Logo: \`assets/logo.png\`. Once a video is approved, copy its \`brand\`, \`theme\` and \`voice\` blocks into the
next video's \`short.json\` and name that video here as the reference.

## Videos

| Video | Format | Status | Published |
|-------|--------|--------|-----------|
`);
keep(join(projectDir, "assets"));
keep(videosDir);

// Video
if (format && videoSlug) {
  const { label, size } = FORMATS[format];
  write(join(videosDir, video, "NOTES.md"), `# ${video}

Format: ${label}, ${size}. Brand reference: see the project README.

## Checklist

- [ ] Brief confirmed
- [ ] Story: \`story.md\` approved (optional). Story URL: ______
- [ ] Storyboard: \`short.json\` approved
- [ ] Research: \`research.md\`
- [ ] Voiceover: \`voiceover.mp3\` and \`words.json\` (chosen take only)
- [ ] Deck: \`deck.pptx\`
- [ ] Render: \`short.mp4\` (local only)
- [ ] Review: watched end to end, timing checked
- [ ] Published: URL: ______ Date: ______

## Notes

- Voice and model:
- Chosen take:
- Credits spent:
- Review page URL:
`);
  const readme = join(projectDir, "README.md");
  const row = `| \`${video}\` | ${label} | Not started | |`;
  // Insert after the last row of the table under "## Videos"; append when there is no such table.
  const lines = readFileSync(readme, "utf8").split("\n");
  const heading = lines.findIndex((l) => /^##\s+Videos\b/.test(l));
  let at = -1;
  if (heading >= 0) for (let i = heading + 1; i < lines.length && !/^#{1,2}\s/.test(lines[i] ?? ""); i++) if (lines[i]?.startsWith("|")) at = i;
  if (at >= 0) lines.splice(at + 1, 0, row);
  else lines.splice(lines.at(-1) === "" ? -1 : lines.length, 0, row);
  writeFileSync(readme, lines.join("\n") + (lines.at(-1) === "" ? "" : "\n"));
  console.log(`video: projects/${project}/videos/${video}`);
}

console.log(created.length ? `created:\n  ${created.join("\n  ")}` : "nothing to create; everything already exists");
