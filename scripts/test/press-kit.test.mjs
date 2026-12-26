// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../../plugins/oncue/skills/press-kit/scripts/presskit.mjs", import.meta.url));
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");

/** @param {Record<string, string | Buffer>} files */
function folder(files) {
  const dir = mkdtempSync(join(tmpdir(), "press-kit-"));
  for (const [p, body] of Object.entries(files)) { mkdirSync(join(dir, p, ".."), { recursive: true }); writeFileSync(join(dir, p), body); }
  return dir;
}
const short = (w, h) => JSON.stringify({ format: { width: w, height: h }, lines: [] });
const story = `---\ntitle: Nine minutes to spare\nseries: Built on Cue\nstatus: approved\n---\n\n# Nine minutes to spare\n\n## Logline\nA volunteer finds the back button.\n\n## Story\nProse.\n\n## Social post\nThe desk ran smoother today.\n[YOUR FACT] the opening hours\n\n## Facts used\n- a fact. Source: README\n`;
const kit = "# Press kit\n\n## Synopsis\nA short synopsis for readers.\n[YOUR FACT] the launch date\n\n## How it was made\nMade with OnCue in an afternoon.\n";
const run = (/** @type {string[]} */ args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

/** Every file under dir, as relative paths. @param {string} dir @returns {string[]} */
const files = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name).slice(dir.length + 1).replaceAll("\\", "/")).sort();

