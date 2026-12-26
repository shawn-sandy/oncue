// @ts-check
/**
 * Background music under the voiceover (`video --music`): the audio graph, the default output names, and a real mix
 * measured with ffmpeg. Levels were set from measured renders (see the Background music section of the README):
 * the voice keeps its level, the music sits under it and ducks further while the narrator speaks, and the peak stays
 * at or below -1 dBFS.
 */
import { spawnSync } from "node:child_process";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { audioGraph, channelsOf, videoName } = createRequire(import.meta.url)("../dist/capture.js");
const tmp = mkdtempSync(join(tmpdir(), "oncue-music-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

// A stuck ffmpeg fails its own call, by name, instead of hanging the whole file.
const LIMIT = { timeout: 45_000, killSignal: /** @type {const} */ ("SIGKILL") };
const missing = ["ffmpeg", "ffprobe"].filter((bin) => spawnSync(bin, ["-version"]).error);
const skip = missing.length ? `${missing.join(" and ")} not installed, so the mix is unverified on this machine` : false;

const tl = { lead: 0.3, tail: 1.6, duration: 12.43 };

test("voice only keeps today's graph exactly", () => {
  const g = audioGraph(tl, "/v/vo.mp3", null);
  assert.deepEqual(g.inputs, ["-i", "/v/vo.mp3"]);
  assert.equal(g.filter, "[1:a]adelay=300:all=1,apad=whole_dur=12.430[a]");
});

test("no voice and no music keeps the silent track", () => {
  const g = audioGraph(tl, null, null);
  assert.deepEqual(g.inputs, ["-f", "lavfi", "-t", "12.430", "-i", "anullsrc=r=44100:cl=mono"]);
  assert.equal(g.filter, "[1:a]anull[a]");
});

test("music loops its input and fades out over the tail", () => {
  const g = audioGraph(tl, null, "/m/track.mp3");
  assert.deepEqual(g.inputs, ["-stream_loop", "-1", "-i", "/m/track.mp3"]);
  assert.match(g.filter, /^\[1:a\]/);
  assert.match(g.filter, /loudnorm=I=-36/);
  assert.match(g.filter, /afade=t=in:d=1/);
  assert.match(g.filter, /afade=t=out:st=10\.830:d=1\.6/);
  assert.doesNotMatch(g.filter, /sidechaincompress/, "nothing to duck under without a voice");
});

test("voice and music: the voice is input 1, the music input 2, ducked by the voice and limited", () => {
  const g = audioGraph(tl, "/v/vo.mp3", "/m/track.mp3");
  assert.deepEqual(g.inputs, ["-i", "/v/vo.mp3", "-stream_loop", "-1", "-i", "/m/track.mp3"]);
  assert.match(g.filter, /\[1:a\][^;]*pan=stereo\|c0=c0\|c1=c0[^;]*adelay=300:all=1/, "mono voice copied to both channels at full level");
  assert.match(g.filter, /\[2:a\][^;]*loudnorm=I=-36/);
  assert.match(g.filter, /sidechaincompress=threshold=0\.03:ratio=2:/);
  assert.match(g.filter, /amix=inputs=2:duration=first:normalize=0/);
  assert.match(g.filter, /alimiter=limit=0\.841:level=false\[a\]$/);
});

test("a stereo voice keeps both channels; only a mono voice is copied to both", () => {
  const stereo = audioGraph(tl, "/v/vo.wav", "/m/track.mp3", 2).filter;
  assert.doesNotMatch(stereo, /pan=/, "pan would replace the right channel with the left");
  assert.match(stereo, /\[1:a\]aresample=44100,aformat=channel_layouts=stereo,adelay=300/);
  assert.match(audioGraph(tl, "/v/vo.mp3", "/m/track.mp3", 1).filter, /pan=stereo\|c0=c0\|c1=c0/);
});

test("a fade-out never starts before zero on a very short video", () => {
  assert.match(audioGraph({ ...tl, duration: 1 }, null, "/m/t.mp3").filter, /afade=t=out:st=0\.000:/);
});

test("default output names: short.mp4, preview-music.mp4 or preview-silent.mp4", () => {
  assert.equal(videoName("/v/vo.mp3", null), "short.mp4");
  assert.equal(videoName("/v/vo.mp3", "/m/t.mp3"), "short.mp4");
  assert.equal(videoName(null, "/m/t.mp3"), "preview-music.mp4");
  assert.equal(videoName(null, null), "preview-silent.mp4");
});

/** Mean or peak level in dB of `file` between `from` and `from + len` seconds. */
function level(/** @type {string} */ file, /** @type {"mean"|"max"} */ kind, from = 0, len = 60) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-ss", String(from), "-t", String(len), "-i", file, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8", ...LIMIT });
  const m = r.stderr.match(new RegExp(`${kind}_volume: (-?[\\d.]+) dB`));
  assert.ok(m, `no ${kind} level for ${file}`);
  return Number(m[1]);
}

