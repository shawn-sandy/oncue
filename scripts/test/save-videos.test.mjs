// @ts-check
/** Run the save-videos script against disposable folders. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../plugins/oncue/skills/animate-short/scripts/save-videos.mjs", import.meta.url));

/** run passes --copy; dry runs the script with no flag.
 * @param {(src: string, dest: string, run: (target: string) => import("node:child_process").SpawnSyncReturns<string>, dry: (target: string) => import("node:child_process").SpawnSyncReturns<string>) => void} fn */
function inTemp(fn) {
  const dir = mkdtempSync(join(tmpdir(), "oncue-save-videos-"));
  const src = join(dir, "src"), dest = join(dir, "dest");
  mkdirSync(src);
  try {
    const go = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8", env: { ...process.env, ONCUE_VIDEOS: dest } });
    fn(src, dest, (target) => go(target, "--copy"), (target) => go(target));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** @param {string} folder @param {string} [video] */
function makeVideo(folder, video = "final") {
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "short.json"), "{}");
  if (video) writeFileSync(join(folder, "short.mp4"), video);
}

test("saves a project video under its project and video names", () => inTemp((src, dest, run) => {
  makeVideo(join(src, "projects/gleaner/videos/001-s-intro"));
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(dest, "gleaner/001-s-intro/short.mp4"), "utf8"), "final");
}));

test("an ad hoc folder outside git is saved under its parent folder's name", () => inTemp((src, dest, run) => {
  makeVideo(join(src, "docs/videos/launch"));
  assert.equal(run(join(src, "docs/videos/launch")).status, 0);
  assert.ok(existsSync(join(dest, "videos/launch/short.mp4")));
}));

test("saves only the final short.mp4, never previews in build/ or node_modules", () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v, "");
  makeVideo(join(v, "build"), "preview");
  makeVideo(join(src, "node_modules/x/projects/p/videos/002-s-b"));
  assert.equal(run(src).status, 1);
  assert.ok(!existsSync(dest), "nothing should be saved");
}));

test("a second run of an unchanged video copies nothing", () => inTemp((src, dest, run) => {
  makeVideo(join(src, "projects/p/videos/001-s-a"));
  run(src);
  const r = run(src);
  assert.match(r.stdout, /already saved/);
  assert.deepEqual(readdirSync(join(dest, "p/001-s-a")).sort(), ["short.json", "short.mp4", "video.md"]);
}));

test("a new render keeps the earlier saved copy beside it", () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v, "take one");
  run(src);
  writeFileSync(join(v, "short.mp4"), "take two, longer");
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  const files = readdirSync(join(dest, "p/001-s-a")).filter((f) => f.endsWith(".mp4")).sort();
  assert.equal(files.length, 2);
  assert.equal(readFileSync(join(dest, "p/001-s-a/short.mp4"), "utf8"), "take two, longer");
  const old = files.find((f) => f !== "short.mp4") ?? "";
  assert.match(old, /^short-\d{8}-\d{6}\.mp4$/);
  assert.equal(readFileSync(join(dest, "p/001-s-a", old), "utf8"), "take one");
}));

test("a target with no final video says so and exits 1", () => inTemp((src, _dest, run) => {
  const r = run(src);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no short\.mp4/);
}));

/** Read every file in a library video folder, by name. @param {string} dir */
const contents = (dir) => readdirSync(dir).filter((f) => f.endsWith(".mp4")).sort().map((f) => readFileSync(join(dir, f), "utf8"));

test("same-named videos saved in one run are all kept, the newest render as short.mp4", () => inTemp((src, dest, run) => {
  ["a", "b", "c"].forEach((w, i) => {
    makeVideo(join(src, w, "projects/p/videos/launch"), `render-${w}`);
    const t = new Date(Date.UTC(2026, 0, 1, 0, 0, i));
    utimesSync(join(src, w, "projects/p/videos/launch/short.mp4"), t, t);
  });
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  const dir = join(dest, "p/launch");
  assert.deepEqual(contents(dir).sort(), ["render-a", "render-b", "render-c"]);
  assert.equal(readFileSync(join(dir, "short.mp4"), "utf8"), "render-c");
}));

