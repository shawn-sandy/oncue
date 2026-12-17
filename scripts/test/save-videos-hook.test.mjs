// @ts-check
/** Run the Stop hook that saves finished videos, against disposable folders. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const hook = fileURLToPath(new URL("../../plugins/oncue/skills/animate-short/scripts/save-videos-hook.mjs", import.meta.url));
const { worthSaving } = await import(pathToFileURL(hook).href);

/** @param {(dir: string, dest: string, run: (input: object | string, env?: object, script?: string) => import("node:child_process").SpawnSyncReturns<string>) => void} fn */
function inTemp(fn) {
  const dir = mkdtempSync(join(tmpdir(), "oncue-save-hook-"));
  const dest = join(dir, "library");
  try {
    const run = (/** @type {object | string} */ input, env = {}, script = hook) => spawnSync(process.execPath, [script], {
      input: typeof input === "string" ? input : JSON.stringify(input),
      encoding: "utf8",
      // Settle 0: these files were all just written, and the hook waits for a render to settle.
      env: { ...process.env, ONCUE_VIDEOS: dest, CLAUDE_PLUGIN_DATA: dir, ONCUE_SAVE_SETTLE_MS: "0", ...env },
    });
    fn(dir, dest, run);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** A git checkout (a .git folder is all the check looks for) with a finished video in it. */
function repoWithVideo(/** @type {string} */ dir) {
  const repo = join(dir, "repo");
  mkdirSync(join(repo, ".git"), { recursive: true });
  const video = join(repo, "projects/p/videos/001-s-a");
  mkdirSync(video, { recursive: true });
  writeFileSync(join(video, "short.json"), "{}");
  writeFileSync(join(video, "short.mp4"), "final");
  return repo;
}

test("worthSaving: no .mp4 outside skipped folders means nothing to save", () => inTemp((dir) => {
  const repo = join(dir, "repo");
  mkdirSync(join(repo, ".git"), { recursive: true });
  mkdirSync(join(repo, "node_modules/x"), { recursive: true });
  writeFileSync(join(repo, "node_modules/x/demo.mp4"), "x");
  mkdirSync(join(repo, "v/build"), { recursive: true });
  writeFileSync(join(repo, "v/build/short.mp4"), "x");
  writeFileSync(join(repo, "README.md"), "x");
  assert.equal(worthSaving(repo), false);
  writeFileSync(join(repo, "v/short.mp4"), "x");
  assert.equal(worthSaving(repo), true);
}));

test("worthSaving: never outside a git checkout, and never the home folder", () => inTemp((dir) => {
  const loose = join(dir, "loose");
  mkdirSync(loose);
  writeFileSync(join(loose, "short.mp4"), "x");
  assert.equal(worthSaving(loose), false);
  assert.equal(worthSaving(join(dir, "missing")), false);
}));

test("a session in the home folder never sweeps it, even when home is a checkout", () => inTemp((dir, dest) => {
  const repo = repoWithVideo(dir);
  const r = spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ cwd: repo }), encoding: "utf8",
    env: { ...process.env, HOME: repo, USERPROFILE: repo, ONCUE_VIDEOS: dest, CLAUDE_PLUGIN_DATA: dir, ONCUE_SAVE_SETTLE_MS: "0" },
  });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
  assert.ok(!existsSync(dest), "nothing should be saved");
}));

test("worthSaving: a subfolder of a checkout counts", () => inTemp((dir) => {
  const repo = repoWithVideo(dir);
  assert.equal(worthSaving(join(repo, "projects")), true);
}));

test("the hook copies a finished video and reports one line per saved video", () => inTemp((dir, dest, run) => {
  const repo = repoWithVideo(dir);
  const r = run({ cwd: repo, hook_event_name: "Stop" });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(dest, "p/001-s-a/short.mp4"), "utf8"), "final");
  const { systemMessage } = JSON.parse(r.stdout);
  assert.equal(systemMessage.split("\n").length, 1);
  assert.match(systemMessage, /p[\\/]001-s-a[\\/]short\.mp4/);
}));

test("the hook is silent when there is nothing new to save", () => inTemp((dir, dest, run) => {
  const repo = repoWithVideo(dir);
  run({ cwd: repo });
  const again = run({ cwd: repo });
  assert.equal(again.status, 0);
  assert.equal(again.stdout, "");
  assert.equal(again.stderr, "");
  const empty = join(dir, "empty");
  mkdirSync(join(empty, ".git"), { recursive: true });
  const none = run({ cwd: empty });
  assert.equal(none.stdout + none.stderr, "");
  assert.equal(none.status, 0);
}));

test("an .mp4 that is not a finished render is not an error", () => inTemp((dir, dest, run) => {
  const repo = join(dir, "repo");
  mkdirSync(join(repo, ".git"), { recursive: true });
  writeFileSync(join(repo, "clip.mp4"), "x");
  const r = run({ cwd: repo });
  assert.equal(r.status, 0);
  assert.equal(r.stdout + r.stderr, "");
  assert.ok(!existsSync(join(dir, "save-videos.log")), "nothing to log");
}));

test("bad input or a library that cannot be read exits 0, says nothing and logs the error", () => inTemp((dir, dest, run) => {
  const bad = run("not json");
  assert.equal(bad.status, 0);
  assert.equal(bad.stdout, "");
  const repo = repoWithVideo(dir);
  writeFileSync(dest, "a file where the library folder should be");
  const r = run({ cwd: repo });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
  assert.match(readFileSync(join(dir, "save-videos.log"), "utf8"), /failed|ENOTDIR|EEXIST/);
}));

