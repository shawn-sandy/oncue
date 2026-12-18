// @ts-check
// Run: node --test scripts/test/critique-measure.test.mjs
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BED_CAP, LIMITS, effectOverVoice, panGain, parseEbur128, residual, silences, voiceInMix, voiceOverBed } from "../../plugins/oncue/skills/critique/scripts/measure.mjs";

const script = fileURLToPath(new URL("../../plugins/oncue/skills/critique/scripts/measure.mjs", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "oncue-critique-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const hasFfmpeg = !spawnSync("ffmpeg", ["-version"]).error;

test("the ebur128 log gives momentary frames, integrated loudness and true peak", () => {
  const log = [
    "[Parsed_ebur128_0 @ 0x1] t: 0.0999773  TARGET:-23 LUFS    M:-120.7 S:-120.7     I: -70.0 LUFS",
    "[Parsed_ebur128_0 @ 0x1] t: 0.199977   TARGET:-23 LUFS    M: -18.4 S:-120.7     I: -18.4 LUFS",
    "[Parsed_ebur128_0 @ 0x1] Summary:", "  Integrated loudness:", "    I:         -19.4 LUFS", "  True peak:", "    Peak:       -1.3 dBFS",
  ].join("\n");
  const r = parseEbur128(log);
  assert.deepEqual(r.frames.map((f) => f.m), [-120.7, -18.4]);
  assert.equal(r.integrated, -19.4);
  assert.equal(r.truePeak, -1.3);
});

test("silence counts only runs under the floor long enough, inside the window", () => {
  const frames = Array.from({ length: 100 }, (_, i) => ({ t: (i + 1) / 10, m: i >= 20 && i < 40 ? -70 : i >= 60 && i < 70 ? -70 : -20 }));
  // 2.1-4.1 s is long enough; 6.1-7.1 s is only 1 s.
  assert.deepEqual(silences(frames, 0, 10), [{ start: 2.1, end: 4.1 }]);
  assert.deepEqual(silences(frames, 0, 3), [], "a run cut short by the window edge is not long enough");
});

test("the voice over the bed is the voice against what is left of the mix without it", () => {
  assert.equal(residual(-20, -20), -120, "a mix that is only the voice leaves nothing");
  const mix = [{ t: 0.1, m: 10 * Math.log10(10 ** (-20 / 10) + 10 ** (-40 / 10)) }];
  assert.equal(voiceOverBed(mix, () => -20, () => true), BED_CAP, "a bed further down than the cap reads as the cap");
  const near = [{ t: 0.1, m: 10 * Math.log10(10 ** (-20 / 10) + 10 ** (-28 / 10)) }];
  assert.equal(voiceOverBed(near, () => -20, () => true), 8, "a bed 8 dB under the voice measures 8, under the limit");
  assert.equal(voiceOverBed(mix, () => -20, () => false), null, "no speech, no measurement");
});

test("a mono voice gains 3 dB only when the engine panned it into a stereo mix", () => {
  assert.equal(panGain(1, 1), 0, "no music: the engine keeps the mix mono");
  assert.equal(panGain(2, 2), 0);
  assert.ok(Math.abs(panGain(2, 1) - 3.01) < 0.01);
  const at = voiceInMix([{ t: 0.1, m: -30 }, { t: 0.2, m: -20 }], 3);
  assert.equal(at(0.2), -17, "a frame reads at its own time, with the gain");
  assert.equal(at(0.5), -120, "past the voice's last frame there is no voice");
});

test("an effect is timed and placed at its sync point, not where its file starts", () => {
  // A whoosh aligned on its peak starts 0.3 s before the cut at 6.5 s, in beat 1; it belongs to beat 2 at 6.5 s.
  const mix = Array.from({ length: 80 }, (_, i) => ({ t: (i + 1) / 10, m: i + 1 === 66 ? -10 : -60 }));
  const e = effectOverVoice(mix, () => -120, { role: "whoosh", beat: 2, at: 6.5, start: 6.2 }, -20);
  assert.equal(e.at, 6.5);
  assert.equal(e.beat, 2);
  assert.equal(e.overVoice, 10, "the peak just after the sync point is inside the window");
});

test("a timeline with no scenes stops with a clear message", { skip: !hasFfmpeg && "ffmpeg is not installed" }, () => {
  const v = join(dir, "002-s-empty");
  mkdirSync(join(v, "build"), { recursive: true });
  writeFileSync(join(v, "short.json"), JSON.stringify({ lines: [] }));
  writeFileSync(join(v, "build", "timeline.json"), JSON.stringify({ lead: 0, tail: 0, duration: 1, scenes: [] }));
  writeFileSync(join(v, "short.mp4"), "");
  const r = spawnSync(process.execPath, [script, v], { encoding: "utf8" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no scenes/i);
});

test("narration at the very start is not counted as a sound effect", { skip: !hasFfmpeg && "ffmpeg is not installed" }, () => {
  // The engine delays the voice by the lead; ebur128 reads nothing for its first 0.4 s, so the voice must be measured
  // with the lead already applied, or the opening narration looks like effect energy just after it starts.
  const v = join(dir, "003-s-opening");
  mkdirSync(join(v, "build"), { recursive: true });
  writeFileSync(join(v, "short.json"), JSON.stringify({ lines: [{ vo: "Hello." }] }));
  writeFileSync(join(v, "build", "timeline.json"), JSON.stringify({ lead: 0.3, tail: 0.5, duration: 4, scenes: [{ start: 0, end: 4 }] }));
  writeFileSync(join(v, "words.json"), JSON.stringify({ words: [{ text: "Hello.", type: "word", start: 0, end: 3 }] }));
  writeFileSync(join(v, "build", "foley-takes.json"), JSON.stringify([{ role: "tick", beat: 1, slot: "headline", at: 0.35, start: 0.35, trim: 0, gain: -12 }]));
  const voice = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "sine=f=300:d=3", "-c:a", "pcm_s16le", join(v, "voiceover.wav")], { encoding: "utf8" });
  assert.equal(voice.status, 0, voice.stderr);
  // The render: the voice delayed by the lead, as the engine mixes it with no music; no effect sound at all.
  const mk = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "color=c=blue:s=64x64:d=4:r=10", "-i", join(v, "voiceover.wav"),
    "-filter_complex", "[1:a]adelay=300:all=1,apad[a]", "-map", "0:v", "-map", "[a]", "-t", "4", "-c:v", "libx264", "-pix_fmt", "yuv420p", join(v, "short.mp4")], { encoding: "utf8" });
  assert.equal(mk.status, 0, mk.stderr);
  const r = spawnSync(process.execPath, [script, v, "--voice", join(v, "voiceover.wav")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const m = JSON.parse(readFileSync(join(v, "build", "critique", "measurements.json"), "utf8"));
  assert.ok(m.effects[0].overVoice < -10, `a silent effect over the opening narration measured ${m.effects[0].overVoice} dB over the voice`);
});

test("with no arguments it prints usage and fails", () => {
  const r = spawnSync(process.execPath, [script], { encoding: "utf8" });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /usage/);
});