test("an older render saved later never replaces the newer saved one", () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v, "new");
  run(src);
  writeFileSync(join(v, "short.mp4"), "older take");
  const old = new Date(Date.UTC(2020, 0, 1));
  utimesSync(join(v, "short.mp4"), old, old);
  assert.equal(run(src).status, 0);
  assert.equal(readFileSync(join(dest, "p/001-s-a/short.mp4"), "utf8"), "new");
  assert.deepEqual(contents(join(dest, "p/001-s-a")).sort(), ["new", "older take"]);
}));

test("an identical video with a newer timestamp is not copied again", () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v, "same");
  run(src);
  const later = new Date(Date.now() + 60_000);
  utimesSync(join(v, "short.mp4"), later, later);
  assert.match(run(src).stdout, /already saved/);
  assert.deepEqual(readdirSync(join(dest, "p/001-s-a")).sort(), ["short.json", "short.mp4", "video.md"]);
}));

test("an unreadable folder is skipped and the rest are still saved", { skip: process.platform === "win32" || process.getuid?.() === 0 }, () => inTemp((src, dest, run) => {
  makeVideo(join(src, "projects/p/videos/001-s-a"));
  const locked = join(src, "locked");
  mkdirSync(locked);
  chmodSync(locked, 0);
  try {
    const r = run(src);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(dest, "p/001-s-a/short.mp4")));
  } finally { chmodSync(locked, 0o755); }
}));

test("a missing target says so and exits 1", () => inTemp((src, _dest, run) => {
  const r = run(join(src, "nope"));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no such folder/);
}));

test("in a git repository, a video is saved by its path in the repository", () => inTemp((src, dest, run) => {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  makeVideo(join(src, "a/launch"), "first");
  makeVideo(join(src, "b/launch"), "second");
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(dest, "src/a/launch/short.mp4"), "utf8"), "first");
  assert.equal(readFileSync(join(dest, "src/b/launch/short.mp4"), "utf8"), "second");
}));

test("library folder names are at most 40 characters and stay unique", () => inTemp((src, dest, run) => {
  const long = "a-very-long-video-folder-name-that-goes-on-and-on";
  makeVideo(join(src, "projects/p/videos", `${long}-one`), "one");
  makeVideo(join(src, "projects/p/videos", `${long}-two`), "two");
  makeVideo(join(src, "projects/p/videos/001-s-short"), "short");
  assert.equal(run(src).status, 0);
  const names = readdirSync(join(dest, "p")).sort();
  assert.equal(names.length, 3);
  assert.ok(names.includes("001-s-short"), "short names are kept as they are");
  for (const n of names) assert.ok(n.length <= 40, `${n} is ${n.length} characters`);
  assert.deepEqual(names.map((n) => readFileSync(join(dest, "p", n, "short.mp4"), "utf8")).sort(), ["one", "short", "two"]);
}));

test("saves running at the same time into one library folder lose nothing", async () => {
  const dir = mkdtempSync(join(tmpdir(), "oncue-save-videos-"));
  try {
    const dest = join(dir, "dest");
    const runs = Array.from({ length: 8 }, (_, i) => {
      const src = join(dir, `w${i}`);
      makeVideo(join(src, "projects/p/videos/launch"), `render-${i}`);
      return new Promise((done) => spawn(process.execPath, [script, src, "--copy"], { env: { ...process.env, ONCUE_VIDEOS: dest }, stdio: "ignore" }).on("exit", done));
    });
    assert.deepEqual(await Promise.all(runs), Array(8).fill(0));
    const out = join(dest, "p/launch");
    assert.deepEqual(contents(out).sort(), Array.from({ length: 8 }, (_, i) => `render-${i}`).sort());
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a folder that fails to save is reported and the rest are still saved", { skip: process.platform === "win32" || process.getuid?.() === 0 }, () => inTemp((src, dest, run) => {
  makeVideo(join(src, "projects/p/videos/001-s-a"), "unreadable");
  makeVideo(join(src, "projects/p/videos/002-s-b"), "fine");
  chmodSync(join(src, "projects/p/videos/001-s-a/short.mp4"), 0);
  const r = run(src);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /failed .*001-s-a/);
  assert.equal(readFileSync(join(dest, "p/002-s-b/short.mp4"), "utf8"), "fine");
}));

