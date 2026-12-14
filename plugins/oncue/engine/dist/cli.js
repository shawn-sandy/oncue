#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * oncue engine.
 *
 *   node dist/cli.js check    <short.json> [--words w.json]    validate; print the layout, beats, VO script, estimated length, low-contrast colour pairs and beats that would start too early; with --words, name each beat whose narration differs from that transcript and exit 1
 *   node dist/cli.js script   <short.json>                     print the voiceover script, one line per beat
 *   node dist/cli.js deck     <short.json> [--out deck.pptx]    native, editable PowerPoint, 9:16 or 16:9 (VO in speaker notes)
 *   node dist/cli.js stills   <short.json> [--words w.json --audio vo.mp3] [--at 1,5,9]   QA frames (default: one per scene, just before it fades out, plus build/stills/index.html showing them all; --at writes no page and removes an older one)
 *   node dist/cli.js video    <short.json> [--words w.json --audio vo.mp3] [--music track.mp3] [--foley foley.json] [--out short.mp4]
 *
 * A finished deck (.pptx, .odp or a PDF export) takes its own route, with no short.json; the original file is never changed:
 *
 *   node dist/cli.js import    <deck> [--out folder] [--pages folder]   page pictures, slides.json, narration.md and source-manifest.json
 *   node dist/cli.js narration <folder> [--approved]                    print the script, warnings and estimate; --approved fails until narration.md says approved: true
 *   node dist/cli.js assemble  <folder> [--out deck.mp4] [--fade seconds]              the MP4 from the pages and the recordings, or a silent preview without them
 *
 * The size comes from short.json's format: wider than tall renders the landscape layout, anything else the portrait one.
 * stills and video write build/fit.json and warn about any scene shrunk to fit its frame, and any html beat that leaves dead space.
 * Without --words/--audio, timings are estimated from the script and the video is silent: a preview.
 * --music mixes a background track under the voiceover: looped or trimmed to the video, faded, and lowered while the narrator
 * speaks. Without a voiceover it makes a music-only preview (preview-music.mp4). The engine never downloads music.
 * --foley lays sound effects from a foley.json kit on the cue words and scene changes, over the voice and any music, and
 * writes build/foley-takes.json listing every take. Without a voiceover or music it makes preview-foley.mp4. The engine never renders a sound.
 * Outputs go to build/ next to short.json unless --out is given.
 */
const node_child_process_1 = require("node:child_process");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const assemble_1 = require("./assemble");
const sheet_1 = require("./sheet");
const capture_1 = require("./capture");
const foley_1 = require("./foley");
const host_1 = require("./host");
const deck_1 = require("./deck");
const narration_1 = require("./narration");
const scenes_1 = require("./scenes");
const slides_1 = require("./slides");
const spec_1 = require("./spec");
const timeline_1 = require("./timeline");
const ENGINE = (0, node_path_1.resolve)(__dirname, "..");
function flags(argv) {
    const pos = [], opt = {};
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === "--approved")
            opt["approved"] = "true";
        else if (a.startsWith("--")) {
            opt[a.slice(2)] = argv[i + 1] ?? "";
            i++;
        }
        else
            pos.push(a);
    }
    return { pos, opt };
}
function timeline(loaded, opt) {
    const { words: w, audio: a } = opt;
    if ((w && !a) || (a && !w))
        throw new Error("Pass --words and --audio together (the transcript must be of that audio).");
    if (w && a) {
        const tl = (0, timeline_1.buildTimeline)(loaded.spec, (0, timeline_1.readWords)((0, node_path_1.resolve)(w)), (0, assemble_1.audioSeconds)((0, node_path_1.resolve)(a)));
        return { tl, audio: (0, node_path_1.resolve)(a) };
    }
    const est = (0, timeline_1.estimateWords)(loaded.spec);
    return { tl: (0, timeline_1.buildTimeline)(loaded.spec, est.words, est.seconds), audio: null };
}
/**
 * The presenter to draw, or null: only for a spec with a host, in a voiced render whose recording matches the clip.
 * Says once why a host is left out, so a preview without one is never a surprise.
 */