/** Encode the audio half of what renderVideo does, with the same graph, so the mix is measured without Chromium. */
function mixTo(/** @type {string} */ out, /** @type {string|null} */ voice, /** @type {string|null} */ music) {
  const g = audioGraph(tl, voice, music, voice ? channelsOf(voice) : 1);
  // renderVideo's input 0 is the video pipe; a silent stand-in keeps the input numbering the same.
  const r = spawnSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-t", "0.1", "-i", "anullsrc", ...g.inputs,
    "-filter_complex", g.filter, "-map", "[a]", "-t", tl.duration.toFixed(3), "-c:a", "aac", "-b:a", "192k", out], { encoding: "utf8", ...LIMIT });
  assert.equal(r.status, 0, `${r.error?.message ?? r.stderr} -filter_complex ${g.filter}`);
}

test("a real mix keeps the voice level, sits the music under it and stays below -1 dBFS", { skip }, () => {
  const vo = join(tmp, "vo.wav"), loudVo = join(tmp, "vo-loud.wav"), music = join(tmp, "music.wav");
  const make = (/** @type {string[]} */ args) => { const r = spawnSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args], LIMIT); assert.equal(r.status, 0, `${r.error?.message} ffmpeg ${args.join(" ")}`); };
  // A stand-in narrator: 0.8 s bursts with 0.4 s gaps for 10.5 s, then silence; mono like a real voiceover.
  make(["-f", "lavfi", "-i", "sine=f=180:d=10.5", "-af", "volume='if(lt(mod(t,1.2),0.8),1,0)':eval=frame,volume=10dB", "-ac", "1", vo]);
  make(["-i", vo, "-af", "volume=7.5dB", loudVo]);
  // A loud 8 s stereo loop, shorter than the video, so the loop is exercised too.
  make(["-f", "lavfi", "-i", "sine=f=220:d=8", "-f", "lavfi", "-i", "sine=f=330:d=8", "-filter_complex", "[0][1]amix=inputs=2:normalize=0,volume=-3dB,aformat=channel_layouts=stereo", music]);

  const ref = join(tmp, "ref.m4a"), mixed = join(tmp, "mixed.m4a"), loud = join(tmp, "loud.m4a"), only = join(tmp, "only.m4a");
  mixTo(ref, vo, null);
  mixTo(mixed, vo, music);
  mixTo(loud, loudVo, music);
  mixTo(only, null, music);

  // Inside one burst (after the 0.3 s lead, burst 2 runs 1.5 to 2.3 s), so the gaps' music does not count as voice.
  const speech = (/** @type {string} */ f) => level(f, "mean", 1.6, 0.6);
  assert.ok(Math.abs(speech(mixed) - speech(ref)) < 1.5, `voice level changed: ${speech(ref)} dB alone, ${speech(mixed)} dB with music`);
  assert.ok(level(mixed, "max") <= -0.9, `peak ${level(mixed, "max")} dBFS`);
  assert.ok(level(loud, "max") <= -0.9, `loud voice peak ${level(loud, "max")} dBFS`);
  const bed = level(only, "mean", 1.6, 0.6);
  assert.ok(bed < speech(ref) - 6, `music alone (${bed} dB) should sit well under the voice (${speech(ref)} dB)`);
  const d = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mixed], { encoding: "utf8", ...LIMIT });
  assert.ok(Math.abs(Number(d.stdout) - tl.duration) < 0.1, `mixed length ${d.stdout}`);
});

test("a stereo voice recorded only on the right channel is still heard with music", { skip }, () => {
  const right = join(tmp, "right.wav"), out = join(tmp, "right-mixed.m4a"), music = join(tmp, "music-r.wav");
  const make = (/** @type {string[]} */ args) => { const r = spawnSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args], LIMIT); assert.equal(r.status, 0, `${r.error?.message} ffmpeg ${args.join(" ")}`); };
  make(["-f", "lavfi", "-i", "sine=f=180:d=10.5", "-af", "volume=10dB,pan=stereo|c0=0*c0|c1=c0", right]);
  make(["-f", "lavfi", "-i", "sine=f=220:d=14", "-ac", "2", music]);
  assert.equal(channelsOf(right), 2);
  mixTo(out, right, music);
  assert.ok(level(out, "max") > -20, `the narration vanished: peak ${level(out, "max")} dBFS`);
});