/** @param {string} path @param {string} body */
const put = (path, body) => { mkdirSync(join(path, ".."), { recursive: true }); writeFileSync(path, body); };
/** Every file under dir, relative and sorted. @param {string} dir @returns {string[]} */
const tree = (dir) => !existsSync(dir) ? [] : readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile()).map((d) => join(d.parentPath, d.name).slice(dir.length + 1).replaceAll("\\", "/")).sort();

test("saves projects/<project>/renders/<name>.mp4 into its own folder, <repo>/<project>/<name>/<name>.mp4", () => inTemp((src, dest, run) => {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  put(join(src, "projects/gleaner/renders/001-s-what.mp4"), "gleaner-001");
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(tree(dest), ["src/gleaner/001-s-what/001-s-what.mp4"]);
}));

test("saves <folder>/<folder>.mp4 as <repo>/<path in repo>/<folder>.mp4", () => inTemp((src, dest, run) => {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  put(join(src, "video/promo-deck/promo-deck.mp4"), "deck");
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(tree(dest), ["src/video/promo-deck/promo-deck.mp4"]);
}));

test("the new layouts skip build/, previous/, node_modules/, previews, silent and clean renders", () => inTemp((src, dest, run) => {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  put(join(src, "projects/p/renders/001-s-keep.mp4"), "keep");
  put(join(src, "projects/p/renders/preview-1.mp4"), "preview");
  put(join(src, "projects/p/renders/short-silent.mp4"), "silent");
  put(join(src, "projects/p/renders/clean.mp4"), "clean");
  put(join(src, "projects/p/renders/build/x.mp4"), "build");
  put(join(src, "clean/clean.mp4"), "clean folder");
  put(join(src, "deck/build/build.mp4"), "build folder");
  put(join(src, "deck/previous/previous.mp4"), "previous folder");
  put(join(src, "node_modules/pkg/pkg.mp4"), "dependency");
  put(join(src, "loose/other.mp4"), "not a finished layout");
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(tree(dest), ["src/p/001-s-keep/001-s-keep.mp4"]);
}));

test("a dry run prints a table and copies nothing", () => inTemp((src, dest, _run, dry) => {
  put(join(src, "projects/p/renders/001-s-a.mp4"), "a");
  makeVideo(join(src, "projects/p/videos/002-s-b"), "b");
  const r = dry(src);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^copy\s+.*001-s-a\.mp4/m);
  assert.match(r.stdout, /^copy\s+.*002-s-b[\\/]short\.mp4/m);
  assert.match(r.stdout, /2 to copy/);
  assert.ok(!existsSync(dest), "nothing should be copied");
}));

test("--copy copies, then a dry run has nothing left to copy", () => inTemp((src, dest, run, dry) => {
  put(join(src, "projects/p/renders/001-s-a.mp4"), "a");
  assert.equal(run(src).status, 0);
  assert.deepEqual(tree(dest), ["src/p/001-s-a/001-s-a.mp4"]);
  const again = dry(src);
  assert.match(again.stdout, /^0 to copy/m);
  assert.match(again.stdout, /^in library\s/m);
}));

test("a video saved anywhere in the library already is not copied again", () => inTemp((src, dest, run) => {
  put(join(dest, "elsewhere/old-name.mp4"), "same bytes");
  put(join(src, "projects/p/renders/001-s-a.mp4"), "same bytes");
  makeVideo(join(src, "projects/p/videos/002-s-b"), "same bytes");
  assert.equal(run(src).status, 0);
  assert.deepEqual(tree(dest), ["elsewhere/old-name.mp4"]);
}));

test("short.mp4 counts in the renders and folder-named layouts without a short.json", () => inTemp((src, dest, run) => {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  put(join(src, "projects/p/renders/short.mp4"), "renders short");
  put(join(src, "clips/short/short.mp4"), "folder short");
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(tree(dest), ["src/clips/short/short.mp4", "src/p/short/short.mp4"]);
}));