function hostFor(loaded, audio) {
    const h = loaded.spec.host;
    if (!h)
        return null;
    const roles = (0, host_1.rolesOf)(loaded.spec);
    if (!roles.some((r) => r !== undefined)) {
        console.warn("warning: short.json has a host but no beat has a role, so the host is not drawn; give beats role \"host\" or \"broll\".");
        return null;
    }
    const clip = (0, node_path_1.resolve)(loaded.dir, h.clip);
    const skip = (0, host_1.hostSkipReason)(clip, audio);
    if (skip) {
        console.warn(`note: ${skip}.`);
        return null;
    }
    const r = (0, node_child_process_1.spawnSync)("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "csv=p=0:s=x", clip], { encoding: "utf8" });
    const [size = "", seconds = ""] = r.stdout.trim().split("\n");
    const [width, height] = size.split("x").map(Number);
    const clipSeconds = Number(seconds);
    if (r.status !== 0 || !width || !height || !(clipSeconds > 0))
        throw new Error(`short.json host.clip: cannot read the video size and length of ${clip}`);
    return { clip, clipSize: { width, height }, clipSeconds, roles, bubble: h.bubble ?? "top-right", accent: loaded.spec.brand.colors.accent };
}
async function prepare(loaded, opt) {
    const build = (0, node_path_1.join)(loaded.dir, "build");
    (0, node_fs_1.mkdirSync)(build, { recursive: true });
    const html = await (0, scenes_1.writeScenes)(loaded, (0, node_path_1.join)(build, "scenes"), ENGINE);
    const { tl, audio } = timeline(loaded, opt);
    (0, node_fs_1.writeFileSync)((0, node_path_1.join)(build, "timeline.json"), JSON.stringify(tl, null, 2));
    for (const w of tl.warnings)
        console.warn("warning:", w);
    return { html, tl, audio, build, size: { width: loaded.spec.format.width, height: loaded.spec.format.height } };
}
/**
 * Below this share of the safe area's height, an html beat reads as a block with dead space under it.
 * Set from Serve513 003: its top-stacked beats measured 0.51 to 0.86, the same beats redesigned to fill 0.94 to 1.
 */
const MIN_FILL = 0.9;
/** Writes build/fit.json for tests and tools, and one warning per scene the fit guard shrank or an html beat left part empty, for people. */
function reportFit(build, spec, fit) {
    (0, node_fs_1.writeFileSync)((0, node_path_1.join)(build, "fit.json"), JSON.stringify(fit, null, 2));
    const { width, height } = spec.format;
    for (const f of fit) {
        const kind = spec.lines[f.scene - 1]?.scene.kind ?? "?";
        if (f.fill !== undefined && f.fill < MIN_FILL && f.scale >= 1) {
            console.warn(`warning: scene ${f.scene} (${kind}) spans ${Math.round(f.fill * 100)}% of its safe area's height, leaving dead space; give it a graphic that runs to the bottom of the safe area (see Fill the frame in the spec reference).`);
        }
        if (f.scale >= 1 && f.fits)
            continue;
        console.warn(`warning: scene ${f.scene} (${kind}) ${f.fits ? `shrunk to ${f.scale}×` : `still overflows at ${f.scale}×`} to fit ${width}×${height}; cut its copy to show it full size.`);
    }
}
async function main() {
    const [cmd, ...rest] = process.argv.slice(2);
    const { pos, opt } = flags(rest);
    const specFile = pos[0];
    if (!cmd || !specFile) {
        console.log(readHelp());
        process.exit(cmd ? 1 : 0);
    }
    if (cmd === "import" || cmd === "narration" || cmd === "assemble")
        return deckCommand(cmd, (0, node_path_1.resolve)(specFile), opt);
    // Never leave a page from an earlier spec to be mistaken for this run's, even when validation below fails.
    const reviewPage = (0, node_path_1.join)((0, node_path_1.dirname)((0, node_path_1.resolve)(specFile)), "build", "stills", "index.html");
    if (cmd === "stills")
        (0, node_fs_1.rmSync)(reviewPage, { force: true });
    const loaded = (0, spec_1.loadSpec)((0, node_path_1.resolve)(specFile));
    await (0, spec_1.checkPictures)(loaded);
    const { spec } = loaded;
    switch (cmd) {
        case "check": {
            const est = (0, timeline_1.estimateWords)(spec);
            const { wide } = (0, spec_1.stageFor)(spec.format);
            console.log(`format ${spec.format.width}×${spec.format.height}: ${wide ? "landscape" : "portrait"} layout\n`);
            spec.lines.forEach((l, i) => console.log(`${String(i + 1).padStart(2)} ${l.scene.kind.padEnd(5)}  ${l.vo}`));
            // An empty value means the path was left off; skipping the check then would pass an edited video.
            if ("words" in opt && !opt["words"])
                throw new Error("--words needs a transcript file, such as --words words.json");
            const drift = opt["words"] ? (0, timeline_1.narrationDiff)(spec, (0, timeline_1.readWords)((0, node_path_1.resolve)(opt["words"]))) : [];
            console.log(`\n${spec.lines.length} beats, about ${Math.round(est.seconds)}s of voiceover.${drift.length ? "" : " OK."}`);
            for (const w of [...(0, spec_1.contrastWarnings)(spec.brand.colors), ...(0, timeline_1.splitWarnings)(spec)])
                console.warn("warning:", w);
            if (!wide && est.seconds > 170)
                console.warn("warning: YouTube Shorts allow up to 3 minutes; this is close to or over the limit.");
            for (const entry of drift)
                console.log(`narration: ${entry}`);
            if (drift.length)
                process.exitCode = 1;
            return;
        }
        case "script":
            console.log(spec.lines.map((l) => l.vo).join("\n\n"));
            return;
        case "deck": {
            const out = (0, node_path_1.resolve)(opt["out"] ?? (0, node_path_1.join)(loaded.dir, "build", "deck.pptx"));
            (0, node_fs_1.mkdirSync)((0, node_path_1.resolve)(out, ".."), { recursive: true });
            const d = (0, deck_1.deckSize)(spec.format);
            if (Math.abs(d.width / d.height - spec.format.width / spec.format.height) > 0.01)
                console.log(`note: the deck is ${d.width}×${d.height} in (${d.width > d.height ? "landscape specs get 16:9" : "portrait and square specs get 9:16"}); ${spec.format.width}×${spec.format.height} applies to the video only.`);
            console.log("wrote", await (0, deck_1.writeDeck)(loaded, out));
            return;
        }
        case "stills": {
            const p = await prepare(loaded, opt);
            const times = opt["at"] ? opt["at"].split(",").map(Number) : (0, timeline_1.stillTimes)(p.tl);
            const dir = (0, node_path_1.join)(p.build, "stills");
            (0, node_fs_1.mkdirSync)(dir, { recursive: true });
            const { files, fit } = await (0, capture_1.renderStills)(p.html, p.tl, p.size, dir, times, hostFor(loaded, p.audio));
            for (const f of files)
                console.log(f);
            if (!opt["at"]) { // one frame per beat: also write the page that shows them all
                (0, node_fs_1.writeFileSync)(reviewPage, (0, sheet_1.contactSheetHtml)(spec, files.map((f) => (0, node_path_1.basename)(f)), p.tl));
                console.log(`review page: ${reviewPage}`);
            }
            reportFit(p.build, spec, fit);
            return;
        }
        case "video": {
            const music = musicFile(opt);
            const p = await prepare(loaded, opt);
            if (music) {
                const secs = (0, assemble_1.audioSeconds)(music);
                if (secs < p.tl.duration)
                    console.warn(`warning: the music is ${secs.toFixed(1)}s and the video ${p.tl.duration.toFixed(1)}s, so the track repeats; a track at least as long as the video avoids an audible join.`);
            }
            const fx = foleyFor(opt, spec, p.tl, p.build);
            const out = (0, node_path_1.resolve)(opt["out"] ?? (0, node_path_1.join)(p.build, (0, capture_1.videoName)(p.audio, music, fx !== null)));
            reportFit(p.build, spec, await (0, capture_1.renderVideo)(p.html, p.tl, p.size, out, p.audio, 30, music, fx, hostFor(loaded, p.audio)));
            return;
        }
        default:
            throw new Error(`Unknown command "${cmd}".\n${readHelp()}`);
    }
}
/** The deck route: these never load a short.json, and each one checks that the original deck is still unchanged. */
async function deckCommand(cmd, target, opt) {
    if (!(0, node_fs_1.existsSync)(target))
        throw new Error(`No such ${cmd === "import" ? "file" : "folder"}: ${target}\n${readHelp()}`);
    if (cmd === "import") {
        const out = (0, node_path_1.resolve)(opt["out"] ?? (0, node_path_1.join)((0, node_path_1.dirname)(target), `${(0, node_path_1.basename)(target, (0, node_path_1.extname)(target))}-video`));
        const slides = await (0, slides_1.importDeck)(target, out, opt["pages"]);
        const fresh = (0, narration_1.writeNarration)(out, slides);
        const bare = slides.filter((s) => !s.notes).length;
        console.log(`imported ${slides.length} slides into ${out}; the original is unchanged (source-manifest.json).`);
        console.log(fresh
            ? `wrote narration.md: ${slides.length - bare} from speaker notes, ${bare} without notes and waiting for a drafted line.`
            : "kept the existing narration.md; delete it and import again to start the narration over.");
        return;
    }
    (0, slides_1.verifySource)(target);
    if (cmd === "narration") {
        const report = (0, narration_1.narrationReport)(target);
        if ("approved" in opt && !report.approved)
            throw new Error("narration.md is not approved yet. The person reads it, then changes its first lines to say approved: true. Nothing is recorded before that.");
        console.log(report.out.join("\n"));
        for (const w of report.warnings)
            console.warn("warning:", w);
    }
    else
        await (0, assemble_1.assemble)(target, opt["out"], fadeSeconds(opt["fade"]));
    (0, slides_1.verifySource)(target);
}
/** `--foley` as a loaded kit placed on this timeline; writes build/foley-takes.json so the takes can be read and checked. */
function foleyFor(opt, spec, tl, build) {
    if (!("foley" in opt))
        return null;
    const value = opt["foley"] ?? "";
    if (!value.trim())
        throw new Error("--foley needs a kit file, such as --foley foley.json");
    const { foley, dir } = (0, foley_1.loadFoley)(value);
    const { placements, warnings } = (0, foley_1.placeFoley)(tl, spec.lines.map((l) => l.scene), foley);
    for (const w of warnings)
        console.warn("warning:", w);
    (0, node_fs_1.writeFileSync)((0, node_path_1.join)(build, "foley-takes.json"), JSON.stringify(placements, null, 2));
    console.log(`foley: ${placements.length} take(s) from ${new Set(placements.map((x) => x.role)).size} sound(s); listed in ${(0, node_path_1.join)(build, "foley-takes.json")}`);
    return { foley, dir, placements };
}
/** `--music` as an existing file. An empty value is an error: `flags` stores "" for an option with nothing after it. */
function musicFile(opt) {
    if (!("music" in opt))
        return null;
    const value = opt["music"] ?? "";
    if (!value.trim())
        throw new Error("--music needs an audio file, such as --music music.mp3");
    const file = (0, node_path_1.resolve)(value);
    if (!(0, node_fs_1.existsSync)(file))
        throw new Error(`No such music file: ${file}`);
    return file;
}
/** `--fade` as seconds from 0 to 5. An empty value is an error, not 0: `flags` stores "" for an option with nothing after it. */
function fadeSeconds(value) {
    if (value === undefined)
        return undefined;
    const n = Number(value);
    if (!value.trim() || !Number.isFinite(n) || n < 0 || n > 5)
        throw new Error(`--fade must be a number of seconds from 0 to 5, got "${value}"`);
    return n;
}
function readHelp() {
    return "usage: node dist/cli.js <check|script|deck|stills|video> <short.json> [--words words.json --audio vo.mp3] [--out file] [--at t1,t2]\n" +
        "       node dist/cli.js video <short.json> [--words words.json --audio vo.mp3] --music track.mp3   background music under the voiceover\n" +
        "       node dist/cli.js video <short.json> [--words words.json --audio vo.mp3] [--music track.mp3] --foley foley.json   sound effects on the cues\n" +
        "       node dist/cli.js check <short.json> --words words.json   also names each beat whose narration differs from the transcript, and exits 1\n" +
        "       node dist/cli.js import <deck.pptx|.odp|.pdf> [--out folder] [--pages folder] | narration <folder> [--approved] | assemble <folder> [--out file] [--fade seconds]";
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
