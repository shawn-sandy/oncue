"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CLIP_FPS = void 0;
exports.checkClips = checkClips;
exports.unpackClips = unpackClips;
exports.lastFrame = lastFrame;
/** Clip beats: checks each clip with ffprobe and unpacks it into frames, so capture stays a pure function of time. */
const node_child_process_1 = require("node:child_process");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
exports.CLIP_FPS = 30;
/** Seconds past the scene's end that it is still on screen, fading out (render.ts). */
const HANDOVER = 0.3;
const run = (cmd, args) => {
    try {
        return (0, node_child_process_1.execFileSync)(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    }
    catch (e) {
        const err = e;
        throw new Error(err.code === "ENOENT" ? `${cmd} is not installed; clip beats need it` : (err.stderr ?? err.message).trim().split("\n")[0]);
    }
};
/** Throws, naming the field, unless every clip beat's file holds a video stream. */
function checkClips({ spec, dir }) {
    spec.lines.forEach((l, i) => {
        if (l.scene.kind !== "clip")
            return;
        const file = (0, node_path_1.resolve)(dir, l.scene.src);
        const bad = (why) => { throw new Error(`short.json lines[${i}].scene.src: cannot be read as a video (${why}): ${file}`); };
        let out = "";
        try {
            out = run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_type", "-of", "csv=p=0", file]);
        }
        catch (e) {
            bad(e.message);
        }
        if (!out.includes("video"))
            bad("it has no video stream");
    });
}
/**
 * Unpacks what each clip beat shows into <scenesDir>/clips/beat-N/, cropped to fill the frame, and records the frame
 * count on the timeline for render.ts. A clip longer than its beat is cut off; a shorter one holds its last frame.
 */
function unpackClips({ spec, dir }, scenesDir, tl) {
    (0, node_fs_1.rmSync)((0, node_path_1.join)(scenesDir, "clips"), { recursive: true, force: true });
    const { width, height } = spec.format;
    spec.lines.forEach((l, i) => {
        if (l.scene.kind !== "clip")
            return;
        const timing = tl.scenes[i];
        const seconds = Math.max(1 / exports.CLIP_FPS, timing.end + HANDOVER - (timing.cues["clip"] ?? timing.start));
        const out = (0, node_path_1.join)(scenesDir, "clips", `beat-${i + 1}`);
        (0, node_fs_1.mkdirSync)(out, { recursive: true });
        run("ffmpeg", ["-v", "error", "-i", (0, node_path_1.resolve)(dir, l.scene.src), "-t", seconds.toFixed(3), "-an",
            "-vf", `fps=${exports.CLIP_FPS},scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`,
            "-q:v", "2", (0, node_path_1.join)(out, "%05d.jpg")]);
        const count = (0, node_fs_1.readdirSync)(out).length;
        if (!count)
            throw new Error(`short.json lines[${i}].scene.src: has no frames to show`);
        timing.clip = { count, fps: exports.CLIP_FPS };
    });
}
/** The clip's last frame as JPEG bytes, for the deck. */
function lastFrame(file) {
    // Every frame of the final second is written over the same output, so what is left is the last one.
    return (0, node_child_process_1.execFileSync)("ffmpeg", ["-v", "error", "-sseof", "-1", "-i", file, "-update", "1", "-q:v", "2", "-c:v", "mjpeg", "-f", "image2pipe", "-"], { maxBuffer: 1 << 28 });
}