test("an unreadable render or library file of the same size does not stop the rest", { skip: process.platform === "win32" || process.getuid?.() === 0 }, () => inTemp((src, dest, run) => {
  put(join(src, "projects/p/renders/001-s-a.mp4"), "aaaa");
  put(join(src, "projects/p/renders/002-s-b.mp4"), "bbbb");
  put(join(dest, "other/locked.mp4"), "cccc");
  chmodSync(join(src, "projects/p/renders/001-s-a.mp4"), 0);
  chmodSync(join(dest, "other/locked.mp4"), 0);
  try {
    const r = run(src);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /failed .*001-s-a/);
    assert.equal(readFileSync(join(dest, "src/p/002-s-b/002-s-b.mp4"), "utf8"), "bbbb");
  } finally { chmodSync(join(dest, "other/locked.mp4"), 0o644); }
}));

/** A project video with a cover rendered beside it and its links in NOTES.md and story.md. @param {string} src */
function videoWithCover(src) {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v);
  writeFileSync(join(v, "short.json"), JSON.stringify({ title: "Why: \"plans\" matter" }));
  mkdirSync(join(v, "cover"));
  writeFileSync(join(v, "cover/cover-9x16.png"), "tall");
  writeFileSync(join(v, "cover/cover-16x9.png"), "wide");
  writeFileSync(join(v, "NOTES.md"), "- Review page URL: https://claude.ai/review-1\n- [ ] Story: `story.md` approved. Story URL: ______\nProduction record: build/production.md\n");
  writeFileSync(join(v, "story.md"), "---\nstory_url: https://claude.ai/story-1\n---\n");
  return v;
}

test("a video's covers are saved beside it with a video.md of its files and links", () => inTemp((src, dest, run) => {
  const v = videoWithCover(src);
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  const out = join(dest, "p/001-s-a");
  assert.equal(readFileSync(join(out, "cover-9x16.png"), "utf8"), "tall");
  assert.equal(readFileSync(join(out, "cover-16x9.png"), "utf8"), "wide");
  const md = readFileSync(join(out, "video.md"), "utf8");
  assert.match(md, /^title: "Why: \\"plans\\" matter"$/m);
  assert.match(md, /^video: "short\.mp4"$/m);
  assert.match(md, /^ {2}- "cover-16x9\.png"$/m);
  assert.match(md, /^ {2}- "cover-9x16\.png"$/m);
  assert.match(md, /^story_url: "https:\/\/claude\.ai\/story-1"$/m);
  assert.match(md, /^review_url: "https:\/\/claude\.ai\/review-1"$/m);
  assert.match(md, /^production_record: "build\/production\.md"$/m);
  assert.ok(md.includes(`source: ${JSON.stringify(v)}`));
}));

test("a cover made after the video was saved is saved on the next run", () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v);
  run(src);
  assert.doesNotMatch(readFileSync(join(dest, "p/001-s-a/video.md"), "utf8"), /covers:/);
  mkdirSync(join(v, "cover"));
  writeFileSync(join(v, "cover/cover-9x16.png"), "tall");
  const r = run(src);
  assert.match(r.stdout, /^saved: .*cover-9x16\.png$/m);
  assert.doesNotMatch(r.stdout, /^saved: .*short\.mp4$/m);
  assert.equal(readFileSync(join(dest, "p/001-s-a/cover-9x16.png"), "utf8"), "tall");
  assert.match(readFileSync(join(dest, "p/001-s-a/video.md"), "utf8"), /^ {2}- "cover-9x16\.png"$/m);
}));

test("a changed cover keeps the earlier saved copy beside it, and an unchanged one is not copied again", () => inTemp((src, dest, run) => {
  const v = videoWithCover(src);
  run(src);
  writeFileSync(join(v, "cover/cover-9x16.png"), "tall v2");
  const r = run(src);
  assert.doesNotMatch(r.stdout, /^saved: .*cover-16x9\.png/m);
  const out = join(dest, "p/001-s-a");
  assert.equal(readFileSync(join(out, "cover-9x16.png"), "utf8"), "tall v2");
  const kept = readdirSync(out).filter((n) => /^cover-9x16-\d{8}-\d{6}\.png$/.test(n));
  assert.equal(kept.length, 1);
  assert.equal(readFileSync(join(out, /** @type {string} */ (kept[0])), "utf8"), "tall");
}));

