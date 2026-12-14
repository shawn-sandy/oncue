// @ts-check
/**
 * Prototype: a puppet host, the free alternative to an AI talking clip. Draws an illustrated presenter in six poses
 * (mouth closed, small or wide, eyes open or blinking) and builds a talking clip from words.json alone: the mouth opens
 * on spoken words, wider on longer ones, closes between them, and the eyes blink every few seconds. No generation, no
 * credits, no downloads. The result is a host.mp4 the engine draws like any other host clip.
 *
 *   node <skills>/host/scripts/puppet.mjs <words.json> <out.mp4> [--seconds <n>]
 *
 * Not yet part of the host skill's steps: the drawing is a placeholder, and generated poses in a project's own style
 * would replace it.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** @typedef {"closed" | "small" | "wide"} Mouth */
/** @typedef {{ mouth: Mouth, blink: boolean }} Pose */
/** @typedef {{ text: string, start: number, end: number, type?: string }} Word */

export const W = 720, H = 1280, FPS = 25;
/** Seconds between blinks, and how long one lasts. */
const BLINK_EVERY = 3.6, BLINK_FOR = 0.12;

/** One pose of the placeholder presenter, as SVG. @param {Pose} pose */
export function poseSvg({ mouth, blink }) {
  const eye = (/** @type {number} */ cx) => blink
    ? `<path d="M${cx - 26} 470 q26 14 52 0" stroke="#2b2118" stroke-width="9" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="${cx}" cy="468" rx="20" ry="26" fill="#2b2118"/><circle cx="${cx + 7}" cy="458" r="7" fill="#fff"/>`;
  /** @type {Record<Mouth, string>} */
  const mouths = {
    closed: `<path d="M318 590 q42 22 84 0" stroke="#7a2e2a" stroke-width="10" fill="none" stroke-linecap="round"/>`,
    small: `<path d="M322 582 q38 -6 76 0 q-8 34 -38 34 q-30 0 -38 -34z" fill="#7a2e2a"/><path d="M336 604 q24 12 48 0" fill="#e07a6f"/>`,
    wide: `<path d="M314 576 q46 -8 92 0 q-8 58 -46 58 q-38 0 -46 -58z" fill="#7a2e2a"/><rect x="330" y="578" width="60" height="12" rx="5" fill="#fff"/><path d="M332 618 q28 16 56 0" fill="#e07a6f"/>`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6f2f6"/><stop offset="1" stop-color="#c9dfe6"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect x="470" y="170" width="190" height="250" rx="18" fill="#0b6070" opacity="0.12"/>
  <rect x="80" y="230" width="150" height="20" rx="10" fill="#0b6070" opacity="0.15"/>
  <path d="M120 1280 q20 -330 240 -360 q220 30 240 360z" fill="#5a6472"/>
  <path d="M300 920 l60 70 l60 -70z" fill="#e6f2f6"/>
  <rect x="318" y="660" width="84" height="110" rx="30" fill="#e0a882"/>
  <ellipse cx="360" cy="500" rx="170" ry="200" fill="#efbf9c"/>
  <ellipse cx="192" cy="510" rx="26" ry="40" fill="#e0a882"/><ellipse cx="528" cy="510" rx="26" ry="40" fill="#e0a882"/>
  <path d="M190 470 q-20 -210 170 -230 q200 10 172 230 q-24 -120 -110 -140 q-40 40 -140 40 q-70 10 -92 100z" fill="#3b2a20"/>
  <path d="M262 420 q36 -18 70 -4" stroke="#3b2a20" stroke-width="10" fill="none" stroke-linecap="round"/>
  <path d="M388 416 q36 -14 70 4" stroke="#3b2a20" stroke-width="10" fill="none" stroke-linecap="round"/>
  ${eye(298)}${eye(422)}
  <path d="M360 480 q-14 50 -4 64 q12 6 22 -2" stroke="#c98d68" stroke-width="7" fill="none" stroke-linecap="round"/>
  <ellipse cx="270" cy="560" rx="32" ry="18" fill="#e8988a" opacity="0.45"/><ellipse cx="450" cy="560" rx="32" ry="18" fill="#e8988a" opacity="0.45"/>
  ${mouths[mouth]}
</svg>`;
}

/**
 * The pose for every frame from word timings: open on words, alternating inside a word so a long one reads as
 * several syllables, wide on words over four letters, closed between words, and a blink every few seconds.
 * @param {Word[]} words @param {number} seconds @returns {Pose[]}
 */
export function poses(words, seconds) {
  /** @type {Pose[]} */
  const out = [];
  for (let f = 0; f < Math.ceil(seconds * FPS); f++) {
    const t = f / FPS;
    const w = words.find((x) => t >= x.start && t < x.end);
    /** @type {Mouth} */
    let mouth = "closed";
    if (w) {
      const open = Math.floor((t - w.start) * 8) % 2 === 0;
      mouth = w.end - w.start < 0.12 ? "small" : !open ? "closed" : w.text.replace(/\W/g, "").length > 4 ? "wide" : "small";
    }
    out.push({ mouth, blink: t % BLINK_EVERY < BLINK_FOR });
  }
  return out;
}

/** Spoken words from a words.json (ElevenLabs Scribe or a bare array). @param {string} file @returns {Word[]} */
export function readWords(file) {
  const raw = /** @type {{ words?: Word[] } | Word[]} */ (JSON.parse(readFileSync(file, "utf8")));
  return (Array.isArray(raw) ? raw : raw.words ?? []).filter((w) => (w.type ?? "word") === "word" && Number.isFinite(w.start));
}

/** Draws the six poses and encodes the clip. @param {Word[]} words @param {string} out @param {number} seconds */
export async function buildPuppet(words, out, seconds) {
  const require = createRequire(new URL("../../../engine/package.json", import.meta.url));
  // The engine's own sharp: only the calls used here, typed by hand, since its types resolve from the engine folder.
  /** @typedef {(input: Buffer) => { png(): { toFile(file: string): Promise<unknown> } }} Sharp */
  const sharp = /** @type {Sharp} */ (require("sharp"));
  const tmp = join(dirname(resolve(out)), "puppet-frames");
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  /** @param {Pose} p */
  const fileOf = (p) => join(tmp, `${p.mouth}-${p.blink ? "blink" : "open"}.png`);
  for (const mouth of /** @type {Mouth[]} */ (["closed", "small", "wide"])) {
    for (const blink of [false, true]) await sharp(Buffer.from(poseSvg({ mouth, blink }))).png().toFile(fileOf({ mouth, blink }));
  }
  // An ffmpeg concat list: each run of one pose becomes one entry with its duration.
  const list = poses(words, seconds);
  const last = list.at(-1);
  if (!last) throw new Error("the clip has no frames; check --seconds");
  let txt = "", run = 0;
  list.forEach((p, i) => {
    run++;
    const n = list[i + 1];
    if (!n || n.mouth !== p.mouth || n.blink !== p.blink) { txt += `file '${fileOf(p)}'\nduration ${(run / FPS).toFixed(4)}\n`; run = 0; }
  });
  txt += `file '${fileOf(last)}'\n`; // the concat demuxer needs the last file again to honour its duration
  writeFileSync(join(tmp, "list.txt"), txt);
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(tmp, "list.txt"),
    "-vf", `fps=${FPS},format=yuv420p`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-t", seconds.toFixed(3), out], { stdio: "inherit" });
  rmSync(tmp, { recursive: true, force: true });
  if (r.status !== 0) throw new Error("ffmpeg could not encode the puppet clip");
  return list.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [wordsFile, out, ...rest] = process.argv.slice(2);
  try {
    if (!wordsFile || !out) throw new Error("usage: puppet.mjs <words.json> <out.mp4> [--seconds <n>]");
    const words = readWords(wordsFile);
    const i = rest.indexOf("--seconds");
    const seconds = i >= 0 ? Number(rest[i + 1]) : (words.at(-1)?.end ?? 0) + 0.2;
    if (!(seconds > 0)) throw new Error("--seconds must be a positive number");
    const frames = await buildPuppet(words, out, seconds);
    console.log(`wrote ${out}: ${seconds.toFixed(1)}s, ${frames} frames`);
  } catch (e) {
    console.error(`puppet: ${e instanceof Error ? e.message : e}`);
    process.exitCode = 1;
  }
}
