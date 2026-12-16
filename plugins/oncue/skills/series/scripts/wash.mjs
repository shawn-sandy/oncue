#!/usr/bin/env node
// @ts-check
/**
 * Lay a faint wash of the episode's cover art behind every beat after the opening.
 * The engine has no picture backdrop, so this runs after the render, on the finished MP4:
 * the art is cropped around cover.json's art.focus to the video's frame, lightened toward white,
 * then multiplied over the video, fading in when beat 2 starts (build/timeline.json).
 *
 *   node wash.mjs <video folder> [--strength 0.07] [--in build/clean.mp4] [--out short.mp4]
 *
 * Exit 0 written; 1 a file is missing or malformed, the output exists, or ffmpeg failed; 2 usage.
 */
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const FADE = 0.5;

/**
 * The crop and the ffmpeg filter for one wash. The plate is scaled to a square on the frame's long
 * side (cover art is square), so a crop of the frame always fits and `focus` picks its position.
 * @param {{ width: number, height: number, focus: [number, number], start: number, strength: number }} o
 */
export function washPlan({ width, height, focus, start, strength }) {
  if (!(strength > 0 && strength <= 0.5)) throw new Error(`strength must be above 0 and at most 0.5 (got ${strength})`);
  const size = Math.max(width, height);
  const at = (/** @type {number} */ f, /** @type {number} */ side) => Math.min(size - side, Math.max(0, Math.round(f * size - side / 2)));
  const x = at(focus[0], width);
  const y = at(focus[1], height);
  const lut = `255-(255-val)*${strength}`;
  const filter =
    // ponytail: art that is not square is centre-cropped to a square first, so focus is approximate for it.
    `[1]scale=${size}:${size}:force_original_aspect_ratio=increase,crop=${size}:${size},crop=${width}:${height}:${x}:${y},format=rgb24,lutrgb=r='${lut}':g='${lut}':b='${lut}',` +
    `fade=t=in:st=${start}:d=${FADE}:color=white,format=gbrp[w];[0]format=gbrp[v];[v][w]blend=all_mode=multiply:shortest=1,format=yuv420p[o]`;
  return { size, x, y, start, filter };
}

/** @param {string} file */
function readJson(file) {
  if (!existsSync(file)) throw new Error(`${file}: not found`);
  try { return JSON.parse(readFileSync(file, "utf8")); } catch (e) { throw new Error(`${file}: ${e instanceof Error ? e.message : e}`); }
}

/** @param {string[]} argv */
function main(argv) {
  const [folderArg, ...rest] = argv;
  /** @type {Record<string, string>} */
  const opt = { strength: "0.07", in: "build/clean.mp4", out: "short.mp4" };
  for (let i = 0; i < rest.length; i += 2) {
    const key = rest[i]?.replace(/^--/, "");
    if (!key || !(key in opt) || rest[i + 1] === undefined) return usage();
  }
  for (let i = 0; i < rest.length; i += 2) opt[/** @type {string} */ (rest[i]).slice(2)] = /** @type {string} */ (rest[i + 1]);
  if (!folderArg) return usage();
  const folder = resolve(folderArg);
  const path = (/** @type {string} */ p) => (isAbsolute(p) ? p : join(folder, p));
  try {
    const short = readJson(join(folder, "short.json"));
    const cover = readJson(join(folder, "cover.json"));
    const timeline = readJson(join(folder, "build/timeline.json"));
    if (!Array.isArray(timeline.scenes)) throw new Error("build/timeline.json: no scenes; render the video first");
    const start = timeline.scenes[1]?.start;
    if (typeof start !== "number") throw new Error("build/timeline.json: the video has one beat, so there is nothing after the opening to wash");
    const { width, height } = short.format ?? {};
    if (!Number.isInteger(width) || !Number.isInteger(height)) throw new Error("short.json: format.width and format.height are required");
    const art = cover.art?.src;
    if (typeof art !== "string") throw new Error("cover.json: art.src is missing");
    const artFile = resolve(folder, art);
    if (!existsSync(artFile)) throw new Error(`cover.json art.src: ${artFile} not found`);
    const input = path(opt.in);
    if (!existsSync(input)) throw new Error(`${input}: not found; render with --out ${opt.in} first`);
    const output = path(opt.out);
    if (existsSync(output)) throw new Error(`${output} exists; move it aside first, nothing was changed`);
    const plan = washPlan({ width, height, focus: cover.art.focus ?? [0.5, 0.5], start, strength: Number(opt.strength) });
    const args = ["-y", "-v", "error", "-i", input, "-loop", "1", "-framerate", "30", "-i", artFile, "-filter_complex", plan.filter,
      "-map", "[o]", "-map", "0:a?", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-r", "30", "-c:a", "copy", "-movflags", "+faststart", output];
    const r = spawnSync("ffmpeg", args, { stdio: ["ignore", "inherit", "inherit"] });
    if (r.error) throw new Error(`ffmpeg could not run: ${r.error.message}`);
    if (r.status !== 0) throw new Error(`ffmpeg exited ${r.status}`);
    console.log(JSON.stringify({ out: output, crop: [plan.x, plan.y], fadeIn: start, strength: Number(opt.strength) }));
    return 0;
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    return 1;
  }
}

function usage() {
  console.error("usage: node wash.mjs <video folder> [--strength 0.07] [--in build/clean.mp4] [--out short.mp4]");
  return 2;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