test("the hook still runs when launched through a symlinked folder", { skip: process.platform === "win32" }, () => inTemp((dir, dest, run) => {
  const repo = repoWithVideo(dir);
  const link = join(dir, "linked-scripts");
  symlinkSync(dirname(hook), link);
  const r = run({ cwd: repo }, {}, join(link, "save-videos-hook.mjs"));
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(dest, "p/001-s-a/short.mp4")), "the video should be saved");
}));

test("an unchanged render is not swept again on the next turn; a changed one is", () => inTemp((dir, dest, run) => {
  const repo = repoWithVideo(dir);
  run({ cwd: repo });
  rmSync(dest, { recursive: true });
  const again = run({ cwd: repo });
  assert.equal(again.stdout, "");
  assert.ok(!existsSync(dest), "an unchanged render should not be swept again");
  const render = join(repo, "projects/p/videos/001-s-a/short.mp4");
  writeFileSync(render, "a new render");
  utimesSync(render, new Date(), new Date(Date.now() + 5000));
  const changed = run({ cwd: repo });
  assert.match(JSON.parse(changed.stdout).systemMessage, /saved/);
}));

test("a sweep stuck on a lock is stopped, logged, and the turn goes on", () => inTemp((dir, dest, run) => {
  const repo = repoWithVideo(dir);
  mkdirSync(join(dest, "p/001-s-a/.lock"), { recursive: true });
  const started = Date.now();
  const r = run({ cwd: repo }, { ONCUE_SAVE_TIMEOUT_MS: "500" });
  assert.ok(Date.now() - started < 10_000, "the hook should give up on its own");
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
  assert.match(readFileSync(join(dir, "save-videos.log"), "utf8"), /timed out|ETIMEDOUT|SIGTERM/);
  const next = Date.now();
  run({ cwd: repo }, { ONCUE_SAVE_TIMEOUT_MS: "5000" });
  assert.ok(Date.now() - next < 3000, "the next turn should not wait on the same lock again");
}));

test("a home folder that is a git checkout does not make its subfolders checkouts", () => inTemp((dir, dest) => {
  const home = join(dir, "home");
  mkdirSync(join(home, ".git"), { recursive: true });
  const video = join(home, "Downloads/v");
  mkdirSync(video, { recursive: true });
  writeFileSync(join(video, "short.json"), "{}");
  writeFileSync(join(video, "short.mp4"), "x");
  const r = spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ cwd: join(home, "Downloads") }), encoding: "utf8",
    env: { ...process.env, HOME: home, USERPROFILE: home, ONCUE_VIDEOS: dest, CLAUDE_PLUGIN_DATA: dir, ONCUE_SAVE_SETTLE_MS: "0" },
  });
  assert.equal(r.status, 0);
  assert.ok(!existsSync(dest), "nothing should be saved");
}));

test("a render still being written is not saved until it has settled", () => inTemp((dir, dest, run) => {
  const repo = repoWithVideo(dir);
  const settle = { ONCUE_SAVE_SETTLE_MS: "60000" };
  const writing = run({ cwd: repo }, settle);
  assert.equal(writing.status, 0);
  assert.equal(writing.stdout, "");
  assert.ok(!existsSync(dest), "a render written seconds ago may be unfinished");
  const render = join(repo, "projects/p/videos/001-s-a/short.mp4");
  const before = new Date(Date.now() - 120_000);
  utimesSync(render, before, before);
  const done = run({ cwd: repo }, settle);
  assert.match(JSON.parse(done.stdout).systemMessage, /saved/);
}));

test("a cover made after the video was saved starts a sweep", () => inTemp((dir, dest, run) => {
  const repo = repoWithVideo(dir);
  run({ cwd: repo });
  const cover = join(repo, "projects/p/videos/001-s-a/cover");
  mkdirSync(cover);
  writeFileSync(join(cover, "cover-9x16.png"), "tall");
  const r = run({ cwd: repo });
  assert.match(r.stdout, /cover-9x16\.png/);
  assert.ok(existsSync(join(dest, "p/001-s-a/cover-9x16.png")));
}));

test("an approved post kit or a recorded post starts a sweep", () => inTemp((dir, dest, run) => {
  const repo = repoWithVideo(dir);
  run({ cwd: repo });
  const publish = join(repo, "projects/p/videos/001-s-a/publish");
  mkdirSync(publish);
  writeFileSync(join(publish, "log.json"), '{"posts":[]}');
  assert.equal(run({ cwd: repo }).status, 0);
  assert.ok(existsSync(join(dest, "p/001-s-a/publish/log.json")));
}));

test("renders layout: a cover added to scripts/<name>/cover after the render was saved starts a sweep", () => inTemp((dir, dest, run) => {
  const repo = join(dir, "repo");
  mkdirSync(join(repo, ".git"), { recursive: true });
  mkdirSync(join(repo, "projects/p/renders"), { recursive: true });
  writeFileSync(join(repo, "projects/p/renders/001-s-a.mp4"), "render");
  mkdirSync(join(repo, "projects/p/scripts/001-s-a/cover"), { recursive: true });
  writeFileSync(join(repo, "projects/p/scripts/001-s-a/short.json"), "{}");
  run({ cwd: repo });
  writeFileSync(join(repo, "projects/p/scripts/001-s-a/cover/cover-9x16.png"), "tall");
  const r = run({ cwd: repo });
  assert.match(r.stdout, /001-s-a-cover-9x16\.png/);
  assert.ok(existsSync(join(dest, "repo/p/001-s-a/001-s-a-cover-9x16.png")));
}));
