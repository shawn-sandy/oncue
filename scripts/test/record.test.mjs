// @ts-check
// Run: node --test scripts/test/record.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadRecord, renderMarkdown, renderRecord } from "../../plugins/oncue/skills/record/scripts/record.mjs";

const short = {
  title: "Demo",
  format: { width: 1080, height: 1920 },
  brand: { name: "Demo", colors: { ground: "#ffffff", ink: "#000000", accent: "#c7342b", card: "#f0f0f0", muted: "#606060", rule: "#dedede" } },
  lines: [
    { vo: "Hello <script>alert(1)</script> there.", scene: { kind: "hook", headline: "Hi" } },
    { vo: "Second beat here.", scene: { kind: "list", title: "Two", items: [] } },
  ],
};

/** @param {Record<string, unknown>} files */
function project(files) {
  const root = mkdtempSync(join(tmpdir(), "prodrec-"));
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), typeof body === "string" ? body : JSON.stringify(body));
  }
  return root;
}

test("text from the video's files is escaped, never run as markup", () => {
  const html = renderRecord({ project: "p", video: "001-s-demo", short });
  assert.ok(!html.includes("<script>alert(1)</script>"), "raw script tag reached the page");
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"), "escaped text missing");
});

test("a folder with only short.json still renders, and names what is missing", () => {
  const root = project({ "videos/001-s-demo/short.json": short });
  try {
    const html = renderRecord(loadRecord(join(root, "videos/001-s-demo")));
    for (const id of ["voiceover", "sfx", "music", "prompt", "story"]) {
      assert.match(html, new RegExp(`<h2 id="${id}">[^<]+</h2>\\s*<p class="none">Not recorded</p>`), `section ${id} does not say Not recorded`);
    }
    assert.ok(!html.includes("undefined") && !html.includes("NaN"), "a missing value leaked into the page");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("beats carry their times, sounds their counts, music its credit, the prompt its text", () => {
  const root = project({
    "videos/001-s-demo/short.json": short,
    "videos/001-s-demo/prompt.md": "Make a demo video about widgets.",
    "videos/001-s-demo/foley.json": { preset: "lively", kit: { tick: { file: "foley/tick.wav", gain: -12, sound: "tick/key" } } },
    "videos/001-s-demo/build/timeline.json": { duration: 9.5, scenes: [{ start: 0, end: 4.2 }, { start: 4.2, end: 9.5 }] },
    "videos/001-s-demo/build/foley-takes.json": [{ role: "tick", beat: 2, at: 5 }, { role: "tick", beat: 2, at: 6 }],
    "videos/001-s-demo/music.json": { title: "Song", creator: "Band", credit: "Music: \"Song\" by Band, CC BY 3.0" },
  });
  try {
    const html = renderRecord(loadRecord(join(root, "videos/001-s-demo")));
    assert.ok(html.includes("0:04.2"), "second beat start time missing");
    assert.ok(html.includes("Music: &quot;Song&quot; by Band, CC BY 3.0"), "music credit missing");
    assert.ok(html.includes("Make a demo video about widgets."), "prompt missing");
    assert.match(html, /<td>tick<\/td><td>tick\/key<\/td><td>-12 dB<\/td><td>2<\/td>/, "tick row with its take count missing");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("brand colors and format sizes cannot break out into markup", () => {
  const bad = { ...short, format: { width: "<img src=x>", height: 1920 }, brand: { ...short.brand, colors: { ...short.brand.colors, ground: "red}</style><script>alert(1)</script><style>" } } };
  const html = renderRecord({ project: "p", video: "001-s-demo", short: bad });
  assert.ok(!html.includes("red}</style>"), "a brand color reached the page");
  assert.ok(!html.includes("<img src=x>"), "a format size injected an img tag");
});

test("beat times never show 60 seconds, and a scene without times shows a dash", () => {
  const html = renderRecord({ project: "p", video: "v", short, timeline: { scenes: [{ start: 0, end: 59.96 }, {}] } });
  assert.ok(html.includes("1:00.0"), "59.96 s should round to 1:00.0");
  assert.ok(!html.includes(":60.0") && !html.includes("NaN"), "bad clock output");
});

test("a beat without a scene, a lines-less short and a null sound entry do not crash", () => {
  assert.doesNotThrow(() => renderRecord({ project: "p", video: "v", short: { ...short, lines: [{ vo: "Only words." }] }, foley: { kit: { tick: null } } }));
  assert.doesNotThrow(() => renderRecord({ project: "p", video: "v", short: { title: "x" } }));
});

test("a story saved with Windows line endings keeps its logline", () => {
  const root = project({ "videos/001-s-demo/short.json": short, "videos/001-s-demo/story.md": "---\r\nshape: x\r\n---\r\n\r\n## Logline\r\n\r\nA widget saves the day.\r\n\r\n## The ask\r\n\r\nTry it.\r\n" });
  try {
    const html = renderRecord(loadRecord(join(root, "videos/001-s-demo")));
    assert.ok(html.includes('<p class="log">A widget saves the day.</p>'), "logline lost");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("malformed JSON names the file it came from", () => {
  const root = project({ "videos/001-s-demo/short.json": short, "videos/001-s-demo/foley.json": "{oops" });
  try {
    assert.throws(() => loadRecord(join(root, "videos/001-s-demo")), /foley\.json/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("links are never nested, code stays code, and a trailing period stays outside the link", () => {
  const page = (/** @type {string} */ prompt) => renderRecord({ project: "p", video: "v", short, prompt });
  assert.ok(!/<a [^>]*>[^<]*<a /.test(page("[see https://q.r](https://z.z)")), "nested anchor");
  assert.ok(page("`x https://c.d`").includes("<code>x https://c.d</code>"), "link inside code");
  assert.ok(page("end https://e.f/g.").includes('<a href="https://e.f/g">https://e.f/g</a>.'), "period swallowed");
});

test("an uppercase [X] checklist item renders as ticked", () => {
  const html = renderRecord({ project: "p", video: "v", short, notes: "# C\n- [X] Done thing\n" });
  assert.ok(html.includes("<li>&#9745; Done thing</li>"));
});

test("a sound without a level shows no bare unit", () => {
  const html = renderRecord({ project: "p", video: "v", short, foley: { kit: { tick: { sound: "tick/key" } } } });
  assert.ok(!html.includes("> dB<"));
});

test("the voice line comes from the Voice and model line in NOTES.md", () => {
  const html = renderRecord({ project: "p", video: "v", short, notes: "# N\n- Voice and model: ElevenLabs, Luke, take 1\n" });
  assert.match(html, /<h2 id="voiceover">Voiceover<\/h2>\s*<p>ElevenLabs, Luke, take 1<\/p>/);
});

test("the command writes build/production.html, and exits non-zero for a bad folder or a bare --out", () => {
  const script = fileURLToPath(new URL("../../plugins/oncue/skills/record/scripts/record.mjs", import.meta.url));
  const root = project({ "videos/001-s-demo/short.json": short });
  try {
    const dir = join(root, "videos/001-s-demo");
    const ok = spawnSync(process.execPath, [script, dir], { encoding: "utf8" });
    assert.equal(ok.status, 0, ok.stderr);
    assert.ok(existsSync(join(dir, "build", "production.html")));
    assert.ok(existsSync(join(dir, "production.md")), "the page's Markdown copy is not beside short.json");
    assert.equal(spawnSync(process.execPath, [script, join(root, "nope")], { encoding: "utf8" }).status, 1);
    assert.equal(spawnSync(process.execPath, [script, dir, "--out"], { encoding: "utf8" }).status, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the markdown record has every section, escapes table pipes and says Not recorded", () => {
  const full = renderMarkdown({
    project: "p", video: "v", short: { ...short, lines: [{ vo: "A | B", scene: { kind: "hook", headline: "Hi" } }] },
    prompt: "# Prompt\n\nMake a demo.", notes: "# N\n- [x] Voiceover: Luke, take 1\n",
    timeline: { scenes: [{ start: 0, end: 4.2 }] }, music: { title: "Song", credit: "Music: Song, CC BY" },
    foley: { preset: "calm", kit: { tick: { sound: "tick/key", gain: -12 } } },
  });
  for (const h of ["## Record", "## Prompt", "## Story", "## Beats", "## Voiceover", "## Sound effects", "## Music", "## Credits", "## Notes"]) assert.ok(full.includes(h), `${h} missing`);
  assert.ok(full.includes("A \\| B") && full.includes("0:00.0–0:04.2") && full.includes("Music: Song, CC BY") && full.includes("Make a demo."));
  assert.ok(!full.includes("undefined") && !full.includes("NaN"));
  const bare = renderMarkdown({ project: "p", video: "v", short });
  assert.ok((bare.match(/Not recorded/g) ?? []).length >= 6, "missing sections should each say Not recorded");
});

test("--format md writes production.md beside short.json; an unknown format exits 2", () => {
  const script = fileURLToPath(new URL("../../plugins/oncue/skills/record/scripts/record.mjs", import.meta.url));
  const root = project({ "videos/001-s-demo/short.json": short });
  try {
    const dir = join(root, "videos/001-s-demo");
    assert.equal(spawnSync(process.execPath, [script, dir, "--format", "md"], { encoding: "utf8" }).status, 0);
    assert.ok(existsSync(join(dir, "production.md")));
    assert.ok(!existsSync(join(dir, "build", "production.html")), "--format md built a page");
    assert.equal(spawnSync(process.execPath, [script, dir, "--format", "pdf"], { encoding: "utf8" }).status, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the voice comes from the Voice and model line, not the new-project checklist wording", () => {
  const notes = "# N\n- [ ] Voiceover: `voiceover.mp3` and `words.json` (chosen take only)\n\n## Notes\n\n- Voice and model: ElevenLabs, Luke\n";
  for (const out of [renderRecord({ project: "p", video: "v", short, notes }), renderMarkdown({ project: "p", video: "v", short, notes })]) {
    assert.ok(out.includes("Narration: ElevenLabs, Luke"), "voice missing from credits");
    assert.ok(!out.includes("chosen take only)</p>") && !out.includes("Narration: `voiceover.mp3`"), "checklist wording became the voice");
  }
  const empty = renderRecord({ project: "p", video: "v", short, notes: "- [ ] Voiceover: `voiceover.mp3` (chosen take only)\n- Voice and model:\n" });
  assert.ok(!empty.includes("Narration:"), "an empty voice line should not become a credit");
});

test("a story missing its logline or facts says Not recorded, in HTML and Markdown", () => {
  const story = "---\nshape: s\n---\n\n## The ask\n\nTry.\n";
  assert.ok(renderMarkdown({ project: "p", video: "v", short, story }).split("## Beats")[0].split("## Story")[1]?.match(/Not recorded/g)?.length === 2);
  assert.ok(renderRecord({ project: "p", video: "v", short, story }).split('id="beats"')[0].split('id="story"')[1]?.match(/Not recorded/g)?.length === 2);
});

test("story headings match only at the start of a line and at level two", () => {
  const html = renderRecord({ project: "p", video: "v", short, story: "### Logline\n\nWrong.\n\nsee ## The ask here\n\n## Logline\n\nRight.\n" });
  assert.ok(html.includes('<p class="log">Right.</p>') && !html.includes("Wrong."));
});

test("a backslash in a Markdown table cell is escaped, so it cannot swallow the pipe after it", () => {
  const md = renderMarkdown({ project: "p", video: "v", short: { ...short, lines: [{ vo: "ends with \\", scene: { kind: "hook" } }] } });
  assert.ok(md.includes("ends with \\\\ |"), "backslash was not doubled");
});

test("a story section keeps every line, in HTML and Markdown", () => {
  const story = "## Logline\n\nLine one\nline two.\n\n## Facts used\n\n- fact A\n- fact B\n- fact C\n\n## The ask\n\nTry it.\n";
  const html = renderRecord({ project: "p", video: "v", short, story }), md = renderMarkdown({ project: "p", video: "v", short, story });
  for (const out of [html, md]) for (const s of ["line two.", "fact C"]) assert.ok(out.includes(s), `${s} was cut off`);
});

test("the word count handles a bare array and skips spacing entries, like the engine's readWords", () => {
  const words = [{ text: "a", start: 0 }, { text: " ", type: "spacing", start: 0.1 }, { text: "b", type: "word", start: 0.2 }];
  for (const w of [words, { words }]) {
    const d = { project: "p", video: "v", short, voiceSeconds: 5, words: w };
    for (const out of [renderRecord(d), renderMarkdown(d)]) assert.ok(out.includes("5.0 s, 2 words"), "wrong word count");
  }
});

test("the director's decisions are listed fork by fork, or named as not recorded", () => {
  const decisions = "# Decisions\n\nEvery creative choice.\n\n## Story shape\n\n- Options: explainer; problem and fix; quiet win\n- Pick: problem and fix\n- Reason: The idea is a fix.\n- Cost: free\n\n## Cover idea\n\n- Options: a; b; c\n- Pick: b\n- Reason: Clearest subject.\n- Cost: 130 credits\n";
  const withLog = project({ "videos/001-s-demo/short.json": short, "videos/001-s-demo/decisions.md": decisions });
  const without = project({ "videos/001-s-demo/short.json": short });
  try {
    const d = loadRecord(join(withLog, "videos/001-s-demo"));
    const html = renderRecord(d), mdText = renderMarkdown(d);
    assert.match(html, /<a href="#decisions">Decisions<\/a>/);
    assert.match(html, /<h2 id="decisions">Decisions<\/h2>\s*<p>Every creative choice\.<\/p>\s*<h3>Story shape<\/h3>/);
    assert.match(html, /<li>Cost: 130 credits<\/li>/);
    assert.match(mdText, /## Decisions\n\nEvery creative choice\.\n\n## Story shape/);
    const bare = loadRecord(join(without, "videos/001-s-demo"));
    assert.match(renderRecord(bare), /<h2 id="decisions">Decisions<\/h2>\s*<p class="none">Not recorded<\/p>/);
    assert.match(renderMarkdown(bare), /## Decisions\n\nNot recorded/);
  } finally {
    rmSync(withLog, { recursive: true, force: true });
    rmSync(without, { recursive: true, force: true });
  }
});

test("the ElevenLabs steps say to save the voice in NOTES.md, in a form the record can read", () => {
  const skill = readFileSync(new URL("../../plugins/oncue/skills/voiceover/SKILL.md", import.meta.url), "utf8");
  // The Kokoro section has its own step, so look only at the steps after it.
  const steps = skill.slice(skill.indexOf("## 1. Get the script"));
  const line = steps.match(/`(Voice and model: ElevenLabs [^`]+)`/)?.[1];
  assert.ok(line, "no Voice and model line in the ElevenLabs steps");
  assert.match(line, /voice_id/);
  assert.match(renderRecord({ project: "p", video: "v", short, notes: `# N\n- ${line}\n` }), /<h2 id="voiceover">Voiceover<\/h2>\s*<p>ElevenLabs /);
});
