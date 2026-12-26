// @ts-check
/**
 * Foley (`video --foley`): loading and checking foley.json, placing takes on the cue words and scene changes, the
 * ffmpeg graph that lays them over the voice and music, and a real mix measured with ffmpeg.
 */
import { spawnSync } from "node:child_process";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { loadFoley, placeFoley, defaultRole, foleyGraph, TRANSITION_OFFSET } = require("../dist/foley.js");
const { soundGraph, videoName, channelsOf } = require("../dist/capture.js");

const tmp = mkdtempSync(join(tmpdir(), "oncue-foley-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
// A stuck ffmpeg fails its own call, by name, instead of hanging the whole file.
const LIMIT = { timeout: 45_000, killSignal: /** @type {const} */ ("SIGKILL") };
const missing = ["ffmpeg", "ffprobe"].filter((bin) => spawnSync(bin, ["-version"]).error);
const skip = missing.length ? `${missing.join(" and ")} not installed, so the mix is unverified on this machine` : false;
const make = (/** @type {string[]} */ args) => { const r = spawnSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args], LIMIT); assert.equal(r.status, 0, `${r.error?.message} ffmpeg ${args.join(" ")}`); };

/** Writes a kit folder with silent placeholder files (or real tones when ffmpeg is there) and returns foley.json's path. */
function kitFolder(/** @type {string} */ name, /** @type {Record<string, unknown>} */ extra = {}) {
  const dir = join(tmp, name);
  mkdirSync(join(dir, "foley"), { recursive: true });
  for (const role of ["whoosh", "tick", "pop", "title", "success"]) writeFileSync(join(dir, "foley", `${role}.wav`), "");
  const kit = {
    whoosh: { file: "foley/whoosh.wav", gain: -11, align: "peak", peak: 0.5, lowpass: 3000, maxSeconds: 1.1 },
    tick: { file: "foley/tick.wav", gain: -12, align: "onset", peak: 0 },
    pop: { file: "foley/pop.wav", gain: -12, align: "onset", peak: 0 },
    title: { file: "foley/title.wav", gain: -10, align: "peak", peak: 0.25 },
    success: { file: "foley/success.wav", gain: -8, align: "peak", peak: 0.1 },
  };
  const path = join(dir, "foley.json");
  writeFileSync(path, JSON.stringify({ foley: 1, kit, ...extra }));
  return path;
}

/** Three beats: a hook, a grid with four quick tiles, and a chat. */
const tl = {
  lead: 0.3, tail: 1.6, duration: 20,
  scenes: [
    { start: 0, end: 5, cues: { line: 0.3, headline: 0.3, sub: 2 } },
    { start: 5, end: 12, cues: { line: 5.2, tile0: 6, tile1: 6.1, tile2: 6.5, tile3: 9 } },
    { start: 12, end: 20, cues: { line: 12.2, turn0: 13, turn1: 15 } },
  ],
};
/** The scenes behind those beats; only their kinds and optional parts matter to placement. */
const kinds = [
  { kind: "hook", headline: "Hook", sub: "Sub" },
  { kind: "grid", kicker: "", title: "", tiles: [] },
  { kind: "chat", kicker: "", title: "", turns: [] },
];

test("default roles stay sparse: a title, ticks for cards and tiles, pops for chat, success on the pill", () => {
  assert.equal(defaultRole("headline", "hook"), "title");
  assert.equal(defaultRole("sub", "hook"), null);
  assert.equal(defaultRole("tile3", "grid"), "tick");
  assert.equal(defaultRole("row0", "card"), "tick");
  assert.equal(defaultRole("turn2", "chat"), "pop");
  assert.equal(defaultRole("pill", "cta"), "success");
  assert.equal(defaultRole("follow", "cta"), null);
  assert.equal(defaultRole("tile0", "html"), null, "html beats are opt-in");
});

