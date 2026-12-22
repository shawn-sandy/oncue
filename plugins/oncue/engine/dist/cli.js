#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const art_1 = require("./art");
const assemble_1 = require("./assemble");
const cover_1 = require("./cover");
const sheet_1 = require("./sheet");
const clips_1 = require("./clips");
const capture_1 = require("./capture");
const foley_1 = require("./foley");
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
        if (a === "--approved" || a === "--motion" || a === "--json")
            opt[a.slice(2)] = "true";
        else if (a.startsWith("--")) {
            // A value option followed by another option, or by nothing, stops here: an empty value would let --audio fall
            // back to a silent preview or --out to the current folder instead of reporting the mistake.
            const next = argv[i + 1];
            if (next === undefined || next.startsWith("--"))
                throw new Error(`${a} needs a value, got ""${next === undefined ? "" : ` (${next} is the next option)`}\n${readHelp()}`);
            opt[a.slice(2)] = next;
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
async function prepare(loaded, opt) {
    const build = (0, node_path_1.join)(loaded.dir, "build");
    (0, node_fs_1.mkdirSync)(build, { recursive: true });
    const html = await (0, scenes_1.writeScenes)(loaded, (0, node_path_1.join)(build, "scenes"), ENGINE);
    const { tl, audio } = timeline(loaded, opt);
    (0, clips_1.unpackClips)(loaded, (0, node_path_1.join)(build, "scenes"), tl);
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
        if (f.covers)
            console.warn(`warning: scene ${f.scene} (${kind}) covers the cover wash; give its full-frame element a transparent background (.st-frame{background:transparent}) so theme.wash shows through.`);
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
    if (cmd === "cover")
        return coverCommand((0, node_path_1.resolve)(specFile), opt);
    if (cmd === "art")
        return artCommand((0, node_path_1.resolve)(specFile), opt);
    // Never leave a page from an earlier spec to be mistaken for this run's, even when validation below fails.
    const reviewPage = (0, node_path_1.join)((0, node_path_1.dirname)((0, node_path_1.resolve)(specFile)), "build", "stills", "index.html");
    if (cmd === "stills")
        (0, node_fs_1.rmSync)(reviewPage, { force: true });
    const loaded = (0, spec_1.loadSpec)((0, node_path_1.resolve)(specFile));
    await (0, spec_1.checkPictures)(loaded);
    (0, clips_1.checkClips)(loaded);
    // A hook that opens on a story cover: its cover.json is checked in this video's brand, with its pictures.
    for (const { beat, loaded: lc } of (0, cover_1.storyCovers)(loaded))
        for (const w of [...lc.warnings, ...await (0, cover_1.checkCoverPictures)(lc)])
            console.warn(`warning: beat ${beat + 1}'s story cover: ${w}`);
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
            const at = stillsAt(opt["at"]);
            const p = await prepare(loaded, opt);
            const times = at ?? (0, timeline_1.stillTimes)(p.tl);
            const dir = (0, node_path_1.join)(p.build, "stills");
            (0, node_fs_1.mkdirSync)(dir, { recursive: true });
            const { files, fit } = await (0, capture_1.renderStills)(p.html, p.tl, p.size, dir, times);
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
            reportFit(p.build, spec, await (0, capture_1.renderVideo)(p.html, p.tl, p.size, out, p.audio, 30, music, fx));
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
/** The cover route: checks cover.json and its pictures, then renders each format and warns about any title shrunk to fit. */
async function coverCommand(file, opt) {
    if (!(0, node_fs_1.existsSync)(file))
        throw new Error(`No such file: ${file}\n${readHelp()}`);
    const loaded = (0, cover_1.loadCover)(file);
    for (const w of [...loaded.warnings, ...await (0, cover_1.checkCoverPictures)(loaded)])
        console.warn("warning:", w);
    const out = (0, node_path_1.resolve)(opt["out"] ?? (0, node_path_1.join)(loaded.dir, "cover"));
    const formats = (0, cover_1.parseFormats)(opt["formats"]);
    const results = await (0, cover_1.renderCover)(loaded, out, ENGINE, { ...(formats ? { formats } : {}), motion: "motion" in opt });
    for (const r of results) {
        console.log(`${r.format.padEnd(5)} ${r.png}${r.mp4 ? `\n      ${r.mp4}` : ""}`);
        if (!r.fits)
            console.warn(`warning: ${r.format}: the title and tagline still overflow at ${r.scale}×; shorten them.`);
        else if (r.scale < 1)
            console.warn(`warning: ${r.format}: the title was shrunk to ${r.scale}× to fit; a shorter title shows full size.`);
    }
}
/**
 * The art route: prints the prompt for one generated picture from the project's brand (a short.json's, or a standalone
 * cover.json's), so every picture in a project follows the same style, colours and avoid list.
 */
function artCommand(file, opt) {
    if (!(0, node_fs_1.existsSync)(file))
        throw new Error(`No such file: ${file}\n${readHelp()}`);
    const shot = opt["shot"] ?? "";
    if (!shot.trim())
        throw new Error('art needs --shot "<what the picture shows>", such as --shot "a commuter running for a night train"');
    const raw = JSON.parse((0, node_fs_1.readFileSync)(file, "utf8"));
    let brand, frame;
    if (Array.isArray(raw.lines)) {
        const { spec } = (0, spec_1.loadSpec)(file);
        brand = spec.brand;
        frame = (0, spec_1.stageFor)(spec.format).wide ? "16:9" : "9:16";
    }
    else {
        brand = (0, cover_1.loadCoverBrand)(file); // the cover's pictures need not exist yet: this prompt is what makes them
        frame = "cover";
    }
    if (opt["frame"] !== undefined) {
        if (!Object.hasOwn(art_1.ART_FRAMES, opt["frame"]))
            throw new Error(`--frame must be one of ${Object.keys(art_1.ART_FRAMES).join(", ")}, got "${opt["frame"]}"`);
        frame = opt["frame"];
    }
    if (!brand.art)
        console.warn("warning: brand.art is not set, so the prompt has no style; ask the person for one (editorial-photo, flat-vector, clean-3d, line-art or print) and save it in brand.art.");
    const p = (0, art_1.artPrompt)({ shot, art: brand.art, colors: brand.colors, frame });
    console.log("json" in opt ? JSON.stringify({ frame, style: brand.art?.style ?? null, ...p }, null, 2) : p.prompt);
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
/** `--at` as times in seconds, each a finite number of 0 or more; undefined when the option is absent. */
function stillsAt(value) {
    if (value === undefined)
        return undefined;
    return value.split(",").map((s) => {
        const n = Number(s);
        if (!s.trim() || !Number.isFinite(n) || n < 0)
            throw new Error(`--at takes times in seconds of 0 or more, such as --at 1,5,9; "${s}" is not one`);
        return n;
    });
}
/** `--fade` as seconds from 0 to 5. An empty value, such as --fade "", is an error, not 0. */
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
        "       node dist/cli.js cover <cover.json> [--formats 9:16,4:5,1:1,16:9] [--motion] [--out folder]   the story's cover as PNGs, and loops with --motion\n" +
        "       node dist/cli.js art <short.json|cover.json> --shot \"<what it shows>\" [--frame cover|9:16|16:9|1:1] [--json]   the prompt for one generated picture, from brand.art\n" +
        "       node dist/cli.js import <deck.pptx|.odp|.pdf> [--out folder] [--pages folder] | narration <folder> [--approved] | assemble <folder> [--out file] [--fade seconds]";
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
