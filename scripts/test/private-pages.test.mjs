// @ts-check
// Run: node --test scripts/test/private-pages.test.mjs
// Every private page OnCue makes for a video (story, production record, beat review, decisions) is
// built from the one template, and each has a Markdown copy beside short.json.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TEMPLATE, storyPage, writePage } from "../../plugins/oncue/skills/story/scripts/page.mjs";
import { decide } from "../../plugins/oncue/skills/director/scripts/ledger.mjs";

const skills = fileURLToPath(new URL("../../plugins/oncue/skills/", import.meta.url));
const template = readFileSync(TEMPLATE, "utf8");
/** The template's own text from `open` through `close`, by position. @param {string} open @param {string} close */
const block = (open, close) => { const a = template.indexOf(open), b = template.indexOf(close, a); return a >= 0 && b > a ? template.slice(a, b + close.length) : ""; };
const style = block("<style>", "</style>");
const script = block("<script>", "</script>");

/** The page carries the template's CSS and scripts unchanged, and every placeholder is filled. @param {string} html @param {string} name */
function assertFromTemplate(html, name) {
  assert.ok(style.length > 1000 && script.length > 500, "template lost its style or script");
  assert.ok(html.includes(style), `${name}: not built from the template's CSS`);
  assert.ok(html.includes(script), `${name}: not built with the template's scripts`);
  assert.ok(html.includes('<div class="bar">') && html.includes("<footer>"), `${name}: template bar or footer missing`);
  assert.ok(!html.includes("{{"), `${name}: a template placeholder was left unfilled`);
  assert.ok(!html.includes("undefined") && !html.includes("NaN"), `${name}: a missing value leaked into the page`);
}

const short = {
  title: "Demo",
  format: { width: 1080, height: 1920 },
  brand: { name: "Demo" },
  lines: [
    { vo: "Hello <b>there</b>.", scene: { kind: "hook", headline: "Hi", headlineCue: { word: "Hello" } } },
    { vo: "Second beat here.", scene: { kind: "list", title: "Two", items: [{ text: "x", cue: { word: "missing" } }] } },
  ],
};
const timeline = { duration: 9.5, scenes: [{ start: 0, end: 4.2, cues: { headline: 1.2 } }, { start: 4.2, end: 9.5, cues: { item0: 6 } }] };
const frames = ["frame-4.08s.png", "frame-9.38s.png"]; // the engine takes each still 0.12 s before its scene ends

const story = `---
title: The demo
shape: problem-and-fix
purpose: inform
tone: calm
format: s
target_seconds: 45
words: 12
status: approved
approved: 2026-12-18
---

# The demo

## Logline
A <widget> saves the day.

## Story
First paragraph.

Second paragraph.

## Who it's for
Builders.

## The ask
Try it.

## Script prompt
\`\`\`text
Write a script for the OnCue story "The demo".
\`\`\`

## Facts used
- Widgets exist. Source: https://example.com/widgets

## Open questions
- [YOUR FACT] the price
`;

/** @type {Map<string, string>} */
const roots = new Map();
/** A video folder with only short.json, its timeline and its frames: the least a review page needs. @param {Record<string, string>} [extra] */
function folder(extra = {}) {
  const root = mkdtempSync(join(tmpdir(), "pages-")), dir = join(root, "videos", "001-s-demo");
  roots.set(dir, root);
  mkdirSync(join(dir, "build", "stills"), { recursive: true });
  writeFileSync(join(dir, "short.json"), JSON.stringify(short));
  writeFileSync(join(dir, "build", "timeline.json"), JSON.stringify(timeline));
  for (const f of frames) writeFileSync(join(dir, "build", "stills", f), "");
  for (const [p, body] of Object.entries(extra)) writeFileSync(join(dir, p), body);
  return dir;
}
/** Removes only the temp root folder() made for this dir, never a parent of it. @param {string} dir */
const cleanup = (dir) => { const root = roots.get(dir); if (root?.includes("pages-")) rmSync(root, { recursive: true, force: true }); };
/** @param {string} rel @param {string[]} args */
const run = (rel, args) => spawnSync(process.execPath, [join(skills, rel), ...args], { encoding: "utf8" });

