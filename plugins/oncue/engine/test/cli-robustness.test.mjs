// @ts-check
/** CLI input and process failures that used to hang, crash or write junk instead of stopping with a message. */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { audioSeconds } from "../dist/assemble.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const sample = fileURLToPath(new URL("../examples/sample/", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "oncue-cli-robust-"));
after(() => rmSync(dir, { recursive: true, force: true }));

let unavailable = "";
before(async () => {
  try {
    const { chromium } = await import("playwright");
    await (await chromium.launch(process.env.ONCUE_CHROMIUM_PATH ? { executablePath: process.env.ONCUE_CHROMIUM_PATH } : {})).close();
  } catch (error) {
    unavailable = `Browser prerequisite: ${String(error).split("\n")[0]}`;
    if (process.env.ONCUE_REQUIRE_BROWSER === "1") throw new Error(unavailable, { cause: error });
  }
});

/** The sample project cut to its first beat, in a folder with the given name. @param {string} name */
function project(name) {
  const folder = join(dir, name);
  cpSync(sample, folder, { recursive: true });
  const spec = JSON.parse(readFileSync(join(folder, "short.json"), "utf8"));
  writeFileSync(join(folder, "short.json"), JSON.stringify({ ...spec, lines: spec.lines.slice(0, 1) }));
  return join(folder, "short.json");
}

/** A folder holding one executable shell script named `name`, to put in front of PATH. @param {string} name @param {string} body */
function fakeTool(name, body) {
  const bin = mkdtempSync(join(dir, "bin-"));
  writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`);
  chmodSync(join(bin, name), 0o755);
  return bin;
}

/** @param {string[]} args @param {NodeJS.ProcessEnv} [env] */
const cli = (args, env = process.env) => spawnSync(process.execPath, ["dist/cli.js", ...args], { cwd: engine, encoding: "utf8", env, timeout: 90_000 });

test("a value flag never takes the next flag as its value", () => {
  // `--shot --json` used to make "--json" the shot text and print a prompt for it.
  const run = cli(["art", project("flags"), "--shot", "--json"]);
  assert.equal(run.status, 1, run.stdout);
  assert.match(run.stderr, /--shot needs a value/);
});

test("an empty --audio or --words stops instead of rendering a silent preview", () => {
  const spec = project("empty-audio");
  const out = join(dir, "clip.mp4");
  for (const args of [["--audio", "--out", out], ["--words", "--audio", "--out", out]]) {
    const run = cli(["video", spec, ...args]);
    assert.equal(run.status, 1, run.stdout);
    assert.match(run.stderr, new RegExp(`${args[0]} needs a value`));
  }
  assert.ok(!existsSync(out), "no video should be written");
});

test("a trailing --out stops instead of writing to the current folder", () => {
  const run = cli(["deck", project("trailing-out"), "--out"]);
  assert.equal(run.status, 1, run.stdout);
  assert.match(run.stderr, /--out needs a value/);
});

test("stills --at rejects a time that is not a number, before opening a browser", () => {
  const spec = project("at");
  const run = cli(["stills", spec, "--at", "1,x"]);
  assert.equal(run.status, 1, run.stdout);
  assert.match(run.stderr, /--at/);
  assert.match(run.stderr, /"x"/);
  const stills = join(spec, "..", "build", "stills");
  assert.deepEqual(existsSync(stills) ? readdirSync(stills).filter((f) => f.includes("NaN")) : [], []);
});

test("stills --at rejects a negative time", () => {
  const run = cli(["stills", project("at-negative"), "--at", "-2"]);
  assert.equal(run.status, 1, run.stdout);
  assert.match(run.stderr, /"-2"/);
});

test("audioSeconds throws when ffprobe reports no duration", (t) => {
  if (process.platform === "win32") { t.skip("shell script stand-in"); return; }
  const bin = fakeTool("ffprobe", "echo N/A");
  const before = process.env.PATH;
  process.env.PATH = [bin, before].join(delimiter);
  t.after(() => { process.env.PATH = before; });
  assert.throws(() => audioSeconds(join(dir, "voice.mp3")), /voice\.mp3/);
});

test("a project path containing # renders stills", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  const run = cli(["stills", project("hash #1")]);
  assert.equal(run.status, 0, run.stderr);
  assert.ok(existsSync(run.stdout.trim().split("\n")[0]), run.stdout);
});

test("video stops with an error when ffmpeg exits partway, instead of hanging", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  if (process.platform === "win32") { t.skip("shell script stand-in"); return; }
  const bin = fakeTool("ffmpeg", "echo 'fake ffmpeg: bad input' >&2; exit 1");
  const run = cli(["video", project("ffmpeg-exits")], { ...process.env, PATH: [bin, process.env.PATH].join(delimiter) });
  assert.equal(run.error, undefined, "the render hung until the test timeout");
  assert.equal(run.status, 1, run.stdout);
  assert.match(run.stderr, /ffmpeg/);
});

test("video stops with an error when ffmpeg is not installed", (t) => {
  if (unavailable) { t.skip(unavailable); return; }
  if (process.platform === "win32") { t.skip("PATH stand-in"); return; }
  // Only node on PATH: ffprobe is not needed for a silent preview, and the browser comes from Playwright's cache.
  const bin = mkdtempSync(join(dir, "bin-"));
  const run = cli(["video", project("ffmpeg-missing")], { ...process.env, PATH: bin });
  assert.equal(run.error, undefined, "the render hung until the test timeout");
  assert.equal(run.status, 1, run.stdout);
  assert.match(run.stderr, /ffmpeg could not start/);
});
