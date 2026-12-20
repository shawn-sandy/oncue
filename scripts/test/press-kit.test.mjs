// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

test("build writes the page, pictures and zip, and leaves internal files and open facts out", () => {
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
    assert.deepEqual(out.missing, []);
    const html = readFileSync(out.page, "utf8");
    for (const s of ["Nine minutes to spare", "A volunteer finds the back button.", "A short synopsis for readers.", "https://youtu.be/abc", "cover-16x9.png", "frame-4.88s.png", "Two buttons, two jobs", "CC BY 4.0", "Built on Cue", "Copy post"]) assert.ok(html.includes(s), `page lacks ${s}`);
    for (const s of ["SECRET", "YOUR FACT", "instagram.com", "launch date", "frame-9.99s"]) assert.ok(!html.includes(s), `page leaks ${s}`);
    assert.ok(existsSync(join(dir, "build/press-kit/cover-9x16.png")));
    const listing = execFileSync("python3", ["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print('\\n'.join(z.namelist()));print(z.read('synopsis.txt').decode())", out.zip], { encoding: "utf8" });
    for (const s of ["covers/cover-9x16.png", "covers/cover-16x9.png", "stills/frame-1.88s.png", "blog.md", "social-post.txt", "credits.txt", "press-kit.md", "A short synopsis"]) assert.ok(listing.includes(s), `zip lacks ${s}`);
    assert.ok(!listing.includes("YOUR FACT") && !listing.includes("SECRET") && !listing.includes("frame-9.99s"), "stale or internal content in the zip");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("missing pieces are named, not invented; covers reports what a Short or a widescreen video lacks", () => {
  const dir = folder({ "short.json": short(1080, 1920), "story.md": story.replace(/## Social post[\s\S]*?(?=## Facts)/, ""), "press-kit.md": kit, "cover/cover-9x16.png": PNG });
  try {
    const out = JSON.parse(run(["build", dir]).stdout);
    assert.deepEqual(out.missing, ["cover 16:9", "stills (build/stills)", "a public video link (publish/log.json or --video-url)", "social post (story.md)", "blog post (draft it with OnAir's prepare skill)"]);
    assert.ok(!readFileSync(out.page, "utf8").includes("Not recorded"));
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