test("all four pages are built from the one template, each with a Markdown copy beside short.json", () => {
  const dir = folder({ "story.md": story });
  try {
    for (const [rel, args] of /** @type {[string, string[]][]} */ ([["record/scripts/record.mjs", [dir]], ["preview/scripts/review.mjs", [dir]], ["story/scripts/page.mjs", ["story", dir]]])) {
      const r = run(rel, args);
      assert.equal(r.status, 0, `${rel}: ${r.stderr}`);
    }
    decide(dir, { fork: "Name", options: ["A", "B", "C"], pick: "A", reason: "Short." });
    const pages = { "build/production.html": "production.md", "build/stills/index.html": "review.md", "build/story.html": "story.md", "build/decisions.html": "decisions.md" };
    for (const [page, copy] of Object.entries(pages)) {
      assertFromTemplate(readFileSync(join(dir, page), "utf8"), page);
      assert.ok(existsSync(join(dir, copy)), `${copy} is not beside short.json`);
    }
  } finally { cleanup(dir); }
});

test("a folder missing every optional file still builds each page, saying Not recorded", () => {
  const dir = folder();
  try {
    assert.equal(run("record/scripts/record.mjs", [dir]).status, 0);
    assert.equal(run("preview/scripts/review.mjs", [dir]).status, 0);
    for (const kind of /** @type {const} */ (["story", "decisions"])) writePage(kind, dir);
    for (const page of ["build/production.html", "build/story.html", "build/decisions.html"]) {
      const html = readFileSync(join(dir, page), "utf8");
      assertFromTemplate(html, page);
      assert.ok(html.includes("Not recorded"), `${page} does not say Not recorded`);
    }
  } finally { cleanup(dir); }
});

