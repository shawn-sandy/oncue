"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.MUSIC = void 0;
exports.launchOptions = launchOptions;
exports.loadPlaywright = loadPlaywright;
exports.chromiumCandidates = chromiumCandidates;
exports.launchChromium = launchChromium;
exports.launchBrowser = launchBrowser;
exports.capturePages = capturePages;
exports.captureInOrder = captureInOrder;
exports.videoName = videoName;
exports.channelsOf = channelsOf;
exports.audioGraph = audioGraph;
exports.soundGraph = soundGraph;
exports.renderVideo = renderVideo;
exports.renderStills = renderStills;
/** Steps the scenes page frame by frame in headless Chromium and encodes the frames with ffmpeg. */
const node_child_process_1 = require("node:child_process");
const node_fs_1 = require("node:fs");
const node_os_1 = require("node:os");
const node_path_1 = require("node:path");
const node_url_1 = require("node:url");
const foley_1 = require("./foley");
/**
 * Select a host-provided browser without changing Playwright's default when no override is set. webgl adds the two
 * flags a Three.js backdrop needs: three's ES modules load from file:// only with file access, and GPU-less hosts
 * need software WebGL. Pages without a backdrop launch exactly as before.
 */
function launchOptions(env = process.env, webgl = false) {
    const executablePath = env.ONCUE_CHROMIUM_PATH;
    return { ...(executablePath ? { executablePath } : {}), ...(webgl ? { args: ["--allow-file-access-from-files", "--enable-unsafe-swiftshader"] } : {}) };
}
async function loadPlaywright() {
    try {
        return await Promise.resolve().then(() => __importStar(require("playwright")));
    }
    catch {
        throw new Error("Playwright is not installed. Run npm install --save-dev playwright in the engine folder, then use ONCUE_CHROMIUM_PATH for an installed Chromium or run npx playwright install chromium.");
    }
}
/** Find existing browser executables on the session PATH; never install or download a browser here. */
function chromiumCandidates(env = process.env) {
    const names = process.platform === "win32" ? ["chromium.exe", "chrome.exe"] : ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable"];
    const paths = (env.PATH ?? env.Path ?? "").split(node_path_1.delimiter).filter(Boolean);
    const candidates = new Set();
    for (const dir of paths)
        for (const name of names) {
            const file = (0, node_path_1.resolve)(dir, name);
            try {
                (0, node_fs_1.accessSync)(file, node_fs_1.constants.X_OK);
                if ((0, node_fs_1.statSync)(file).isFile())
                    candidates.add(file);
            }
            catch { /* absent or not executable */ }
        }
    return [...candidates];
}
/** Preserve Playwright's matched default first. Only a missing default binary permits automatic fallback. */
async function launchChromium(chromium, env = process.env, webgl = false) {
    const opts = launchOptions(env, webgl);
    try {
        return await chromium.launch(opts);
    }
    catch (error) {
        if (opts.executablePath) {
            throw new Error(`ONCUE_CHROMIUM_PATH="${opts.executablePath}" could not launch. Fix the path or unset the override: ${String(error)}`, { cause: error });
        }
        // Other failures (permissions, crashes, incompatible launch flags) are not missing-browser errors.
        if (!/Executable doesn't exist at/i.test(String(error)))
            throw error;
        const failures = [];
        for (const executablePath of chromiumCandidates(env)) {
            try {
                return await chromium.launch({ ...opts, executablePath });
            }
            catch (e) {
                failures.push(`${executablePath}: ${String(e).split("\n")[0]}`);
            }
        }
        throw new Error(`No launchable Chromium found: Playwright's browser is missing.${failures.length ? " Tried " + failures.join("; ") + "." : " No executable found on PATH."} Set ONCUE_CHROMIUM_PATH to a verified installed browser, or install Playwright Chromium where permitted. Text planning and decks do not require Chromium.`, { cause: error });
    }
}
/** Shared launch route for stills, video, covers and diagram screenshots. */
async function launchBrowser(webgl = false) {
    const { chromium } = await loadPlaywright();
    return launchChromium(chromium, process.env, webgl);
}
/**
 * How many browser pages draw video frames at once. renderAt(t) is a pure function of time, so any page can draw any
 * frame; Chromium's raster can still carry a trace of the frame drawn just before, at most a few brightness levels.
 * ONCUE_CAPTURE_PAGES overrides the default of half the CPU cores, capped at 4.
 */
function capturePages(env = process.env) {
    const raw = env.ONCUE_CAPTURE_PAGES;
    if (raw === undefined || raw === "")
        return Math.max(1, Math.min(4, Math.floor((0, node_os_1.availableParallelism)() / 2)));
    const n = /^\d+$/.test(raw) ? Number(raw) : NaN; // digits only: Number() alone accepts "0x3", "1e1" and " 3 "
    if (!Number.isInteger(n) || n < 1 || n > 16)
        throw new Error(`ONCUE_CAPTURE_PAGES must be a whole number from 1 to 16, got "${raw}".`);
    return n;
}
/**
 * Draw frames 0..frames-1 on `pages` pages and hand them to `write` in frame order. Each round gives every page one
 * frame, so a page never draws two frames at once and at most `pages` frames wait in memory.
 */
// ponytail: each round waits for its slowest page; a per-page queue with an ordered writer is the upgrade if rounds stall.
async function captureInOrder(frames, pages, shoot, write) {
    for (let start = 0; start < frames; start += pages) {
        const round = Array.from({ length: Math.min(pages, frames - start) }, (_, i) => shoot(i, start + i));
        const bufs = await Promise.all(round);
        for (const [i, buf] of bufs.entries())
            await write(buf, start + i);
    }
}
async function open(scenesHtml, tl, size, count = 1) {
    const browser = await launchBrowser((0, node_fs_1.readFileSync)(scenesHtml, "utf8").includes('<script type="module" src="backdrop.mjs">'));
    const boot = async () => {
        const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.addInitScript(`window.TIMELINE = ${JSON.stringify(tl)};`);
        await page.goto((0, node_url_1.pathToFileURL)(scenesHtml).href); // a # or ? in the path is part of the file name, not a fragment
        await page.evaluate(() => document.fonts.ready);
        await page.waitForFunction(() => { const w = window; return w.ready === true || w.bootError !== undefined; }, undefined, { timeout: 15000 })
            .catch(() => { throw new Error(`Scenes page failed to start: ${errors.join("; ") || "timed out"}`); });
        const bootError = await page.evaluate(() => window.bootError);
        if (bootError)
            throw new Error(`Scenes page failed to start: ${bootError}`);
        return page;
    };
    try {
        const pages = await Promise.all(Array.from({ length: count }, boot));
        const fit = await pages[0].evaluate(() => window.FIT ?? []);
        return { pages, fit, close: () => browser.close() };
    }
    catch (e) {
        await browser.close();
        throw e;
    }
}
async function shot(page, t, size, type) {
    await page.evaluate((tt) => window.renderAt(tt), t);
    const clip = { x: 0, y: 0, ...size };
    return type === "jpeg" ? page.screenshot({ type: "jpeg", quality: 92, clip }) : page.screenshot({ type: "png", clip });
}
/**
 * Background music levels (README, Background music): the first default, -26 LUFS, measured about 12 dB under a typical
 * narrator on real renders and was too loud, so `loudness` is 10 dB lower, re-measured on a render (README). The track is normalized to it, then a sidechain compressor at
 * `duckRatio` lowers it about 7.5 dB more while the narrator speaks. The limiter is set at -1.5 dBFS so the peak after AAC encoding stays at or below -1 dBFS.
 */
exports.MUSIC = { loudness: -36, truePeak: -6, duckThreshold: 0.03, duckRatio: 2, attackMs: 20, releaseMs: 400, fadeIn: 1, limit: 0.841 };
/** The default file name for `video`: a voiced render, a music-only preview or a silent preview never overwrite each other. */
function videoName(voice, music, foley = false) {
    return voice ? "short.mp4" : music ? "preview-music.mp4" : foley ? "preview-foley.mp4" : "preview-silent.mp4";
}
/** The channel count of an audio file's first audio stream, by ffprobe; 1 when it cannot be read, the mono default. */
function channelsOf(file) {
    const r = (0, node_child_process_1.spawnSync)("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=channels", "-of", "csv=p=0", file], { encoding: "utf8" });
    const n = Number(r.stdout.trim());
    return Number.isInteger(n) && n > 0 ? n : 1;
}
/**
 * The ffmpeg audio inputs and filter for a render, numbered after the video pipe (input 0). With only a voice, or
 * neither, the graph is exactly what it was before music existed. Music loops (`-stream_loop -1`), so a track
 * shorter than the video repeats; `-t` on the output trims it.
 */