test("a dry run lists covers and writes nothing", () => inTemp((src, dest, _run, dry) => {
  videoWithCover(src);
  const r = dry(src);
  assert.match(r.stdout, /^copy +.*cover[\\/]cover-9x16\.png +p[\\/]001-s-a[\\/]cover-9x16\.png$/m);
  assert.ok(!existsSync(dest));
}));

test("a symlinked cover is not followed", { skip: process.platform === "win32" }, () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v);
  mkdirSync(join(v, "cover"));
  writeFileSync(join(src, "secret.txt"), "secret");
  symlinkSync(join(src, "secret.txt"), join(v, "cover/cover-9x16.png"));
  assert.equal(run(src).status, 0);
  assert.ok(!existsSync(join(dest, "p/001-s-a/cover-9x16.png")));
}));

test("a symlinked cover folder is not followed", { skip: process.platform === "win32" }, () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v);
  mkdirSync(join(src, "elsewhere"));
  writeFileSync(join(src, "elsewhere/cover-9x16.png"), "secret");
  symlinkSync(join(src, "elsewhere"), join(v, "cover"));
  assert.equal(run(src).status, 0);
  assert.ok(!existsSync(join(dest, "p/001-s-a/cover-9x16.png")));
}));

test("video.md describes the render kept as short.mp4, not the last one swept", () => inTemp((src, dest, run) => {
  const newer = join(src, "a/projects/p/videos/001-s-a"), older = join(src, "z/projects/p/videos/001-s-a");
  makeVideo(newer, "new render");
  makeVideo(older, "old render");
  writeFileSync(join(newer, "short.json"), JSON.stringify({ title: "New" }));
  writeFileSync(join(older, "short.json"), JSON.stringify({ title: "Old" }));
  const past = new Date(Date.now() - 3_600_000);
  utimesSync(join(older, "short.mp4"), past, past);
  assert.equal(run(src).status, 0);
  assert.equal(readFileSync(join(dest, "p/001-s-a/short.mp4"), "utf8"), "new render");
  const md = readFileSync(join(dest, "p/001-s-a/video.md"), "utf8");
  assert.match(md, /^title: "New"$/m);
  assert.ok(md.includes(`source: ${JSON.stringify(newer)}`));
}));

test("a video's publish inputs and post kit are saved with it, and a post recorded only in the library is kept", () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v);
  mkdirSync(join(v, "publish"));
  mkdirSync(join(v, "build"));
  const files = { "words.json": '{"words":[]}', "music.json": "{}", "research.md": "# R", "story.md": "# S", "build/timeline.json": '{"lead":0.5}', "publish/copy.md": "Approved: 2026-12-16", "publish/captions.srt": "1", "publish/checks.json": "{}" };
  for (const [f, body] of Object.entries(files)) writeFileSync(join(v, f), body);
  writeFileSync(join(v, "build/frame-001.png"), "x");
  const yt = { platform: "youtube", url: "https://youtu.be/a", visibility: "unlisted", date: "2026-12-16" };
  writeFileSync(join(v, "publish/log.json"), JSON.stringify({ posts: [yt] }));
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^copied: .*publish[\\/]log\.json$/m);
  const out = join(dest, "p/001-s-a");
  for (const [f, body] of Object.entries(files)) assert.equal(readFileSync(join(out, f), "utf8"), body, f);
  assert.equal(readFileSync(join(out, "short.json"), "utf8"), "{}");
  assert.ok(!existsSync(join(out, "build/frame-001.png")), "only the timeline is an input");
  assert.deepEqual(JSON.parse(readFileSync(join(out, "publish/log.json"), "utf8")).posts, [yt]);

  // Posted to Instagram from the library; then the source's own log changes.
  const ig = { platform: "instagram", url: "https://www.instagram.com/reel/C1/", visibility: "public", date: "2026-12-16" };
  writeFileSync(join(out, "publish/log.json"), JSON.stringify({ posts: [yt, ig] }));
  const ytPublic = { ...yt, visibility: "public" };
  writeFileSync(join(v, "publish/log.json"), JSON.stringify({ posts: [ytPublic] }));
  writeFileSync(join(v, "publish/copy.md"), "Approved: no");
  assert.equal(run(src).status, 0);
  assert.deepEqual(JSON.parse(readFileSync(join(out, "publish/log.json"), "utf8")).posts, [ytPublic, ig]);
  assert.equal(readFileSync(join(out, "publish/copy.md"), "utf8"), "Approved: no");

  writeFileSync(join(out, "publish/log.json"), "not json");
  const damaged = run(src);
  assert.equal(damaged.status, 1);
  assert.match(damaged.stderr, /log\.json/);
  assert.equal(readFileSync(join(out, "publish/log.json"), "utf8"), "not json", "a damaged library log is left for a person to read");
}));

