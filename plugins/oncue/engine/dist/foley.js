"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inputCount = exports.slotBase = exports.DEFAULT_MIN_GAP = exports.TRANSITION_OFFSET = void 0;
exports.defaultRole = defaultRole;
exports.slotShown = slotShown;
exports.loadFoley = loadFoley;
exports.placeFoley = placeFoley;
exports.foleyGraph = foleyGraph;
exports.withFoley = withFoley;
/**
 * Foley: short sound effects placed on a video's cue words and scene changes, read from a `foley.json` beside
 * short.json and mixed over the voiceover (and any background music) by `video --foley`.
 *
 * The effects themselves are rendered once, by the foley skill with earshot, into files the kit names. The engine
 * never renders a sound: it places each file so its sync point (its first sample, or its loudest moment for a whoosh
 * or a hit) lands on the moment, at the kit's level. Placement is worked out from the timeline on every render, so a
 * new voiceover or a changed cue moves the sounds with it.
 */
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
/** The scene change lands about 0.1 s in: the outgoing scene fades from 0.12 s before the change, the next in over 0.4 s. */
exports.TRANSITION_OFFSET = 0.1;
exports.DEFAULT_MIN_GAP = 0.25;
/**
 * The default role for a slot, by its id prefix. Kept sparse on purpose: a headline hit to open, a tick when a card,
 * row, step or tile lands, a pop when a chat message appears, and a success sound on the call to action. Subtitles,
 * kickers, captions, html cues and the beat's first word (`line`) get nothing.
 */
function defaultRole(slot, kind) {
    if (kind === "html")
        return null;
    const base = (0, exports.slotBase)(slot);
    if (kind === "hook" && slot === "headline")
        return "title";
    if (kind === "cta" && slot === "pill")
        return "success";
    if (base === "turn" || (kind === "code" && slot === "review"))
        return "pop";
    if (["item", "tile", "step", "row", "moment"].includes(base) || ["card", "result", "media", "image"].includes(slot) || (kind === "code" && slot === "code"))
        return "tick";
    return null;
}
/**
 * Whether the element behind a slot is on screen. `cues.ts` lists optional slots (a CTA's pill, a steps scene's
 * result, a hook's sub) whether or not the scene has them, and the timeline still gives each a time, so a sound
 * there would play over nothing.
 */