test("on a real render it saves a frame per beat and flags a gap in the sound at its beat", { skip: !hasFfmpeg && "ffmpeg is not installed" }, () => {
  const v = join(dir, "001-s-demo");
  mkdirSync(join(v, "build"), { recursive: true });
  writeFileSync(join(v, "short.json"), JSON.stringify({ lines: [{ vo: "One." }, { vo: "Two." }] }));
  writeFileSync(join(v, "build", "timeline.json"), JSON.stringify({ lead: 0, tail: 0.5, duration: 6, scenes: [{ start: 0, end: 3 }, { start: 3, end: 6 }] }));
  // Tone for 0-1 s and 4-6 s, nothing from 1 to 4 s.
  const mk = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "color=c=red:s=64x64:d=6:r=10", "-f", "lavfi", "-i", "sine=f=440:d=6",
    "-filter_complex", "[1:a]volume=enable='between(t,1,4)':volume=0[a]", "-map", "0:v", "-map", "[a]", "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", join(v, "short.mp4")], { encoding: "utf8" });
  assert.equal(mk.status, 0, mk.stderr);

  const before = readFileSync(join(v, "short.json"), "utf8");
  const r = spawnSync(process.execPath, [script, v], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const m = JSON.parse(readFileSync(join(v, "build", "critique", "measurements.json"), "utf8"));
  assert.ok(existsSync(join(v, "build", "critique", "beat-01.jpg")) && existsSync(join(v, "build", "critique", "beat-02.jpg")));
  assert.deepEqual(m.beats.map((/** @type {{ vo: string }} */ b) => b.vo), ["One.", "Two."]);
  const gap = m.flags.find((/** @type {{ kind: string }} */ f) => f.kind === "silence");
  assert.ok(gap, `no silence flag in ${JSON.stringify(m.flags)}`);
  assert.equal(gap.beat, 1);
  assert.ok(gap.value >= LIMITS.silence);
  assert.equal(m.voiceOverBed, null, "with no voiceover there is no voice-over-bed number");
  assert.equal(m.judgedByEar, false);
  assert.equal(readFileSync(join(v, "short.json"), "utf8"), before, "the critique changes nothing in the video");
});
