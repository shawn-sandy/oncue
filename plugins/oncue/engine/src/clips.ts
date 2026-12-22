/** Clip beats: checks each clip with ffprobe and unpacks it into frames, so capture stays a pure function of time. */
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import type { LoadedSpec } from "./spec";
import type { Timeline } from "./timeline";

export const CLIP_FPS = 30;
/** Seconds past the scene's end that it is still on screen, fading out (render.ts). */
const HANDOVER = 0.3;

const run = (cmd: "ffmpeg" | "ffprobe", args: string[]): string => {
  try { return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); }
  catch (e) {
    const err = e as NodeJS.ErrnoException & { stderr?: string };
    throw new Error(err.code === "ENOENT" ? `${cmd} is not installed; clip beats need it` : (err.stderr ?? err.message).trim().split("\n")[0]);
  }
};

/** Throws, naming the field, unless every clip beat's file holds a video stream. */
export function checkClips({ spec, dir }: LoadedSpec): void {
  spec.lines.forEach((l, i) => {
    if (l.scene.kind !== "clip") return;
    const file = resolve(dir, l.scene.src);
    const bad = (why: string): never => { throw new Error(`short.json lines[${i}].scene.src: cannot be read as a video (${why}): ${file}`); };
    let out = "";
    try { out = run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_type", "-of", "csv=p=0", file]); }
    catch (e) { bad((e as Error).message); }
    if (!out.includes("video")) bad("it has no video stream");
  });
}

/**
 * Unpacks what each clip beat shows into <scenesDir>/clips/beat-N/, cropped to fill the frame, and records the frame
 * count on the timeline for render.ts. A clip longer than its beat is cut off; a shorter one holds its last frame.
 */
export function unpackClips({ spec, dir }: LoadedSpec, scenesDir: string, tl: Timeline): void {
  rmSync(join(scenesDir, "clips"), { recursive: true, force: true });
  const { width, height } = spec.format;
  spec.lines.forEach((l, i) => {
    if (l.scene.kind !== "clip") return;
    const timing = tl.scenes[i]!;
    const seconds = Math.max(1 / CLIP_FPS, timing.end + HANDOVER - (timing.cues["clip"] ?? timing.start));
    const out = join(scenesDir, "clips", `beat-${i + 1}`);
    mkdirSync(out, { recursive: true });
    run("ffmpeg", ["-v", "error", "-i", resolve(dir, l.scene.src), "-t", seconds.toFixed(3), "-an",
      "-vf", `fps=${CLIP_FPS},scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`,
      "-q:v", "2", join(out, "%05d.jpg")]);
    const count = readdirSync(out).length;
    if (!count) throw new Error(`short.json lines[${i}].scene.src: has no frames to show`);
    timing.clip = { count, fps: CLIP_FPS };
  });
}

/** The clip's last frame as JPEG bytes, for the deck. */
export function lastFrame(file: string): Buffer {
  // Every frame of the final second is written over the same output, so what is left is the last one.
  return execFileSync("ffmpeg", ["-v", "error", "-sseof", "-1", "-i", file, "-update", "1", "-q:v", "2", "-c:v", "mjpeg", "-f", "image2pipe", "-"], { maxBuffer: 1 << 28 });
}
