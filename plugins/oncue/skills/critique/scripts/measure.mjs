// @ts-check
/**
 * Free, local measurements for the critique skill. Reads a rendered video and the files beside its short.json,
 * saves one frame per beat from the render, and measures its sound with ffmpeg: loudness, true peak, silences,
 * the voice over the music bed, and each sound effect against the voice. It makes no paid call and changes no
 * file of the video; everything it writes goes to the output folder (build/critique by default).
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/** The limits a measurement is flagged at. The skill's sound table states the same numbers. */
export const LIMITS = {
  quiet: -18, // integrated LUFS; Shorts, Reels and YouTube play back near -14 and do not turn quiet videos up
  loud: -10, // integrated LUFS; louder than this is turned down and its peaks squashed
  peak: -1, // dBTP; above this a platform's encoder can clip
  clip: 0, // dBTP; at or over full scale
  silence: 1.5, // seconds of near silence inside the voiced part
  floor: -50, // LUFS momentary; below this counts as silence
  voiceOverBed: 10, // dB the voice should sit over the music while the narrator speaks
  effectOverVoice: 3, // dB a sound effect may rise over the speaking voice
};

/** @typedef {{ t: number, m: number }} Frame */

/**
 * Parse ffmpeg's ebur128 log: momentary loudness every 0.1 s, then the summary.
 * @param {string} log
 * @returns {{ frames: Frame[], integrated: number | null, truePeak: number | null }}
 */
export function parseEbur128(log) {
  const frames = [...log.matchAll(/\bt:\s*([\d.]+)\s+TARGET:[^M]*M:\s*(-?[\d.]+|-inf)/g)]
    .map((m) => ({ t: Number(m[1]), m: m[2] === "-inf" ? -120 : Number(m[2]) }));
  const summary = log.slice(log.lastIndexOf("Summary:"));
  const num = (/** @type {RegExp} */ re) => { const m = re.exec(summary); return m ? (m[1] === "-inf" ? -120 : Number(m[1])) : null; };
  return { frames, integrated: num(/I:\s*(-?[\d.]+) LUFS/), truePeak: num(/Peak:\s*(-?[\d.]+|-inf) dBFS/) };
}