function slotShown(scene, slot) {
    switch (scene.kind) {
        case "hook": return slot !== "sub" || scene.sub !== undefined;
        case "card": return (slot !== "meta" || scene.card.meta !== undefined) && (slot !== "tags" || (scene.card.tags?.length ?? 0) > 0);
        case "steps": return slot !== "result" || scene.result !== undefined;
        case "image":
        case "screen": return slot !== "caption" || scene.caption !== undefined;
        case "picture": return (slot !== "title" || scene.title !== undefined) && (slot !== "caption" || scene.caption !== undefined) && (slot !== "camera" || scene.camera !== undefined);
        case "code": return (slot !== "focus" || scene.code.some((l) => l.focus)) && (slot !== "review" || scene.review != null) && (slot !== "caption" || scene.caption != null);
        case "clip": return slot !== "caption" || scene.caption !== undefined;
        case "cta": return (slot !== "pill" || scene.pill !== undefined) && (slot !== "sub" || scene.sub !== undefined) && (slot !== "follow" || scene.follow !== undefined);
        default: return true;
    }
}
/** `item3` → `item`; ids without a number are their own base. */
const slotBase = (slot) => slot.replace(/\d+$/, "");
exports.slotBase = slotBase;
/** Reads and validates foley.json. Every message names the field, so a hand edit is easy to fix. */
function loadFoley(path) {
    const file = (0, node_path_1.resolve)(path);
    if (!(0, node_fs_1.existsSync)(file))
        throw new Error(`No such foley file: ${file}`);
    let raw;
    try {
        raw = JSON.parse((0, node_fs_1.readFileSync)(file, "utf8"));
    }
    catch (e) {
        throw new Error(`foley.json: not valid JSON (${e.message})`);
    }
    const dir = (0, node_path_1.dirname)(file);
    const o = obj(raw, "foley.json");
    if (o["foley"] !== 1)
        throw new Error("foley.json foley: must be 1 (the schema version)");
    const kitRaw = obj(o["kit"], "foley.json kit");
    const kit = {};
    for (const [role, v] of Object.entries(kitRaw)) {
        const p = `foley.json kit.${role}`;
        const s = obj(v, p);
        const f = str(s["file"], `${p}.file`);
        if (!(0, node_fs_1.existsSync)((0, node_path_1.resolve)(dir, f)))
            throw new Error(`${p}.file: no such file ${(0, node_path_1.resolve)(dir, f)}`);
        const align = s["align"] ?? "onset";
        if (align !== "onset" && align !== "peak")
            throw new Error(`${p}.align: must be onset or peak`);
        const sound = { file: f, gain: num(s["gain"] ?? 0, `${p}.gain`, -60, 12), align, peak: num(s["peak"] ?? 0, `${p}.peak`, 0, 30) };
        if (s["lowpass"] !== undefined)
            sound.lowpass = num(s["lowpass"], `${p}.lowpass`, 200, 20000);
        if (s["maxSeconds"] !== undefined)
            sound.maxSeconds = num(s["maxSeconds"], `${p}.maxSeconds`, 0.05, 30);
        if (sound.align === "peak" && sound.maxSeconds !== undefined && sound.maxSeconds <= sound.peak) {
            throw new Error(`${p}.maxSeconds: must be longer than its peak (${sound.peak} s), or the cut-off removes the moment it is placed by`);
        }
        kit[role] = sound;
    }
    const role = (v, p) => {
        if (v === null)
            return null;
        const r = str(v, p);
        if (!(r in kit))
            throw new Error(`${p}: "${r}" is not in the kit; use one of ${Object.keys(kit).join(", ") || "(empty kit)"} or null`);
        return r;
    };
    const roles = (v, p) => Object.fromEntries(Object.entries(obj(v ?? {}, p)).map(([k, r]) => [k, role(r, `${p}.${k}`)]));
    const beatsRaw = obj(o["beats"] ?? {}, "foley.json beats");
    const beats = {};
    for (const [n, v] of Object.entries(beatsRaw)) {
        if (!/^[1-9]\d*$/.test(n))
            throw new Error(`foley.json beats.${n}: beats are numbered from 1, as check prints them`);
        beats[n] = roles(v, `foley.json beats.${n}`);
    }
    const foley = {
        foley: 1,
        kit,
        transition: "transition" in o ? role(o["transition"], "foley.json transition") : ("whoosh" in kit ? "whoosh" : null),
        slots: roles(o["slots"], "foley.json slots"),
        beats,
        minGap: num(o["minGap"] ?? exports.DEFAULT_MIN_GAP, "foley.json minGap", 0, 5),
    };
    return { foley, dir };
}
/**
 * Every take, in time order. A beat override wins over `slots`, which wins over the defaults; a role the kit lacks
 * is skipped, so a kit without a pop simply leaves chat turns quiet. Beats past the end of the spec are reported.
 */
function placeFoley(tl, scenes, foley) {
    const warnings = [];
    for (const n of Object.keys(foley.beats)) {
        if (Number(n) > tl.scenes.length)
            warnings.push(`foley.json beats.${n}: the video has ${tl.scenes.length} beats`);
    }
    const wanted = [];
    tl.scenes.forEach((scene, i) => {
        const beat = i + 1;
        const own = foley.beats[String(beat)] ?? {};
        if (own["*"] === null)
            return;
        const pick = (slot, fallback) => {
            if (slot in own)
                return own[slot] ?? null;
            const base = (0, exports.slotBase)(slot);
            if (slot in foley.slots)
                return foley.slots[slot] ?? null;
            if (base in foley.slots)
                return foley.slots[base] ?? null;
            return fallback;
        };
        if (i > 0) {
            const r = "transition" in own ? own["transition"] ?? null : foley.transition;
            if (r)
                wanted.push({ role: r, beat, slot: "transition", at: scene.start + exports.TRANSITION_OFFSET });
        }
        const sc = scenes[i];
        const kind = sc?.kind ?? "html";
        for (const [slot, at] of Object.entries(scene.cues)) {
            if (slot === "line" || (sc && !slotShown(sc, slot)))
                continue;
            const r = pick(slot, defaultRole(slot, kind));
            if (r)
                wanted.push({ role: r, beat, slot, at });
        }
    });
    wanted.sort((a, b) => a.at - b.at);
    const last = new Map();
    const placements = [];
    for (const w of wanted) {
        const sound = foley.kit[w.role];
        if (!sound)
            continue;
        const prev = last.get(w.role);
        if (prev !== undefined && w.at - prev < foley.minGap)
            continue;
        last.set(w.role, w.at);
        const sync = sound.align === "peak" ? sound.peak : 0;
        placements.push({ ...w, at: round3(w.at), start: round3(Math.max(0, w.at - sync)), trim: round3(Math.max(0, sync - w.at)), gain: sound.gain });
    }
    return { placements, warnings };
}
/**
 * The ffmpeg inputs and filter that turn placements into one stereo stream labelled `[fx]`. Each kit file is one
 * input, numbered from `first`; it is cleaned once (a 5 ms fade in and 60 ms fade out so no take clicks, the
 * optional low-pass and cut-off) and split for its takes, each delayed to its start and set to its level.
 */