test("build writes the media-kit folder, no zip, and leaves internal files and open facts out", () => {
  const dir = folder({
    "short.json": short(1080, 1920), "story.md": story, "press-kit.md": kit,
    "cover/cover-9x16.png": PNG, "cover/cover-16x9.png": PNG,
    "build/timeline.json": JSON.stringify({ scenes: [{ start: 0, end: 2 }, { start: 2, end: 5 }] }),
    "build/stills/frame-1.88s.png": PNG, "build/stills/frame-4.88s.png": PNG, "build/stills/frame-9.99s.png": PNG,
    "publish/copy.md": "# Post kit\n\nApproved: 2026-12-20\n", "publish/blog.md": "# Two buttons, two jobs\n\nA post body.\n",
    "music.json": JSON.stringify({ credit: "Music: \"Track\" by Someone, CC BY 4.0" }),
    "publish/log.json": JSON.stringify({ posts: [{ platform: "youtube", url: "https://youtu.be/abc", visibility: "public", date: "2026-12-20" }, { platform: "instagram", url: "https://instagram.com/p/x", visibility: "unlisted", date: "2026-12-20" }] }),
    "NOTES.md": "# Notes\nSECRET-NOTE internal take 3\n", "critique.md": "SECRET-CRITIQUE pacing is off\n",
  });
  try {
    const r = run(["build", dir]);
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    assert.equal(out.folder, join(dir, "media-kit"));
    assert.deepEqual(out.missing, ["channel link for YouTube"]);
    const kitDir = join(dir, "media-kit");
    assert.deepEqual(files(kitDir), ["blog.md", "covers/cover-16x9.png", "covers/cover-9x16.png", "credits.txt", "index.html", "press-kit.md", "social-post.txt", "stills/frame-1.88s.png", "stills/frame-4.88s.png", "synopsis.txt"]);
    const html = readFileSync(join(kitDir, "index.html"), "utf8");
    for (const s of ["Nine minutes to spare", "A volunteer finds the back button.", "A short synopsis for readers.", "https://youtu.be/abc", 'src="covers/cover-16x9.png"', 'src="stills/frame-4.88s.png"', "Two buttons, two jobs", "CC BY 4.0", "Built on Cue", "Copy post"]) assert.ok(html.includes(s), `page lacks ${s}`);
    const text = files(kitDir).filter((f) => !f.endsWith(".png")).map((f) => readFileSync(join(kitDir, f), "utf8")).join("\n");
    for (const s of ["SECRET", "YOUR FACT", "instagram.com", "launch date", "frame-9.99s"]) assert.ok(!text.includes(s), `kit leaks ${s}`);
    assert.ok(readFileSync(join(kitDir, "synopsis.txt"), "utf8").includes("A short synopsis"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("no zip is written anywhere", () => {
  const dir = folder({ "short.json": short(1920, 1080), "story.md": story, "press-kit.md": kit });
  try {
    const out = JSON.parse(run(["build", dir]).stdout);
    assert.equal(out.zip, undefined);
    assert.deepEqual(files(dir).filter((f) => f.endsWith(".zip")), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a rebuild removes files the kit no longer includes and touches nothing outside media-kit", () => {
  const dir = folder({
    "short.json": short(1920, 1080), "story.md": story, "press-kit.md": kit, "cover/cover-16x9.png": PNG,
    "build/timeline.json": JSON.stringify({ scenes: [{ start: 0, end: 2 }] }), "build/stills/frame-1.88s.png": PNG,
    "publish/copy.md": "Approved: 2026-12-20\n", "publish/blog.md": "# Post\n", "keep.txt": "mine",
  });
  try {
    run(["build", dir]);
    assert.ok(existsSync(join(dir, "media-kit/blog.md")) && existsSync(join(dir, "media-kit/stills/frame-1.88s.png")));
    rmSync(join(dir, "publish/blog.md"));
    writeFileSync(join(dir, "build/timeline.json"), JSON.stringify({ scenes: [{ start: 0, end: 4 }] }));
    writeFileSync(join(dir, "build/stills/frame-3.88s.png"), PNG);
    run(["build", dir]);
    assert.deepEqual(files(join(dir, "media-kit")).filter((f) => f === "blog.md" || f.startsWith("stills/")), ["stills/frame-3.88s.png"]);
    assert.equal(readFileSync(join(dir, "keep.txt"), "utf8"), "mine");
    assert.ok(existsSync(join(dir, "build/stills/frame-1.88s.png")));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

/** A project with videos/<video>, an optional onair.json, and the given posts. @param {object[]} posts @param {object} [onair] */
function project(posts, onair) {
  const root = folder({
    "videos/001-a/short.json": short(1080, 1920), "videos/001-a/story.md": story, "videos/001-a/press-kit.md": kit,
    "videos/001-a/publish/log.json": JSON.stringify({ posts }),
    ...(onair ? { "onair.json": JSON.stringify(onair) } : {}),
  });
  const r = run(["build", join(root, "videos/001-a")]);
  assert.equal(r.status, 0, r.stderr);
  const md = readFileSync(join(root, "videos/001-a/media-kit/press-kit.md"), "utf8"), html = readFileSync(join(root, "videos/001-a/media-kit/index.html"), "utf8");
  rmSync(root, { recursive: true, force: true });
  return { out: JSON.parse(r.stdout), md, html };
}
const yt = { platform: "youtube", url: "https://youtube.com/shorts/pub1", visibility: "public", date: "2026-12-20" };

test("where to watch and follow: a public post with a known channel links both", () => {
  const { out, md, html } = project([yt, { platform: "tiktok", url: "https://tiktok.com/@me/video/1", visibility: "public", date: "2026-12-20" }], { youtube: { channel: "Built on cue", handle: "@BuiltOnCue" }, tiktok: { url: "https://www.tiktok.com/@me" } });
  assert.match(md, /## Where to watch and follow/);
  for (const s of ["[YouTube](https://youtube.com/shorts/pub1)", "[TikTok](https://tiktok.com/@me/video/1)", "(https://youtube.com/@BuiltOnCue)", "(https://www.tiktok.com/@me)"]) assert.ok(md.includes(s), `press-kit.md lacks ${s}`);
  for (const s of ['href="https://youtube.com/shorts/pub1"', 'href="https://youtube.com/@BuiltOnCue"', 'href="https://www.tiktok.com/@me"']) assert.ok(html.includes(s), `page lacks ${s}`);
  assert.deepEqual(out.missing.filter((/** @type {string} */ m) => m.startsWith("channel")), []);
});

test("a link with parentheses or an ampersand stays whole in press-kit.md and the page", () => {
  const { md, html } = project([{ ...yt, url: "https://example.com/a_(b)?x=1&y=2" }], { youtube: { handle: "@BuiltOnCue" } });
  assert.ok(md.includes("[YouTube](https://example.com/a_%28b%29?x=1&y=2)"), md);
  assert.ok(html.includes('href="https://example.com/a_%28b%29?x=1&amp;y=2"'), "page link is cut short");
});

test("a YouTube handle with non-ASCII letters links, encoded; a handle with a space is never guessed", () => {
  const good = project([yt], { youtube: { handle: "@café·tv" } });
  assert.ok(good.md.includes("(https://youtube.com/@caf%C3%A9%C2%B7tv)"), good.md);
  assert.ok(!good.out.missing.includes("channel link for YouTube"));
  const bad = project([yt], { youtube: { handle: "@two words" } });
  assert.ok(!bad.md.includes("youtube.com/@"));
  assert.ok(bad.out.missing.includes("channel link for YouTube"));
});

test("an unlisted post never appears, nor its channel, and the section is left out", () => {
  const { out, md, html } = project([{ ...yt, url: "https://youtube.com/shorts/UNLISTED", visibility: "unlisted" }], { youtube: { channel: "Built on cue", handle: "@BuiltOnCue" } });
  for (const t of [md, html]) {
    assert.ok(!t.includes("UNLISTED"), "unlisted post link leaked");
    assert.ok(!t.includes("@BuiltOnCue"), "channel of an unlisted-only post leaked");
    assert.ok(!t.includes("Where to watch and follow") && !t.includes("Not recorded"));
  }
  assert.ok(!out.missing.some((/** @type {string} */ m) => m.startsWith("channel")));
});

test("with no onair.json the post links stay and the missing channel is named, never guessed", () => {
  const { out, md } = project([yt]);
  assert.ok(md.includes("[YouTube](https://youtube.com/shorts/pub1)"));
  assert.ok(!/youtube\.com\/@/.test(md));
  assert.ok(out.missing.includes("channel link for YouTube"));
});

test("missing pieces are named, not invented; covers reports what a Short or a widescreen video lacks", () => {
  const dir = folder({ "short.json": short(1080, 1920), "story.md": story.replace(/## Social post[\s\S]*?(?=## Facts)/, ""), "press-kit.md": kit, "cover/cover-9x16.png": PNG });
  try {
    const out = JSON.parse(run(["build", dir]).stdout);
    assert.deepEqual(out.missing, ["cover 16:9", "stills (build/stills)", "a public video link (publish/log.json or --video-url)", "social post (story.md)", "blog post (draft it with OnAir's prepare skill)"]);
    assert.ok(!readFileSync(join(out.folder, "index.html"), "utf8").includes("Not recorded"));
    const c = run(["covers", dir]);
    assert.equal(c.status, 3);
    assert.deepEqual(JSON.parse(c.stdout).missing, ["16:9"]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const wide = folder({ "short.json": short(1920, 1080), "cover/cover-16x9.png": PNG });
  try { assert.equal(run(["covers", wide]).status, 0); } finally { rmSync(wide, { recursive: true, force: true }); }
});

test("build refuses without a story or a synopsis", () => {
  const dir = folder({ "short.json": short(1080, 1920), "story.md": story });
  try {
    const r = run(["build", dir]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /press-kit\.md: not found/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("scrub drops whole lines with comment markers or open facts, nested or not", async () => {
  const { scrub } = await import("../../plugins/oncue/skills/press-kit/scripts/presskit.mjs");
  for (const t of ["a <!<!-- x -->-- b --> c", "a <!-- <!-- x --> b --> c", "<!---->x<!--", "x --!> y"]) {
    const out = scrub(`keep\n${t}`);
    assert.equal(out, "keep", t);
  }
  assert.equal(scrub("keep\n[your fact] drop\nkeep too"), "keep\nkeep too");
});