test("takes land on their cues, the whoosh's peak on each scene change, and nothing on a beat's first word", () => {
  const { foley } = loadFoley(kitFolder("place"));
  const { placements } = placeFoley(tl, kinds, foley);
  const at = (/** @type {string} */ slot, /** @type {number} */ beat) => placements.find((/** @type {any} */ p) => p.slot === slot && p.beat === beat);
  assert.equal(at("headline", 1)?.role, "title");
  assert.equal(at("headline", 1)?.start, 0.05, "the title's peak (0.25 s in) lands on 0.3 s");
  assert.equal(at("transition", 2)?.at, 5 + TRANSITION_OFFSET);
  assert.equal(at("transition", 2)?.start, 5 + TRANSITION_OFFSET - 0.5);
  assert.equal(at("transition", 1), undefined, "no whoosh before the first scene");
  assert.equal(placements.filter((/** @type {any} */ p) => p.slot === "line").length, 0);
  assert.deepEqual(placements.map((/** @type {any} */ p) => p.at), [...placements.map((/** @type {any} */ p) => p.at)].sort((a, b) => a - b));
});

test("minGap keeps a burst of tiles from ticking on top of each other", () => {
  const { foley } = loadFoley(kitFolder("gap"));
  const ticks = placeFoley(tl, kinds, foley).placements.filter((/** @type {any} */ p) => p.role === "tick").map((/** @type {any} */ p) => p.slot);
  assert.deepEqual(ticks, ["tile0", "tile2", "tile3"], "tile1 comes 0.1 s after tile0 and is dropped");
});

test("overrides: slots by prefix, beats by slot, transition null, and '*' mutes a beat", () => {
  const { foley } = loadFoley(kitFolder("over", {
    slots: { tile: "pop", sub: "tick" },
    beats: { "2": { tile3: null, transition: null }, "3": { "*": null } },
  }));
  const { placements } = placeFoley(tl, kinds, foley);
  const slots = placements.map((/** @type {any} */ p) => `${p.beat}:${p.slot}:${p.role}`);
  assert.ok(slots.includes("1:sub:tick"));
  assert.ok(slots.includes("2:tile0:pop"));
  assert.ok(!slots.some((/** @type {string} */ s) => s.startsWith("2:tile3")));
  assert.ok(!slots.some((/** @type {string} */ s) => s.startsWith("2:transition")));
  assert.ok(!slots.some((/** @type {string} */ s) => s.startsWith("3:")));
});

test("a role the kit lacks is skipped, and transition defaults to none without a whoosh", () => {
  const dir = join(tmp, "small");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "t.wav"), "");
  writeFileSync(join(dir, "foley.json"), JSON.stringify({ foley: 1, kit: { tick: { file: "t.wav", gain: -12 } } }));
  const { foley } = loadFoley(join(dir, "foley.json"));
  assert.equal(foley.transition, null);
  const roles = new Set(placeFoley(tl, kinds, foley).placements.map((/** @type {any} */ p) => p.role));
  assert.deepEqual([...roles], ["tick"]);
});

test("foley.json mistakes name the field", () => {
  assert.throws(() => loadFoley(kitFolder("bad1", { transition: "boom" })), /foley\.json transition: "boom" is not in the kit/);
  assert.throws(() => loadFoley(kitFolder("bad2", { beats: { "0": {} } })), /beats\.0: beats are numbered from 1/);
  assert.throws(() => loadFoley(kitFolder("bad3", { minGap: -1 })), /minGap: must be a number from 0 to 5/);
  const cutDir = join(tmp, "bad5");
  mkdirSync(cutDir, { recursive: true });
  writeFileSync(join(cutDir, "t.wav"), "");
  writeFileSync(join(cutDir, "foley.json"), JSON.stringify({ foley: 1, kit: { title: { file: "t.wav", align: "peak", peak: 1, maxSeconds: 0.5 } } }));
  assert.throws(() => loadFoley(join(cutDir, "foley.json")), /kit\.title\.maxSeconds: must be longer than its peak \(1 s\)/);
  const dir = join(tmp, "bad4");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "foley.json"), JSON.stringify({ foley: 1, kit: { tick: { file: "missing.wav" } } }));
  assert.throws(() => loadFoley(join(dir, "foley.json")), /kit\.tick\.file: no such file/);
});