test("a symlinked publish input is not followed", { skip: process.platform === "win32" }, () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v);
  writeFileSync(join(src, "secret.txt"), "secret");
  symlinkSync(join(src, "secret.txt"), join(v, "research.md"));
  assert.equal(run(src).status, 0);
  assert.ok(!existsSync(join(dest, "p/001-s-a/research.md")));
}));

test("a newer render replaces the inputs of the older one, but never the library's publish log", () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v, "old render");
  mkdirSync(join(v, "publish"));
  writeFileSync(join(v, "words.json"), "old words");
  writeFileSync(join(v, "publish/copy.md"), "Approved: 2026-12-16");
  const yt = { platform: "youtube", url: "https://youtu.be/a", visibility: "unlisted", date: "2026-12-16" };
  writeFileSync(join(v, "publish/log.json"), JSON.stringify({ posts: [yt] }));
  assert.equal(run(src).status, 0);
  rmSync(join(v, "words.json"));
  rmSync(join(v, "publish"), { recursive: true });
  writeFileSync(join(v, "short.mp4"), "new render");
  assert.equal(run(src).status, 0);
  const out = join(dest, "p/001-s-a");
  assert.equal(readFileSync(join(out, "short.mp4"), "utf8"), "new render");
  assert.ok(!existsSync(join(out, "words.json")), "old word timings would caption the new render wrongly");
  assert.ok(!existsSync(join(out, "publish/copy.md")), "copy approved for the old render must not stay");
  assert.deepEqual(JSON.parse(readFileSync(join(out, "publish/log.json"), "utf8")).posts, [yt]);
}));

test("a symlinked publish/ or build/ folder is not followed", { skip: process.platform === "win32" }, () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v);
  mkdirSync(join(src, "elsewhere"));
  writeFileSync(join(src, "elsewhere/copy.md"), "secret");
  writeFileSync(join(src, "elsewhere/timeline.json"), "secret");
  symlinkSync(join(src, "elsewhere"), join(v, "publish"));
  symlinkSync(join(src, "elsewhere"), join(v, "build"));
  assert.equal(run(src).status, 0);
  assert.ok(!existsSync(join(dest, "p/001-s-a/publish")));
  assert.ok(!existsSync(join(dest, "p/001-s-a/build")));
}));

test("a publish input that cannot be read keeps the library's copy and is reported", { skip: process.platform === "win32" || process.getuid?.() === 0 }, () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v);
  writeFileSync(join(v, "research.md"), "# R");
  assert.equal(run(src).status, 0);
  chmodSync(join(v, "research.md"), 0o000);
  try {
    const r = run(src);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /research\.md/);
    assert.equal(readFileSync(join(dest, "p/001-s-a/research.md"), "utf8"), "# R");
  } finally { chmodSync(join(v, "research.md"), 0o644); }
}));

/** A git repo laid out as projects/demo/renders/001-s-x.mp4 with its source in projects/demo/scripts/001-s-x/. @param {string} src */
function renderWithScripts(src) {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  put(join(src, "projects/demo/renders/001-s-x.mp4"), "render x");
  const s = join(src, "projects/demo/scripts/001-s-x");
  put(join(s, "short.json"), JSON.stringify({ title: "Saved on stop" }));
  put(join(s, "cover/cover-9x16.png"), "tall x");
  return s;
}

test("renders layout: a dry run lists the cover from scripts/<name>/cover", () => inTemp((src, dest, _run, dry) => {
  renderWithScripts(src);
  const r = dry(src);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^copy +projects[\\/]demo[\\/]scripts[\\/]001-s-x[\\/]cover[\\/]cover-9x16\.png +src[\\/]demo[\\/]001-s-x[\\/]001-s-x-cover-9x16\.png$/m);
  assert.ok(!existsSync(dest));
}));