test("the director's decide writes the decisions page and decisions.md with no other step", () => {
  const dir = folder();
  try {
    decide(dir, { fork: "Cover idea", options: ["one", "two", "three"], pick: "two", reason: "Clearest.", cost: 130, redo: "redo the cover with idea 1" });
    decide(dir, { fork: "Voice", options: ["a", "b", "c"], pick: "b", reason: "Calm." });
    const html = readFileSync(join(dir, "build", "decisions.html"), "utf8"), mdText = readFileSync(join(dir, "decisions.md"), "utf8");
    for (const s of ["Cover idea", "Pick: two", "Cost: 130 credits", "redo the cover with idea 1", "Voice", "Pick: b"]) {
      assert.ok(mdText.includes(s), `decisions.md lacks ${s}`);
      assert.ok(html.includes(s.replace(/"/g, "&quot;")), `the page lacks ${s}`);
    }
    assert.ok(html.includes("2 decisions"));
  } finally { cleanup(dir); }
});

test("the story page carries story.md's content: escaped logline, paragraphs, prompt, status and open facts", () => {
  const html = storyPage(story);
  assertFromTemplate(html, "story");
  assert.ok(html.includes("A &lt;widget&gt; saves the day.") && !html.includes("<widget>"), "logline not escaped");
  assert.ok(html.includes("<p>First paragraph.</p>\n<p>Second paragraph.</p>"), "story paragraphs lost");
  assert.ok(html.includes('<pre id="pr">Write a script for the OnCue story &quot;The demo&quot;.</pre>'), "script prompt not taken from story.md");
  assert.ok(html.includes('<span class="st">Approved 2026-12-18</span>') && html.includes("Approved on 2026-12-18: ready to script."), "approval not shown");
  assert.ok(html.includes("<mark>Your fact</mark> the price"), "open fact not marked");
  assert.ok(html.includes('<a href="https://example.com/widgets">'), "fact source not linked");
  assert.ok(!storyPage(story.replace(/## Open questions[\s\S]*/, "")).includes("Open questions"), "an empty Open questions section was kept");
});

test("the story page shows Visual notes and the series, and the fallback prompt mentions them", () => {
  const notes = "\n## Visual notes\nArt style: line-art\n\n- **The desk at dawn**: kind `picture`, source generated. Prompt: a volunteer at an empty desk.\n";
  const withNotes = story.replace("title: The demo", "title: The demo\nseries: Built on Cue\nseries_guide: projects/demo/series/built-on-cue.md").replace("## Who it's for", `${notes.trim()}\n\n## Who it's for`);
  const html = storyPage(withNotes);
  assertFromTemplate(html, "story");
  assert.ok(html.includes('id="visuals"') && html.includes("<strong>The desk at dawn</strong>") && html.includes("<code>picture</code>"), "visual notes not rendered");
  assert.ok(html.includes("Built on Cue &middot; problem-and-fix"), "series not in the kicker");
  assert.ok(!storyPage(story).includes('id="visuals"'), "an empty Visual notes section was shown");
  const fallback = storyPage(withNotes.replace(/## Script prompt[\s\S]*?(?=## )/, ""));
  assert.ok(fallback.includes("Series: Built on Cue, guide projects/demo/series/built-on-cue.md: follow it.") && fallback.includes("Visual notes as suggested scene kinds"), "fallback prompt lacks the series or the visual notes");
});

test("Visual notes carry the Story's hash, and an edited story shows them as out of date", async () => {
  const { storyHash, visualsState } = await import("../../plugins/oncue/skills/story/scripts/page.mjs");
  const hash = storyHash("First paragraph.\n\nSecond paragraph.");
  const withNotes = (h) => story.replace("## Who it's for", `## Visual notes\nStory hash: ${h}\n\n- **A moment**: kind \`card\`, source none.\n\n## Who it's for`);
  assert.equal(visualsState(withNotes(hash)).state, "fresh");
  assert.equal(storyHash("First   paragraph.\nSecond paragraph."), storyHash("First paragraph. Second paragraph."), "reflowing changed the hash");
  const edited = withNotes(hash).replace("Second paragraph.", "A new second paragraph.");
  assert.equal(visualsState(edited).state, "stale");
  assert.ok(storyPage(edited).includes("<mark>Out of date</mark>") && !storyPage(withNotes(hash)).includes("Out of date"), "stale notice wrong");
  assert.equal(visualsState(story).state, "none");
});

test("the review page keeps the engine's beat content: frames, times and cue words", () => {
  const dir = folder();
  try {
    assert.equal(run("preview/scripts/review.mjs", [dir]).status, 0);
    const html = readFileSync(join(dir, "build", "stills", "index.html"), "utf8"), mdText = readFileSync(join(dir, "review.md"), "utf8");
    assert.ok(html.includes('src="frame-4.08s.png"') && html.includes('src="frame-9.38s.png"'), "frames not referenced");
    assert.ok(html.includes("0:04.2-0:09.5"), "time range missing");
    assert.ok(html.includes('<strong class="cue">Hello</strong>') && html.includes("<li>Hello at 0:01.2</li>"), "heard cue word not marked");
    assert.ok(html.includes("<li>missing: not in this line, spaced evenly</li>"), "an unheard cue word was not flagged");
    assert.ok(html.includes("&lt;b&gt;there&lt;/b&gt;") && !html.includes("<b>there</b>"), "narration not escaped");
    assert.ok(mdText.includes("**Hello**") && mdText.includes("![Beat 1, hook](build/stills/frame-4.08s.png)"), "review.md lacks the beat");
  } finally { cleanup(dir); }
});

test("the review script refuses a folder whose frames or timeline are missing", () => {
  const dir = folder();
  try {
    rmSync(join(dir, "build", "stills", frames[1] ?? ""));
    assert.equal(run("preview/scripts/review.mjs", [dir]).status, 1);
    rmSync(join(dir, "build", "timeline.json"));
    assert.equal(run("preview/scripts/review.mjs", [dir]).status, 1);
    assert.equal(run("preview/scripts/review.mjs", []).status, 2);
  } finally { cleanup(dir); }
});

test("a # inside a front matter value is kept, as the record always kept it", () => {
  const html = storyPage(story.replace("title: The demo", "title: Top #5 tips"));
  assert.ok(html.includes("<title>Top #5 tips</title>") && html.includes("<h1>Top #5 tips</h1>"), "title cut at #");
});

test("a story.md written before the Script prompt section still gets its prompt, built from its settings", () => {
  const old = story.replace(/## Script prompt\n```text\n[^`]*```\n\n/, "").replace("approved: 2026-12-18", "approved: 2026-12-18\nstory_url: https://claude.ai/x");
  const html = storyPage(old, "projects/p/videos/001-s-demo/story.md");
  const prompt = html.match(/<pre id="pr">([\s\S]*?)<\/pre>/)?.[1] ?? "";
  for (const s of ["Write a script for the OnCue story &quot;The demo&quot;.", "Story page: https://claude.ai/x", "Story file: projects/p/videos/001-s-demo/story.md", "Story status: approved on 2026-12-18", "(problem-and-fix)", "45-second vertical Short (1080x1920), tone calm, purpose inform"])
    assert.ok(prompt.includes(s), `derived prompt lacks ${s}`);
  const promo = storyPage(old.replace("purpose: inform", "purpose: promote").replace("status: approved", "status: in-review").replace("approved: 2026-12-18\n", ""));
  assert.ok(promo.includes("still in review: approve this story before scripting"), "promo in review must not be scriptable");
});

test("decide keeps the entry and reports, never throws, when the page cannot be rebuilt", () => {
  const dir = folder();
  try {
    rmSync(join(dir, "build"), { recursive: true });
    writeFileSync(join(dir, "build"), "a file where the build folder should be");
    let page;
    assert.doesNotThrow(() => { page = decide(dir, { fork: "Name", options: ["a", "b", "c"], pick: "a", reason: "r" }); });
    assert.equal(page, null);
    assert.ok(readFileSync(join(dir, "decisions.md"), "utf8").includes("Pick: a"));
  } finally { cleanup(dir); }
});

test("front matter comments in the story-format style are dropped, so settings read as saved", () => {
  const commented = story.replace("status: approved", "status: approved        # draft | in-review | approved").replace("format: s", "format: p # widescreen").replace("target_seconds: 45", "target_seconds: 45     # seconds");
  const html = storyPage(commented.replace(/## Script prompt\n```text\n[^`]*```\n\n/, ""));
  assert.ok(html.includes('<span class="st">Approved 2026-12-18</span>'), "a commented status was not read as approved");
  assert.ok(html.includes("45-second widescreen video (1920x1080)"), "a commented format or length leaked into the prompt");
});

test("an empty section stays empty instead of swallowing the next heading", () => {
  const html = storyPage(story.replace("A <widget> saves the day.\n", "").replace(/(## Script prompt\n)```text\n[^`]*```\n/, "$1"));
  assert.ok(html.includes('<p class="log">Not recorded</p>'), "empty logline took the next section");
  assert.ok(html.includes("Story status: approved on 2026-12-18"), "empty Script prompt did not fall back to the derived prompt");
  assert.ok(html.includes("<p>First paragraph.</p>"), "story lost");
});

test("the critique page is built from critique.md with the template: each finding a checkbox with its fields", () => {
  const dir = mkdtempSync(join(tmpdir(), "oncue-critique-page-"));
  try {
    writeFileSync(join(dir, "critique.md"), [
      "# Critique: Hand it over", "",
      "2026-12-18 · short.mp4, 1:32 · 1 finding (0 high, 1 medium, 0 low)", "",
      "Music and sound effects were judged from measurements, not by ear.", "",
      "## Story", "", "No findings.", "",
      "## Pictures", "",
      "- [ ] **1. The headline reads \"Handitover.\" <b>** · Medium · 0:06 (beat 1)",
      "  - Why it matters: it is the title.",
      "  - Redo line: `In /videos/008, use the OnCue effects skill to fix beat 1`", "",
    ].join("\n"));
    const html = readFileSync(writePage("critique", dir), "utf8");
    assertFromTemplate(html, "build/critique.html");
    assert.match(html, /<title>Critique: Hand it over<\/title>/);
    assert.match(html, /<h3>\u2610 1\. The headline reads &quot;Handitover\.&quot; &lt;b&gt; · Medium · 0:06 \(beat 1\)<\/h3>/, "the finding is a checkbox heading, escaped, without the Markdown stars");
    assert.match(html, /<li>Why it matters: it is the title\.<\/li>/);
    assert.match(html, /<li>Redo line: <code>In \/videos\/008, use the OnCue effects skill to fix beat 1<\/code><\/li>/);
    assert.match(html, /<h2 id="story">Story<\/h2>\n<p>No findings\.<\/p>/);
    assert.ok(html.includes("not by ear"), "the intro says what was not judged by ear");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("page.mjs builds the critique page from the command line", () => {
  const dir = mkdtempSync(join(tmpdir(), "oncue-critique-cli-"));
  try {
    writeFileSync(join(dir, "critique.md"), "# Critique: X\n\n## Story\n\nNo findings.\n");
    const r = spawnSync(process.execPath, [fileURLToPath(new URL("../../plugins/oncue/skills/story/scripts/page.mjs", import.meta.url)), "critique", dir], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(dir, "build", "critique.html")));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