test("slots for optional parts a scene leaves out get no sound: no pill, no result, no sub", () => {
  const { foley } = loadFoley(kitFolder("absent", { slots: { sub: "tick" } }));
  const two = {
    lead: 0.3, tail: 1.6, duration: 10,
    scenes: [
      { start: 0, end: 5, cues: { line: 0.3, step0: 1, result: 3 } },
      { start: 5, end: 10, cues: { line: 5.2, sub: 6, pill: 7, follow: 8 } },
    ],
  };
  const without = [{ kind: "steps", kicker: "", title: "", steps: [{ title: "a" }] }, { kind: "cta", headline: "Go" }];
  const slots = placeFoley(two, without, foley).placements.map((/** @type {any} */ p) => p.slot);
  assert.deepEqual(slots, ["step0", "transition"]);
  const withAll = [{ ...without[0], result: { text: "done" } }, { kind: "cta", headline: "Go", sub: "s", pill: { icon: "FiStar", text: "go" } }];
  const more = placeFoley(two, withAll, foley).placements.map((/** @type {any} */ p) => p.slot);
  assert.deepEqual(more, ["step0", "result", "transition", "sub", "pill"]);
});

test("a hit whose peak comes later than its cue is trimmed at the front, so the peak still lands on the cue", () => {
  const dir = join(tmp, "early");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "t.wav"), "");
  writeFileSync(join(dir, "foley.json"), JSON.stringify({ foley: 1, kit: { title: { file: "t.wav", gain: -10, align: "peak", peak: 1 } } }));
  const { foley, dir: d } = loadFoley(join(dir, "foley.json"));
  const { placements } = placeFoley(tl, kinds, foley);
  const title = placements.find((/** @type {any} */ p) => p.slot === "headline");
  assert.deepEqual([title?.at, title?.start, title?.trim], [0.3, 0, 0.7]);
  assert.match(foleyGraph(foley, d, placements, 1)?.filter ?? "", /atrim=start=0\.7,asetpts=PTS-STARTPTS,afade=t=in:d=0\.005,adelay=0:all=1/);
  const late = loadFoley(kitFolder("late")).foley;
  assert.ok(placeFoley(tl, kinds, late).placements.every((/** @type {any} */ p) => p.trim === 0), "nothing is trimmed when the peak fits");
});

test("a beat number past the end of the video is reported", () => {
  const { foley } = loadFoley(kitFolder("past", { beats: { "9": { "*": null } } }));
  assert.match(placeFoley(tl, kinds, foley).warnings.join("\n"), /beats\.9: the video has 3 beats/);
});

test("graph: one input per sound, de-clicked, low-passed and cut where asked, each take delayed and levelled", () => {
  const path = kitFolder("graph");
  const { foley, dir } = loadFoley(path);
  const { placements } = placeFoley(tl, kinds, foley);
  const g = foleyGraph(foley, dir, placements, 3);
  assert.ok(g);
  assert.equal(g.inputs.filter((/** @type {string} */ a) => a === "-i").length, new Set(placements.map((/** @type {any} */ p) => p.role)).size);
  assert.match(g.filter, /\[3:a\]/);
  assert.match(g.filter, /atrim=0:1\.1,lowpass=f=3000,afade=t=in:d=0\.005,areverse,afade=t=in:d=0\.06,areverse/);
  assert.match(g.filter, /adelay=4600:all=1,volume=-11dB/, "the whoosh starts 0.5 s before its 5.1 s peak");
  assert.match(g.filter, /amix=inputs=\d+:duration=longest:normalize=0\[fx\]$/);
  assert.equal(foleyGraph(foley, dir, [], 3), null);
});

test("sound graph: without foley it is exactly audioGraph's; with it, voice and effects mix into a limited stereo [a]", () => {
  const path = kitFolder("sound");
  const { foley, dir } = loadFoley(path);
  const { placements } = placeFoley(tl, kinds, foley);
  assert.equal(soundGraph(tl, "/v/vo.mp3", null, null).filter, "[1:a]adelay=300:all=1,apad=whole_dur=20.000[a]");
  const g = soundGraph(tl, "/v/vo.mp3", "/m/t.mp3", { foley, dir, placements });
  assert.equal(g.inputs.slice(0, 6).join(" "), "-i /v/vo.mp3 -stream_loop -1 -i /m/t.mp3");
  assert.match(g.filter, /\[3:a\]aresample/, "foley inputs come after the voice (1) and music (2)");
  assert.match(g.filter, /\[base\]aresample=44100,aformat=channel_layouts=stereo\[b\];\[b\]\[fx\]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0\.841:level=false\[a\]$/);
  assert.match(soundGraph(tl, "/v/vo.mp3", null, { foley, dir, placements }, 1).filter, /\[base\]aresample=44100,pan=stereo\|c0=c0\|c1=c0\[b\]/, "a mono voice keeps its level");
});