function audioGraph(tl, voice, music, voiceChannels = 1) {
    const delay = `adelay=${Math.round(tl.lead * 1000)}:all=1`;
    // Padded to the video's length, never endlessly: a bare `apad` kept ffmpeg 9.1 on Windows from ever exiting.
    const pad = `apad=whole_dur=${tl.duration.toFixed(3)}`;
    const m = exports.MUSIC;
    const bed = (input) => `[${input}:a]aresample=44100,aformat=sample_rates=44100:channel_layouts=stereo,` +
        `loudnorm=I=${m.loudness}:TP=${m.truePeak}:LRA=11,aresample=44100,` +
        `afade=t=in:d=${m.fadeIn},afade=t=out:st=${Math.max(0, tl.duration - tl.tail).toFixed(3)}:d=${tl.tail}`;
    const loop = (file) => ["-stream_loop", "-1", "-i", file];
    if (!music) {
        return voice
            ? { inputs: ["-i", voice], filter: `[1:a]${delay},${pad}[a]` }
            : { inputs: ["-f", "lavfi", "-t", tl.duration.toFixed(3), "-i", "anullsrc=r=44100:cl=mono"], filter: "[1:a]anull[a]" };
    }
    if (!voice)
        return { inputs: loop(music), filter: `${bed(1)}[a]` };
    return {
        inputs: ["-i", voice, ...loop(music)],
        filter: 
        // A mono voice is copied to both channels with pan, not aformat: ffmpeg's default mono-to-stereo upmix lowers it
        // 3 dB. A stereo voice keeps both channels as recorded, so narration on one side is never dropped.
        `[1:a]aresample=44100,${voiceChannels === 1 ? "pan=stereo|c0=c0|c1=c0" : "aformat=channel_layouts=stereo"},${delay},${pad},asplit=2[vo][sc];` +
            `${bed(2)}[bg];` +
            `[bg][sc]sidechaincompress=threshold=${m.duckThreshold}:ratio=${m.duckRatio}:attack=${m.attackMs}:release=${m.releaseMs}:makeup=1[ducked];` +
            `[vo][ducked]amix=inputs=2:duration=first:normalize=0,alimiter=limit=${m.limit}:level=false[a]`,
    };
}
/** The whole soundtrack: voice and music as `audioGraph` builds them, with any foley takes laid over the top. */
function soundGraph(tl, voice, music, fx, voiceChannels = 1) {
    const base = audioGraph(tl, voice, music, voiceChannels);
    if (!fx)
        return base;
    const g = (0, foley_1.foleyGraph)(fx.foley, fx.dir, fx.placements, 1 + (0, foley_1.inputCount)(base.inputs));
    if (!g)
        return base;
    // Music always comes out stereo; a voice alone keeps its own channels, and the silent track is mono.
    const monoBase = music ? false : voice ? voiceChannels === 1 : true;
    return (0, foley_1.withFoley)(base, g, monoBase);
}
async function renderVideo(scenesHtml, tl, size, out, audio, fps = 30, music = null, fx = null) {
    const count = capturePages();
    const { pages, fit, close } = await open(scenesHtml, tl, size, count);
    const frames = Math.ceil(tl.duration * fps);
    const sound = soundGraph(tl, audio, music, fx, audio && (music || fx) ? channelsOf(audio) : 1);
    const ff = (0, node_child_process_1.spawn)("ffmpeg", [
        "-y", "-hide_banner", "-loglevel", "error",
        "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
        ...sound.inputs, "-filter_complex", `[0:v]format=yuv420p[v];${sound.filter}`, "-map", "[v]", "-map", "[a]", "-t", tl.duration.toFixed(3),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-r", String(fps),
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out,
    ], { stdio: ["pipe", "inherit", "inherit"] });
    // ffmpeg that exits early (a bad input, a full disk) never sends "drain", so every write races `ended`, as
    // encodeLoop in cover.ts does: the render fails with ffmpeg's exit instead of waiting forever.
    let captured = false;
    const ended = new Promise((res, rej) => {
        ff.once("error", (e) => rej(new Error(`ffmpeg could not start: ${e.message}`)));
        ff.once("close", (code) => (captured && code === 0 ? res() : rej(new Error(`ffmpeg exited ${code} while writing ${out}`))));
    });
    ended.catch(() => { }); // raced below and awaited at the end; never an unhandled rejection
    ff.stdin.on("error", () => { }); // a closed pipe under a write in flight; `ended` reports why ffmpeg stopped
    const t0 = Date.now();
    try {
        await captureInOrder(frames, count, (i, f) => shot(pages[i], f / fps, size, "jpeg"), async (buf, f) => {
            if (ff.exitCode !== null || ff.signalCode !== null)
                await ended;
            if (!ff.stdin.write(buf))
                await Promise.race([new Promise((r) => ff.stdin.once("drain", () => r())), ended]);
            if (f % 300 === 0)
                console.log(`frame ${f}/${frames} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
        });
        captured = true;
        ff.stdin.end();
        await ended;
    }
    finally {
        if (!captured) {
            ff.stdin.destroy();
            ff.kill("SIGKILL");
        } // ffmpeg blocked reading stdin ignores a plain SIGTERM
        await close();
    }
    console.log(`wrote ${out}: ${frames} frames, ${tl.duration.toFixed(1)}s, ${count} page(s), in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    return fit;
}
async function renderStills(scenesHtml, tl, size, dir, times) {
    const { pages: [page], fit, close } = await open(scenesHtml, tl, size);
    const files = [];
    try {
        for (const t of times) {
            const f = (0, node_path_1.join)(dir, `frame-${t.toFixed(2)}s.png`);
            (0, node_fs_1.writeFileSync)(f, await shot(page, t, size, "png"));
            files.push(f);
        }
        return { files, fit };
    }
    finally {
        await close();
    }
}