test("renders layout: --copy saves the cover as <name>-cover-<format>.png beside the render, with <name>.md", () => inTemp((src, dest, run) => {
  const s = renderWithScripts(src);
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(tree(dest), ["src/demo/001-s-x/001-s-x-cover-9x16.png", "src/demo/001-s-x/001-s-x.md", "src/demo/001-s-x/001-s-x.mp4"]);
  assert.equal(readFileSync(join(dest, "src/demo/001-s-x/001-s-x-cover-9x16.png"), "utf8"), "tall x");
  const md = readFileSync(join(dest, "src/demo/001-s-x/001-s-x.md"), "utf8");
  assert.match(md, /^title: "Saved on stop"$/m);
  assert.match(md, /^video: "001-s-x\.mp4"$/m);
  assert.match(md, /^ {2}- "001-s-x-cover-9x16\.png"$/m);
  assert.ok(md.includes(`source: ${JSON.stringify(s)}`));
}));

test("renders layout: a render already saved in the old flat folder keeps getting its cover and index there", () => inTemp((src, dest, run) => {
  renderWithScripts(src);
  put(join(dest, "src/demo/001-s-x.mp4"), "render x");
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(tree(dest), ["src/demo/001-s-x-cover-9x16.png", "src/demo/001-s-x.md", "src/demo/001-s-x.mp4"]);
  assert.equal(readFileSync(join(dest, "src/demo/001-s-x-cover-9x16.png"), "utf8"), "tall x");
}));

test("renders layout: a second run copies nothing", () => inTemp((src, dest, run) => {
  renderWithScripts(src);
  run(src);
  const before = tree(dest);
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /^saved:/m);
  assert.match(r.stdout, /^0 to copy/m);
  assert.deepEqual(tree(dest), before);
}));

test("renders layout: a cover made after the render was saved is saved on the next run", () => inTemp((src, dest, run) => {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  put(join(src, "projects/demo/renders/001-s-x.mp4"), "render x");
  put(join(src, "projects/demo/scripts/001-s-x/short.json"), "{}");
  run(src);
  put(join(src, "projects/demo/scripts/001-s-x/cover/cover-16x9.png"), "wide x");
  const r = run(src);
  assert.match(r.stdout, /^saved: .*001-s-x-cover-16x9\.png$/m);
  assert.equal(readFileSync(join(dest, "src/demo/001-s-x/001-s-x-cover-16x9.png"), "utf8"), "wide x");
}));

test("renders layout: an existing file at the cover's destination is never overwritten", () => inTemp((src, dest, run) => {
  renderWithScripts(src);
  put(join(dest, "src/demo/001-s-x/001-s-x-cover-9x16.png"), "already there");
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  const pngs = tree(join(dest, "src/demo")).filter((f) => f.endsWith(".png"));
  assert.deepEqual(pngs.map((f) => readFileSync(join(dest, "src/demo", f), "utf8")).sort(), ["already there", "tall x"]);
}));

test("renders layout: without scripts/<name>/short.json only the render is saved", () => inTemp((src, dest, run) => {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  put(join(src, "projects/demo/renders/001-s-x.mp4"), "render x");
  put(join(src, "projects/demo/scripts/001-s-x/cover/cover-9x16.png"), "no spec beside it");
  assert.equal(run(src).status, 0);
  assert.deepEqual(tree(dest), ["src/demo/001-s-x/001-s-x.mp4"]);
}));

test("renders layout: a symlinked cover folder is not followed", { skip: process.platform === "win32" }, () => inTemp((src, dest, run) => {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  put(join(src, "projects/demo/renders/001-s-x.mp4"), "render x");
  put(join(src, "projects/demo/scripts/001-s-x/short.json"), "{}");
  put(join(src, "outside/cover-9x16.png"), "secret");
  symlinkSync(join(src, "outside"), join(src, "projects/demo/scripts/001-s-x/cover"));
  assert.equal(run(src).status, 0);
  assert.deepEqual(tree(dest).filter((f) => f.endsWith(".png")), []);
}));