test("default output names: a foley-only preview is preview-foley.mp4", () => {
  assert.equal(videoName(null, null, true), "preview-foley.mp4");
  assert.equal(videoName(null, "/m/t.mp3", true), "preview-music.mp4");
  assert.equal(videoName("/v/vo.mp3", null, true), "short.mp4");
});

test("a real mix: the effects are heard under the voice, its level holds, and the peak stays under -1 dBFS", { skip }, () => {
  const dir = join(tmp, "real");
  mkdirSync(join(dir, "foley"), { recursive: true });
  // Loud effects (a 0 dBFS click and a noise whoosh) so the limiter is exercised.
  make(["-f", "lavfi", "-i", "anoisesrc=d=0.8:a=0.9", "-af", "afade=t=in:d=0.4,afade=t=out:st=0.4:d=0.4", join(dir, "foley", "whoosh.wav")]);
  make(["-f", "lavfi", "-i", "sine=f=2000:d=0.04", "-af", "volume=6dB", join(dir, "foley", "tick.wav")]);
  writeFileSync(join(dir, "foley.json"), JSON.stringify({
    foley: 1, minGap: 0,
    kit: { whoosh: { file: "foley/whoosh.wav", gain: -6, align: "peak", peak: 0.4, lowpass: 3000 }, tick: { file: "foley/tick.wav", gain: 0, align: "onset" } },
  }));
  // A stand-in narrator that speaks for the first 4 s, so the scene change at 5 s falls in silence.
  const vo = join(dir, "vo.wav");
  make(["-f", "lavfi", "-i", "sine=f=180:d=4", "-af", "volume=10dB", "-ac", "1", vo]);
  const { foley } = loadFoley(join(dir, "foley.json"));
  const { placements } = placeFoley(tl, kinds, foley);
  const mixTo = (/** @type {string} */ out, /** @type {any} */ fx) => {
    const g = soundGraph(tl, vo, null, fx, channelsOf(vo));
    const r = spawnSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-t", "0.1", "-i", "anullsrc", ...g.inputs,
      "-filter_complex", g.filter, "-map", "[a]", "-t", String(tl.duration), "-c:a", "aac", "-b:a", "192k", out], { encoding: "utf8", ...LIMIT });
    assert.equal(r.status, 0, `${r.error?.message ?? r.stderr} -filter_complex ${g.filter}`);
  };
  const plain = join(dir, "plain.m4a"), withFx = join(dir, "fx.m4a");
  mixTo(plain, null);
  mixTo(withFx, { foley, dir, placements });
  const level = (/** @type {string} */ f, /** @type {"mean"|"max"} */ kind, from = 0, len = 60) => {
    const r = spawnSync("ffmpeg", ["-hide_banner", "-ss", String(from), "-t", String(len), "-i", f, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8", ...LIMIT });
    const m = r.stderr.match(new RegExp(`${kind}_volume: (-?[\\d.]+) dB`));
    assert.ok(m, `no ${kind} level for ${f}`);
    return Number(m[1]);
  };
  // 1.6 to 2.2 s is voice with no effect on it; 4.8 to 5.3 s is after the voice, around the whoosh's peak at 5.1 s.
  assert.ok(Math.abs(level(withFx, "mean", 1.6, 0.6) - level(plain, "mean", 1.6, 0.6)) < 1.5, "the voice keeps its level");
  assert.ok(level(withFx, "max", 4.8, 0.5) > level(plain, "max", 4.8, 0.5) + 20, "the whoosh is heard on the scene change");
  assert.ok(level(withFx, "max") <= -0.9, `peak ${level(withFx, "max")} dBFS`);
  const d = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", withFx], { encoding: "utf8", ...LIMIT });
  assert.ok(Math.abs(Number(d.stdout) - tl.duration) < 0.1, `mixed length ${d.stdout}`);
});
