// @ts-check
/**
 * The generated presenter (`host` in short.json): validation, the overlay graph, and a real still and frame drawn by
 * ffmpeg with a stand-in clip. Host beats show the clip full frame, broll beats a round bubble, other beats nothing,
 * and the clip is drawn only in a voiced render whose recording matches it.
 */
import { spawnSync } from "node:child_process";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { bubbleBox, enableFor, hostFilter, hostSkipReason } = require("../dist/host.js");
const { hostStill } = require("../dist/capture.js");
const { loadSpec } = require("../dist/spec.js");

const tmp = mkdtempSync(join(tmpdir(), "oncue-host-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const missing = ["ffmpeg", "ffprobe"].filter((bin) => spawnSync(bin, ["-version"]).error);
const skip = missing.length ? `${missing.join(" and ")} not installed, so drawing is unverified on this machine` : false;

const tl = { lead: 0.3, scenes: [{ start: 0, end: 4, cues: {} }, { start: 4, end: 8, cues: {} }, { start: 8, end: 10, cues: {} }] };
const size = { width: 1080, height: 1920 };
/** @param {Partial<import("../dist/host.js").HostOverlay>} over */
const overlay = (over = {}) => ({ clip: "host.mp4", clipSize: { width: 720, height: 1280 }, clipSeconds: 9.7, roles: ["host", "broll", undefined], bubble: /** @type {const} */ ("top-right"), accent: "#0b6070", ...over });

test("no host, or no roles, keeps the plain graph", () => {
  assert.equal(hostFilter(null, tl, size, 30, 1), "[0:v]format=yuv420p[v]");
  assert.equal(hostFilter(overlay({ roles: [undefined, undefined, undefined] }), tl, size, 30, 1), "[0:v]format=yuv420p[v]");
});

test("host beats get the full frame and broll beats the bubble, each only during its beat", () => {
  assert.equal(enableFor(["host", "broll", undefined], tl, "host"), "between(t,0.000,4.000)");
  assert.equal(enableFor(["host", "broll", "host"], tl, "host"), "between(t,0.000,4.000)+between(t,8.000,10.000)");
  const g = hostFilter(overlay(), tl, size, 30, 2);
  assert.match(g, /^\[2:v\]setpts=PTS-STARTPTS\+0\.300\/TB/, "the clip is delayed by the lead, so it lines up with the voice");
  assert.match(g, /tpad=stop_mode=clone/, "the last frame is held through the tail");
  assert.match(g, /overlay=0:0:enable='between\(t,0\.000,4\.000\)'/);
  assert.match(g, /enable='between\(t,4\.000,8\.000\)'/);
  assert.match(g, /\[v2\]format=yuv420p\[v\]$/);
  assert.doesNotMatch(hostFilter(overlay({ bubble: "none" }), tl, size, 30, 2), /bubble/);
});

test("the bubble sits in a top corner, clear of the edge, at an even size", () => {
  const r = bubbleBox(size, "top-right"), l = bubbleBox(size, "top-left");
  assert.equal(r.d % 2, 0);
  assert.ok(r.x + r.d + r.ring <= size.width && r.y > 0);
  assert.ok(l.x < r.x && l.y === r.y);
});

test("the host is drawn only in a voiced render that matches the clip", () => {
  const clip = join(tmp, "host.mp4"), vo = join(tmp, "voiceover.mp3");
  writeFileSync(clip, "clip");
  writeFileSync(vo, "take one");
  assert.match(String(hostSkipReason(clip, null)), /voiced render/);
  assert.equal(hostSkipReason(clip, vo), null);
  writeFileSync(join(tmp, "host-clip.json"), JSON.stringify({ voiceover: createHash("sha256").update("take one").digest("hex") }));
  assert.equal(hostSkipReason(clip, vo), null);
  writeFileSync(vo, "take two");
  assert.match(String(hostSkipReason(clip, vo)), /different voiceover/);
});

test("short.json checks the host clip and each role", () => {
  const sample = new URL("../examples/sample/", import.meta.url);
  const dir = mkdtempSync(join(tmp, "spec-"));
  copyFileSync(new URL("logo.png", sample), join(dir, "logo.png"));
  const spec = JSON.parse(readFileSync(new URL("short.json", sample), "utf8"));
  const file = join(dir, "short.json");
  /** @param {object} s */
  const load = (s) => { writeFileSync(file, JSON.stringify(s)); return loadSpec(file); };
  assert.throws(() => load({ ...spec, host: { clip: "host.mp4" } }), /host\.clip: file not found/);
  writeFileSync(join(dir, "host.mp4"), "clip");
  assert.throws(() => load({ ...spec, host: { clip: "host.gif" } }), /MP4, MOV or WebM/);
  assert.throws(() => load({ ...spec, host: { clip: "host.mp4", bubble: "middle" } }), /host\.bubble/);
  const roled = { ...spec, host: { clip: "host.mp4" }, lines: spec.lines.map((/** @type {any} */ l, /** @type {number} */ i) => ({ ...l, role: i === 0 ? "host" : "broll" })) };
  assert.equal(load(roled).spec.lines[0].role, "host");
  assert.throws(() => load({ ...roled, lines: [{ ...roled.lines[0], role: "narrator" }] }), /role/);
});

test("a still is drawn with the clip full frame on a host beat and in a bubble on a broll beat", { skip }, () => {
  const clip = join(tmp, "stand-in.mp4");
  spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=red:s=360x640:r=25:d=10", "-c:v", "libx264", "-pix_fmt", "yuv420p", clip]);
  const small = { width: 540, height: 960 };
  const host = overlay({ clip, clipSize: { width: 360, height: 640 }, clipSeconds: 10 });
  const timeline = { ...tl, tail: 1.6, duration: 10, warnings: [] };
  /** The colour of one pixel of a still, as "r,g,b". @param {string} file @param {number} x @param {number} y */
  const pixel = (file, x, y) => {
    const r = spawnSync("ffmpeg", ["-loglevel", "error", "-i", file, "-vf", `crop=1:1:${x}:${y}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
    return [...r.stdout.subarray(0, 3)];
  };
  for (const [t, name] of /** @type {const} */ ([[2, "host"], [6, "broll"], [9, "none"]])) {
    const still = join(tmp, `still-${name}.png`);
    spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `color=c=white:s=${small.width}x${small.height}`, "-frames:v", "1", still]);
    hostStill(still, t, timeline, small, host);
    const b = bubbleBox(small, "top-right");
    const centre = pixel(still, b.x + b.ring / 2 + b.d / 2, b.y + b.ring / 2 + b.d / 2);
    const corner = pixel(still, 4, small.height - 4);
    const red = (/** @type {number[]} */ p) => (p[0] ?? 0) > 200 && (p[1] ?? 255) < 60;
    if (name === "host") assert.ok(red(corner), `host beat fills the frame: ${corner}`);
    if (name === "broll") { assert.ok(red(centre), `broll bubble shows the clip: ${centre}`); assert.ok(!red(corner), "and leaves the scene"); }
    if (name === "none") assert.ok(!red(centre) && !red(corner), "a beat with no role is untouched");
  }
});