function foleyGraph(foley, dir, placements, first) {
    const roles = [...new Set(placements.map((p) => p.role))];
    if (!roles.length)
        return null;
    const inputs = [];
    const chains = [];
    const takes = [];
    roles.forEach((role, r) => {
        const s = foley.kit[role];
        const mine = placements.filter((p) => p.role === role);
        inputs.push("-i", (0, node_path_1.resolve)(dir, s.file));
        const clean = [
            "aresample=44100", "aformat=sample_fmts=fltp:channel_layouts=stereo",
            ...(s.maxSeconds ? [`atrim=0:${s.maxSeconds}`] : []),
            ...(s.lowpass ? [`lowpass=f=${s.lowpass}`] : []),
            "afade=t=in:d=0.005", "areverse", "afade=t=in:d=0.06", "areverse",
        ].join(",");
        const labels = mine.map((_, k) => `[f${r}_${k}]`);
        chains.push(`[${first + r}:a]${clean},asplit=${mine.length}${labels.join("")}`);
        mine.forEach((p, k) => {
            const out = `[t${r}_${k}]`;
            // A front trim cuts off the take's 5 ms fade in, so it gets a new one at the cut.
            const cut = p.trim > 0 ? `atrim=start=${p.trim},asetpts=PTS-STARTPTS,afade=t=in:d=0.005,` : "";
            chains.push(`${labels[k]}${cut}adelay=${Math.round(p.start * 1000)}:all=1,volume=${p.gain}dB${out}`);
            takes.push(out);
        });
    });
    chains.push(takes.length === 1 ? `${takes[0]}anull[fx]` : `${takes.join("")}amix=inputs=${takes.length}:duration=longest:normalize=0[fx]`);
    return { inputs, filter: chains.join(";") };
}
/**
 * Lays the effects over a finished base graph (voice, music, or the silent track) whose output is `[a]`. The base
 * is made stereo (a mono voice copied to both channels, as the music mix does, so it keeps its level), mixed with
 * `[fx]` without normalizing, and limited at the music mix's -1.5 dBFS ceiling.
 */
function withFoley(base, fx, monoBase) {
    const stereo = monoBase ? "pan=stereo|c0=c0|c1=c0" : "aformat=channel_layouts=stereo";
    return {
        inputs: [...base.inputs, ...fx.inputs],
        filter: `${base.filter.replace(/\[a\]$/, "[base]")};${fx.filter};[base]aresample=44100,${stereo}[b];` +
            `[b][fx]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.841:level=false[a]`,
    };
}
/** How many inputs a graph's argument list opens. */
const inputCount = (args) => args.filter((a) => a === "-i").length;
exports.inputCount = inputCount;
const round3 = (n) => Math.round(n * 1000) / 1000;
function obj(v, path) {
    if (typeof v !== "object" || v === null || Array.isArray(v))
        throw new Error(`${path}: must be an object`);
    return v;
}
function str(v, path) {
    if (typeof v !== "string" || !v.trim())
        throw new Error(`${path}: must be a non-empty string`);
    return v;
}
function num(v, path, min, max) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max)
        throw new Error(`${path}: must be a number from ${min} to ${max}`);
    return v;
}