/** @param {string} file @param {string} [before] filters to run ahead of the meter */
function loudness(file, before = "") {
  const r = spawnSync("ffmpeg", ["-nostats", "-hide_banner", "-i", file, "-map", "0:a:0", "-af", `${before}ebur128=peak=true:framelog=info`, "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.error || r.status !== 0) throw new Error(`ffmpeg could not measure ${file}: ${r.error?.message ?? r.stderr.trim().split("\n").pop()}`);
  return parseEbur128(r.stderr);
}

/** @param {number[]} xs */
const median = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const round = (/** @type {number} */ x) => Math.round(x * 10) / 10;
const roundOrNull = (/** @type {number | null} */ x) => (x === null ? null : round(x));

/**
 * Runs of momentary loudness under the floor, at least LIMITS.silence long, between from and to.
 * @param {Frame[]} frames @param {number} from @param {number} to
 */
export function silences(frames, from, to) {
  /** @type {{ start: number, end: number }[]} */ const out = [];
  /** @type {number | null} */ let start = null;
  for (const f of [...frames, { t: Infinity, m: 0 }]) {
    const quiet = f.t >= from && f.t <= to && f.m < LIMITS.floor;
    if (quiet && start === null) start = f.t;
    if (!quiet && start !== null) { const end = Math.min(f.t, to); if (end - start >= LIMITS.silence) out.push({ start: round(start), end: round(end) }); start = null; }
  }
  return out;
}

/**
 * The gain a measurement of the voice file needs to match the voice in the mix: with a music bed the engine pans a
 * mono voice onto both channels of a stereo mix, which measures 3 dB louder; without one the mix stays mono.
 * @param {number} mixChannels @param {number} voiceChannels
 */
export const panGain = (mixChannels, voiceChannels) => (mixChannels === 2 && voiceChannels === 1 ? 10 * Math.log10(2) : 0);

/**
 * The voice as it sits in the mix at each mix frame: the engine mixes it at unity. Measure the voice with the lead
 * delay already applied, so its frames line up with the render's and the meter's first 0.4 s, which read nothing,
 * fall on the same silent lead-in in both. -120 where the voice has no frame.
 * @param {Frame[]} voice measured with the lead applied @param {number} gain from panGain
 */
export function voiceInMix(voice, gain) {
  return (/** @type {number} */ t) => { const v = voice[Math.round(t * 10) - 1]; return v ? v.m + gain : -120; };
}

/** What is left of the mix's loudness once the voice's power is taken out, in LUFS; -120 when nothing is left. */
export const residual = (/** @type {number} */ mix, /** @type {number} */ voice) => {
  const p = 10 ** (mix / 10) - 10 ** (voice / 10);
  return p <= 1e-12 ? -120 : 10 * Math.log10(p);
};

/**
 * The highest voice-over-bed value the measurement can tell apart: ffmpeg logs loudness to 0.1 LU and the voice
 * file and the mix are encoded differently, so a bed further down than this cannot be resolved by subtraction.
 */
export const BED_CAP = 15;

/**
 * The voice over the music bed while the narrator speaks: the median, over every 0.1 s of speech, of the voice's
 * level over what is left of the mix without it. Capped at BED_CAP: it means "at least that far under".
 * @param {Frame[]} mix @param {(t: number) => number} voiceAt @param {(t: number) => boolean} speaking
 */
export function voiceOverBed(mix, voiceAt, speaking) {
  const ratios = mix.filter((f) => speaking(f.t) && voiceAt(f.t) >= -40).map((f) => Math.min(BED_CAP, voiceAt(f.t) - residual(f.m, voiceAt(f.t))));
  return roundOrNull(median(ratios));
}

/**
 * One sound effect against the typical speaking voice, with the voice taken out of the mix first, so a loud word
 * under an effect is not counted as the effect. What is left includes the music bed, which sits far lower. Timed
 * and placed at its sync point (`at`); a sound aligned on its peak starts earlier, so the window runs from its start.
 * @param {Frame[]} mix @param {(t: number) => number} voiceAt
 * @param {{ role: string, beat: number, at: number, start: number }} p @param {number} speech
 */
export function effectOverVoice(mix, voiceAt, p, speech) {
  const peak = Math.max(-120, ...mix.filter((f) => f.t > p.start && f.t <= p.at + 0.5).map((f) => residual(f.m, voiceAt(f.t))));
  return { role: p.role, beat: p.beat, at: round(p.at), overVoice: round(peak - speech) };
}

/** The channel count of a file's first audio stream; 1 when it cannot be read, as the engine assumes. @param {string} file */
const channels = (file) => Number(spawnSync("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=channels", "-of", "csv=p=0", file], { encoding: "utf8" }).stdout.trim()) || 1;

/** @param {string} p */
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const mmss = (/** @type {number} */ t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/**
 * @param {string} folder
 * @param {{ video?: string, voice?: string, words?: string, out?: string }} opts
 */
export function measure(folder, opts = {}) {
  const shortPath = join(folder, "short.json");
  if (!existsSync(shortPath)) throw new Error(`No short.json in ${folder}`);
  const timelinePath = join(folder, "build", "timeline.json");
  if (!existsSync(timelinePath)) throw new Error(`No build/timeline.json in ${folder}: render the video (or its stills) first`);
  const video = resolve(opts.video ?? join(folder, "short.mp4"));
  if (!existsSync(video)) throw new Error(`No render at ${video}: pass --video <file>`);
  const short = readJson(shortPath);
  const tl = readJson(timelinePath);
  if (!Array.isArray(tl.scenes) || !tl.scenes.length) throw new Error(`build/timeline.json in ${folder} has no scenes: render the video again`);
  const out = resolve(opts.out ?? join(folder, "build", "critique"));
  mkdirSync(out, { recursive: true });

  /** @type {{ beat: number, start: number, end: number, time: string, vo: string, frame: string }[]} */
  const beats = tl.scenes.map((/** @type {{ start: number, end: number }} */ s, /** @type {number} */ i) => {
    const frame = join(out, `beat-${String(i + 1).padStart(2, "0")}.jpg`);
    // Just before the next transition: the last element often enters on the beat's last word, so earlier frames
    // catch it half drawn.
    const at = Math.max(s.start, s.end - 0.15);
    const r = spawnSync("ffmpeg", ["-y", "-v", "error", "-ss", at.toFixed(2), "-i", video, "-frames:v", "1", "-q:v", "3", frame], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(`ffmpeg could not save the frame for beat ${i + 1}: ${r.stderr.trim()}`);
    return { beat: i + 1, start: round(s.start), end: round(s.end), time: mmss(s.start), vo: short.lines?.[i]?.vo ?? "", frame };
  });
  const beatAt = (/** @type {number} */ t) => (beats.findLast((b) => b.start <= t) ?? beats[0]).beat;

  const mix = loudness(video);
  const voicePath = resolve(opts.voice ?? join(folder, "voiceover.mp3"));
  const wordsPath = resolve(opts.words ?? join(folder, "words.json"));
  /** @type {number | null} */ let voiceBed = null;
  /** @type {number | null} */ let speech = null;
  /** @type {string | null} */ let why = null;
  /** @type {{ role: string, beat: number, at: number, overVoice: number }[]} */ let effects = [];
  if (existsSync(voicePath) && existsSync(wordsPath)) {
    const raw = readJson(wordsPath);
    const words = (Array.isArray(raw) ? raw : raw.words ?? []).filter((/** @type {{ type?: string }} */ w) => !w.type || w.type === "word");
    const speaking = (/** @type {number} */ t) => words.some((/** @type {{ start: number, end: number }} */ w) => w.start <= t - tl.lead && t - tl.lead <= w.end);
    const voiceAt = voiceInMix(loudness(voicePath, `adelay=${Math.round(tl.lead * 1000)}:all=1,`).frames, panGain(channels(video), channels(voicePath)));
    voiceBed = voiceOverBed(mix.frames, voiceAt, speaking);
    speech = median(mix.frames.filter((f) => speaking(f.t)).map((f) => voiceAt(f.t)));
    const takesPath = join(folder, "build", "foley-takes.json");
    const typical = speech;
    if (typical !== null && existsSync(takesPath)) effects = readJson(takesPath).map((/** @type {{ role: string, beat: number, at: number, start: number }} */ p) => effectOverVoice(mix.frames, voiceAt, p, typical));
  } else why = `voiceover or word timings not found (${voicePath}, ${wordsPath})`;

  const quiet = silences(mix.frames, tl.lead, tl.duration - tl.tail);
  /** @type {{ kind: string, beat: number | null, at: number | null, time: string | null, value: number, limit: number }[]} */
  const flags = [];
  const flag = (/** @type {string} */ kind, /** @type {number | null} */ at, /** @type {number} */ value, /** @type {number} */ limit) =>
    flags.push({ kind, beat: at === null ? null : beatAt(at), at, time: at === null ? null : mmss(at), value, limit });
  if (mix.integrated !== null && mix.integrated < LIMITS.quiet) flag("quiet", null, mix.integrated, LIMITS.quiet);
  if (mix.integrated !== null && mix.integrated > LIMITS.loud) flag("loud", null, mix.integrated, LIMITS.loud);
  if (mix.truePeak !== null && mix.truePeak >= LIMITS.clip) flag("clipping", null, mix.truePeak, LIMITS.clip);
  else if (mix.truePeak !== null && mix.truePeak > LIMITS.peak) flag("peak", null, mix.truePeak, LIMITS.peak);
  for (const s of quiet) flag("silence", s.start, round(s.end - s.start), LIMITS.silence);
  if (voiceBed !== null && voiceBed < LIMITS.voiceOverBed) flag("music-over-voice", null, voiceBed, LIMITS.voiceOverBed);
  for (const e of effects) if (e.overVoice > LIMITS.effectOverVoice) flags.push({ kind: "effect-over-voice", beat: e.beat, at: e.at, time: mmss(e.at), value: e.overVoice, limit: LIMITS.effectOverVoice });

  const result = {
    video, duration: round(tl.duration), lead: tl.lead, tail: tl.tail, judgedByEar: false,
    loudness: { integrated: mix.integrated, truePeak: mix.truePeak, speech: roundOrNull(speech) },
    voiceOverBed: voiceBed, voiceOverBedNote: why, silences: quiet, effects, beats, flags, limits: LIMITS,
  };
  writeFileSync(join(out, "measurements.json"), JSON.stringify(result, null, 2) + "\n");
  return { out, result };
}

// realpath: Node resolves import.meta.url through symlinks, argv[1] keeps the path as launched.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [folder, ...rest] = process.argv.slice(2);
  /** @type {Record<string, string>} */ const opts = {};
  for (let i = 0; i < rest.length; i += 2) {
    const k = rest[i]?.replace(/^--/, "");
    if (!k || !["video", "voice", "words", "out"].includes(k) || rest[i + 1] === undefined) { folder && console.error(`Unknown or empty option ${rest[i]}`); opts.bad = "1"; }
    else opts[k] = rest[i + 1];
  }
  if (!folder || opts.bad) {
    console.error("usage: measure.mjs <video folder> [--video <render>] [--voice <voiceover.mp3>] [--words <words.json>] [--out <folder>]");
    process.exit(2);
  }
  try {
    const { out, result } = measure(resolve(folder), opts);
    console.log(join(out, "measurements.json"));
    console.log(`${result.beats.length} beat frames, ${result.flags.length} sound flag(s)`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
