"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rolesOf = void 0;
exports.bubbleBox = bubbleBox;
exports.enableFor = enableFor;
exports.hostFilter = hostFilter;
exports.hostSkipReason = hostSkipReason;
/**
 * Draws a generated presenter into the video. The host clip (from the host skill) is one take of the whole voiceover,
 * so its time is the voiceover's: delayed by the timeline's lead, it lines up with every word. ffmpeg lays it over the
 * captured frames after capture, which keeps scene rendering a pure function of time:
 *   - `host` beats show the clip full frame, cropped to cover it;
 *   - `broll` beats show it in a round bubble in a top corner, ringed in the brand accent;
 *   - beats with no role show the scene alone.
 */
const node_crypto_1 = require("node:crypto");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
/** Seconds the clip's last frame is held, so the host stays on screen through the timeline's tail after the last word. */
const HOLD = 5;
/** The bubble's diameter and top-left corner, in output pixels: about a quarter of the short side, in from the edge. */
function bubbleBox(size, corner) {
    const short = Math.min(size.width, size.height);
    const d = 2 * Math.round(short * 0.13); // even, for yuv420p
    const ring = 2 * Math.max(2, Math.round(short * 0.004));
    const margin = Math.round(short * 0.045);
    const x = corner === "top-right" ? size.width - d - ring - margin : margin;
    return { d, ring, x, y: margin };
}
/** An ffmpeg `enable` expression true during the beats with `role`, or null when none have it. */
function enableFor(roles, tl, role) {
    const spans = roles.flatMap((r, i) => {
        const s = tl.scenes[i];
        return r === role && s ? [`between(t,${s.start.toFixed(3)},${s.end.toFixed(3)})`] : [];
    });
    return spans.length ? spans.join("+") : null;
}
/** A crop that fills a `d`×`d` square from the clip, keeping the face: the top of a portrait clip, the middle of a wide one. */
function squareCrop(clip, d) {
    return clip.height >= clip.width
        ? `scale=${d}:-2,crop=${d}:${d}:0:'min(ih-${d},ih*0.08)'`
        : `scale=-2:${d},crop=${d}:${d}:'(iw-${d})/2':0`;
}
/** The round-mask expression for a square of side `d`: opaque inside the circle, clear outside. */
const circle = (d) => `if(lte(hypot(X-${d / 2},Y-${d / 2}),${d / 2 - 1}),255,0)`;
function hostFilter(host, tl, size, fps, input, ends = {}) {
    const start = ends.base ?? "0:v", out = ends.out ?? "v", pixfmt = ends.pixfmt ?? "yuv420p";
    const plainGraph = `[${start}]format=${pixfmt}[${out}]`;
    if (!host)
        return plainGraph;
    const full = enableFor(host.roles, tl, "host");
    const bub = host.bubble === "none" ? null : enableFor(host.roles, tl, "broll");
    if (!full && !bub)
        return plainGraph;
    const parts = [];
    const outs = [full && "hf", bub && "hb"].filter((x) => Boolean(x));
    parts.push(`[${input}:v]setpts=PTS-STARTPTS+${(ends.offset ?? tl.lead).toFixed(3)}/TB,fps=${fps},tpad=stop_mode=clone:stop_duration=${HOLD}${outs.length > 1 ? `,split=2[${outs.join("][")}]` : `[${outs[0]}]`}`);
    let base = start;
    if (full) {
        parts.push(`[hf]scale=${size.width}:${size.height}:force_original_aspect_ratio=increase,crop=${size.width}:${size.height},setsar=1[full]`);
        parts.push(`[${base}][full]overlay=0:0:enable='${full}':eof_action=pass[v1]`);
        base = "v1";
    }
    if (bub && host.bubble !== "none") {
        const b = bubbleBox(size, host.bubble);
        const outer = b.d + b.ring;
        // The ring is cut from the same frames as the face, so the two always carry the same timestamps.
        parts.push(`[hb]${squareCrop(host.clipSize, b.d)},split=2[f1][f2]`);
        parts.push(`[f1]format=yuva420p,geq=lum='p(X,Y)':cb='p(X,Y)':cr='p(X,Y)':a='${circle(b.d)}'[face]`);
        parts.push(`[f2]pad=${outer}:${outer}:${b.ring / 2}:${b.ring / 2},drawbox=c=${host.accent}:t=fill,format=yuva420p,geq=lum='p(X,Y)':cb='p(X,Y)':cr='p(X,Y)':a='${circle(outer)}'[ring]`);
        parts.push(`[ring][face]overlay=${b.ring / 2}:${b.ring / 2}[bubble]`);
        parts.push(`[${base}][bubble]overlay=${b.x}:${b.y}:enable='${bub}':eof_action=pass[v2]`);
        base = "v2";
    }
    parts.push(`[${base}]format=${pixfmt}[${out}]`);
    return parts.join(";");
}
/**
 * Why a host clip should not be drawn, or null when it should. The clip is lip-synced to one recording, so it is
 * drawn only in a voiced render, and only when host-clip.json (written by the host skill) matches that recording.
 */
function hostSkipReason(clip, audio) {
    if (!audio)
        return "the host is drawn only in a voiced render (--words and --audio); this preview shows the scenes alone";
    if (!(0, node_fs_1.existsSync)(clip))
        return `the host clip is missing: ${clip}`;
    const record = (0, node_path_1.join)((0, node_path_1.dirname)(clip), "host-clip.json");
    if (!(0, node_fs_1.existsSync)(record))
        return null;
    const { voiceover } = JSON.parse((0, node_fs_1.readFileSync)(record, "utf8"));
    const now = (0, node_crypto_1.createHash)("sha256").update((0, node_fs_1.readFileSync)(audio)).digest("hex");
    return voiceover && voiceover !== now ? "the host clip was made from a different voiceover; render it again with the host skill" : null;
}
/** Each beat's role, for HostOverlay. */
const rolesOf = (spec) => spec.lines.map((l) => l.role);
exports.rolesOf = rolesOf;
