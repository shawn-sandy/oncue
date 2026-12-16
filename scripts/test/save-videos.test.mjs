// @ts-check
/** Run the save-videos script against disposable folders. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../plugins/oncue/skills/animate-short/scripts/save-videos.mjs", import.meta.url));

/** @param {(src: string, dest: string, run: (target: string) => import("node:child_process").SpawnSyncReturns<string>) => void} fn */
function inTemp(fn) {
  const dir = mkdtempSync(join(tmpdir(), "oncue-save-videos-"));
  const src = join(dir, "src"), dest = join(dir, "dest");
  mkdirSync(src);
  try {
    fn(src, dest, (target) => spawnSync(process.execPath, [script, target], { encoding: "utf8", env: { ...process.env, ONCUE_VIDEOS: dest } }));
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
  assert.deepEqual(readdirSync(join(dest, "p/001-s-a")), ["short.mp4"]);
}));

test("a new render keeps the earlier saved copy beside it", () => inTemp((src, dest, run) => {
  const v = join(src, "projects/p/videos/001-s-a");
  makeVideo(v, "take one");
  run(src);
  writeFileSync(join(v, "short.mp4"), "take two, longer");
  const r = run(src);
  assert.equal(r.status, 0, r.stderr);
  const files = readdirSync(join(dest, "p/001-s-a")).sort();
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
const contents = (dir) => readdirSync(dir).sort().map((f) => readFileSync(join(dir, f), "utf8"));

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
  assert.deepEqual(readdirSync(join(dest, "p/001-s-a")), ["short.mp4"]);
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
      return new Promise((done) => spawn(process.execPath, [script, src], { env: { ...process.env, ONCUE_VIDEOS: dest }, stdio: "ignore" }).on("exit", done));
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