test("renders layout: two renders with byte-identical covers each get their own cover", () => inTemp((src, dest, run) => {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  for (const n of ["001-s-a", "002-s-b"]) {
    put(join(src, `projects/demo/renders/${n}.mp4`), `render ${n}`);
    put(join(src, `projects/demo/scripts/${n}/short.json`), "{}");
    put(join(src, `projects/demo/scripts/${n}/cover/cover-9x16.png`), "same template");
  }
  assert.equal(run(src).status, 0);
  const files = tree(join(dest, "src/demo"));
  assert.ok(files.includes("001-s-a/001-s-a-cover-9x16.png"), files.join());
  assert.ok(files.includes("002-s-b/002-s-b-cover-9x16.png"), files.join());
}));

test("renders layout: a render named short gets short.md, not video.md", () => inTemp((src, dest, run) => {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  put(join(src, "projects/demo/renders/short.mp4"), "render short");
  put(join(src, "projects/demo/scripts/short/short.json"), "{}");
  assert.equal(run(src).status, 0);
  assert.deepEqual(tree(dest), ["src/demo/short/short.md", "src/demo/short/short.mp4"]);
}));

for (const link of ["scripts", "scripts/001-s-x"]) {
  test(`renders layout: a symlinked ${link} folder is not followed`, { skip: process.platform === "win32" }, () => inTemp((src, dest, run) => {
    assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
    put(join(src, "projects/demo/renders/001-s-x.mp4"), "render x");
    const outside = join(src, "outside");
    const real = link === "scripts" ? join(outside, "001-s-x") : outside;
    put(join(real, "short.json"), "{}");
    put(join(real, "cover/cover-9x16.png"), "secret");
    mkdirSync(join(src, "projects/demo", link, ".."), { recursive: true });
    symlinkSync(outside, join(src, "projects/demo", link));
    assert.equal(run(src).status, 0);
    assert.deepEqual(tree(dest), ["src/demo/001-s-x/001-s-x.mp4"]);
  }));
}

// A colon cannot be in a Windows file name, and the colon is what this test is about.
test("renders layout: file names in the index front matter are quoted", { skip: process.platform === "win32" }, () => inTemp((src, dest, run) => {
  assert.equal(spawnSync("git", ["init", "-q", src]).status, 0);
  put(join(src, "projects/demo/renders/demo #1: x.mp4"), "render");
  put(join(src, "projects/demo/scripts/demo #1: x/short.json"), "{}");
  put(join(src, "projects/demo/scripts/demo #1: x/cover/cover-9x16.png"), "tall");
  assert.equal(run(src).status, 0);
  const md = readFileSync(join(dest, "src/demo/demo #1: x/demo #1: x.md"), "utf8");
  assert.match(md, /^video: "demo #1: x\.mp4"$/m);
  assert.match(md, /^ {2}- "demo #1: x-cover-9x16\.png"$/m);
}));

test("--since keeps only renders changed at or after it, wherever it sits among the arguments", () => {
  const dir = mkdtempSync(join(tmpdir(), "oncue-save-since-"));
  try {
    const src = join(dir, "src"), dest = join(dir, "dest");
    makeVideo(join(src, "new"), "new render");
    makeVideo(join(src, "old"), "old render");
    const old = new Date(Date.now() - 86_400_000);
    utimesSync(join(src, "old", "short.mp4"), old, old);
    const go = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8", env: { ...process.env, ONCUE_VIDEOS: dest } });
    const since = String(Date.now() - 3_600_000);
    const r = go("--since", since, src, "--copy");
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /saved: .*new/);
    assert.doesNotMatch(r.stdout, /old\/short\.mp4/);
    assert.equal(go(src, "--since").status, 2, "a missing value is a usage error");
    assert.equal(go(src, "--since", "soon").status, 2, "so is a value that is not a number");
    assert.equal(go(src, "--since", "").status, 2, "so is an empty value, which Number() would read as 0");
    assert.equal(go(src, "--since", " ").status, 2, "or a blank one");
    const none = go(src, "--copy", "--since", String(Date.now() + 3_600_000));
    assert.equal(none.status, 0);
    assert.equal(none.stdout + none.stderr, "", "nothing changed since then: silent");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
