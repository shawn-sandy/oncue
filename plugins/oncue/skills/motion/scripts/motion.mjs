#!/usr/bin/env node
// @ts-check
/**
 * Moving scenes for a clip beat.
 *
 *   node motion.mjs check   <video folder>                 name every motion scene that no longer matches (exit 1)
 *   node motion.mjs stills  <video folder> <scene> [...]   stills around each cue, layout check, estimated render time
 *   node motion.mjs preview <video folder> <scene>         half-size 15 fps MP4 with the voiceover of its beat
 *   node motion.mjs render  <video folder> <scene>         motion/<scene>/clip.mp4 and its record.json
 *
 * Options: --engine <folder> (default: the plugin's engine), --words <file>, --audio <file> (default: words.json and
 * voiceover.mp3 beside short.json; without them times are estimated from the script), --force (render past layout
 * problems).
 *
 * A scene is motion/<scene>/scene.html, drawn by its window.renderAt(seconds), and scene.json:
 * { "beat": 2, "cues": { "plan": { "word": "plan" } } }
 * "page" in scene.json names another HTML file to draw, relative to scene.json (the samples share theirs).
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const FPS = 30;
/** No cue lands before this: the scene is still fading in. */
export const FIRST_CUE = 0.4;
/** The seconds at the end of the clip in which nothing moves. */
export const SETTLE = 0.5;
/** Seconds a clip stays on screen past its beat, as the engine unpacks it (clips.ts). */
const HANDOVER = 0.3;

/** @param {string} engine */
export function loadEngine(engine) {
  const need = createRequire(join(resolve(engine), "package.json"));
  const at = (/** @type {string} */ name) => need(join(resolve(engine), "dist", `${name}.js`));
  return { dir: resolve(engine), sharp: need("sharp"), spec: at("spec"), timeline: at("timeline"), capture: at("capture"), assemble: at("assemble"), markup: at("markup") };
}

/**
 * What a scene is made for, from short.json and the word times as they are now: its beat, length, size, colors,
 * fonts and cue times (seconds from the start of the beat). Throws when a cue cannot be placed.
 * @param {any} engine @param {string} folder @param {string} name @param {{ words?: string | undefined, audio?: string | undefined }} [files]
 */
export function sceneFacts(engine, folder, name, files = {}) {
  const dir = join(folder, "motion", name);
  const config = JSON.parse(readFileSync(join(dir, "scene.json"), "utf8"));
  const short = JSON.parse(readFileSync(join(folder, "short.json"), "utf8"));
  const src = `motion/${name}/clip.mp4`;
  // Once wired, the beat that plays this clip is the beat, even if beats were added or reordered since.
  const wired = short.lines.findIndex((/** @type {any} */ l) => l.scene?.kind === "clip" && l.scene.src === src);
  const i = wired >= 0 ? wired : config.beat - 1;
  if (!Number.isInteger(i) || !short.lines[i]) throw new Error(`motion/${name}/scene.json: "beat" must be a beat number from 1 to ${short.lines.length}`);
  if (wired >= 0 && short.lines[wired].scene.startCue) throw new Error(`short.json beat ${wired + 1}: remove startCue; a motion clip starts with its beat`);

  const words = resolve(folder, files.words ?? "words.json");
  const audio = resolve(folder, files.audio ?? "voiceover.mp3");
  const voiced = existsSync(words) && existsSync(audio);
  if (!voiced && (files.words || files.audio)) throw new Error("Both the transcript and its audio are needed (--words and --audio).");
  const spoken = voiced ? { words: engine.timeline.readWords(words), seconds: engine.assemble.audioSeconds(audio) } : engine.timeline.estimateWords(short);
  // The engine's own cue timing: the beat stands in as a clip whose only slots are the scene's cues.
  const lines = short.lines.map((/** @type {any} */ l, /** @type {number} */ k) => (k === i ? { vo: l.vo, scene: { kind: "clip", src, alt: name, cues: config.cues ?? {} } } : l));
  const tl = engine.timeline.buildTimeline({ ...short, lines }, spoken.words, spoken.seconds);
  const unheard = tl.warnings.filter((/** @type {string} */ w) => w.startsWith(`scene ${i + 1} `));
  if (unheard.length) throw new Error(unheard.join("; "));

  const { start, end, cues } = tl.scenes[i];
  const seconds = Math.ceil((end + HANDOVER - start) * FPS) / FPS;
  /** @type {Record<string, number>} */
  const times = {};
  for (const id of Object.keys(config.cues ?? {})) {
    const at = Math.round((cues[id] - start) * 1000) / 1000;
    if (at < FIRST_CUE) throw new Error(`motion/${name}: cue "${id}" lands ${at.toFixed(2)}s into the beat, inside the first ${FIRST_CUE}s while the scene is still fading in; cue a later word or add an offset`);
    if (at > seconds - SETTLE) throw new Error(`motion/${name}: cue "${id}" lands ${at.toFixed(2)}s into a ${seconds.toFixed(2)}s beat, too late to move and settle`);
    times[id] = at;
  }
  const { width, height } = short.format;
  return {
    facts: { beat: i + 1, seconds, width, height, colors: short.brand.colors, fonts: short.brand.fonts, cues: times },
    start, audio: voiced ? audio : null, lead: tl.lead,
  };
}

/** What differs between a scene's record and the video as it is now; empty when it still matches. */
export function differences(/** @type {any} */ was, /** @type {any} */ now) {
  const out = [];
  const frame = 1.5 / FPS;
  if (was.width !== now.width || was.height !== now.height) out.push(`size was ${was.width}×${was.height}, now ${now.width}×${now.height}`);
  if (Math.abs(was.seconds - now.seconds) > frame) out.push(`beat length was ${was.seconds.toFixed(2)}s, now ${now.seconds.toFixed(2)}s`);
  for (const id of new Set([...Object.keys(was.cues), ...Object.keys(now.cues)])) {
    const a = was.cues[id], b = now.cues[id];
    if (a === undefined || b === undefined) out.push(`cue "${id}" was ${a === undefined ? "added" : "removed"}`);
    else if (Math.abs(a - b) > frame) out.push(`cue "${id}" was at ${a.toFixed(2)}s, now ${b.toFixed(2)}s`);
  }
  const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
  if (!same(was.colors, now.colors)) out.push("brand colors changed");
  if (!same(was.fonts, now.fonts)) out.push("fonts changed");
  return out;
}

/** @param {string} folder */
export const sceneNames = (folder) => {
  const dir = join(folder, "motion");
  return existsSync(dir) ? readdirSync(dir).filter((n) => existsSync(join(dir, n, "scene.json"))).sort() : [];
};

/** One line per rendered scene that no longer matches. @param {any} engine @param {string} folder @param {{ words?: string | undefined, audio?: string | undefined }} [files] */
export function checkScenes(engine, folder, files) {
  const stale = [];
  for (const name of sceneNames(folder)) {
    const record = join(folder, "motion", name, "record.json");
    if (!existsSync(record)) continue;
    let why;
    try {
      why = differences(JSON.parse(readFileSync(record, "utf8")), sceneFacts(engine, folder, name, files).facts);
      if (!existsSync(join(folder, "motion", name, "clip.mp4"))) why.push("clip.mp4 is missing");
    } catch (e) { why = [e instanceof Error ? e.message : String(e)]; }
    if (why.length) stale.push(`motion scene "${name}" no longer matches: ${why.join("; ")}`);
  }
  return stale;
}

/** The margins text must stay inside, in frame pixels: the engine's own safe areas. */
export function safeArea(/** @type {number} */ width, /** @type {number} */ height) {
  const s = Math.min(width, height) / 1080, portrait = width <= height;
  return { x: 90 * s, top: (portrait ? 96 : 64) * s, bottom: (portrait ? 360 : 90) * s, right: 90 * s };
}

/** The scene page with the beat's facts, the helpers, the brand fonts and colors, and no way to the internet. */
export async function openScene(/** @type {any} */ engine, /** @type {string} */ html, /** @type {any} */ facts, scale = 1) {
  const safe = safeArea(facts.width, facts.height);
  const scene = { ...facts, settle: facts.seconds - SETTLE, portrait: facts.width <= facts.height, safe };
  const browser = await engine.capture.launchBrowser();
  try {
    const context = await browser.newContext({ viewport: { width: facts.width, height: facts.height }, deviceScaleFactor: scale, offline: true, proxy: { server: "http://127.0.0.1:9", bypass: "<-loopback>" } });
    /** @type {string[]} */
    const errors = [];
    await context.route(/^(?!file:|data:|about:)/, (/** @type {any} */ route) => { errors.push(`a scene loads nothing from the internet: ${route.request().url()}`); return route.abort(); });
    // The dead proxy catches what is not named here (DNS lookups too). route() does not see WebSockets, and WebRTC and workers go around both. Older Playwright cannot block the first, so no scene runs on it.
    if (!context.routeWebSocket) throw new Error(`motion needs Playwright 1.48 or newer, to keep scenes offline. Next step: run "npm run setup:browser" in the engine folder.`);
    await context.routeWebSocket(/.*/, (/** @type {any} */ ws) => { errors.push(`a scene loads nothing from the internet: ${ws.url()}`); ws.close(); });
    await context.addInitScript("delete window.RTCPeerConnection; delete window.webkitRTCPeerConnection; delete window.Worker; delete window.SharedWorker; delete window.WebTransport; delete window.WebSocketStream;");
    const page = await context.newPage();
    page.on("pageerror", (/** @type {Error} */ e) => errors.push(e.message));
    const faces = [["Sans", facts.fonts.sans, [400, 700, 800]], ["Mono", facts.fonts.mono, [400, 600]]].flatMap(([family, pkg, weights]) =>
      /** @type {number[]} */ (weights).map((w) => `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${readFileSync(engine.markup.fontFile(pkg, w, engine.dir)).toString("base64")});font-weight:${w}}`));
    const vars = Object.entries(facts.colors).map(([k, v]) => `--${k}:${v}`).join(";");
    const css = `${faces.join("")}:root{${vars}}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:var(--ground);color:var(--ink);font-family:"Sans"}*{animation:none!important;transition:none!important}`;
    await page.addInitScript({ path: join(here, "layout.js") });
    await page.addInitScript(`window.SCENE = ${JSON.stringify(scene)};\n${readFileSync(join(here, "stage.js"), "utf8")}\ndocument.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = ${JSON.stringify(css)}; document.head.prepend(s); });`);
    await page.goto(pathToFileURL(html).href);
    await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())));
    const draw = async (/** @type {number} */ t) => {
      await page.evaluate((/** @type {number} */ at) => /** @type {any} */ (window).renderAt(at), t);
      if (errors.length) throw new Error(errors.join("; "));
    };
    const shot = async (/** @type {number} */ t) => { await draw(t); return /** @type {Buffer} */ (await page.screenshot({ type: "png" })); };
    /** The layout problems at these times; the last is judged as the finished frame. */
    const check = async (/** @type {number[]} */ times) => {
      const found = new Map();
      for (const [k, t] of times.entries()) {
        await draw(t);
        const list = /** @type {string[]} */ (await page.evaluate((/** @type {any} */ o) => /** @type {any} */ (window).LAYOUT(o), { safe, last: k === times.length - 1 }));
        for (const p of list) if (!found.has(p)) found.set(p, t);
      }
      return [...found].map(([p, t]) => `${p} (at ${t.toFixed(2)}s)`);
    };
    await draw(0);
    return { shot, check, close: () => browser.close() };
  } catch (e) { await browser.close(); throw e; }
}

/** The times that show each movement: just before and well after every cue, the settle point and the end. */
export function stillTimes(/** @type {any} */ facts) {
  const last = (Math.round(facts.seconds * FPS) - 1) / FPS;
  const at = Object.values(facts.cues).flatMap((/** @type {any} */ c) => [c - 0.1, c + 0.3, c + 0.9]);
  return [...new Set([...at, facts.seconds - SETTLE, last].map((t) => Number(Math.min(last, Math.max(0, t)).toFixed(3))))].sort((a, b) => a - b);
}

/** True when two frames differ by no more than Chromium's own raster noise: a few faint pixels. */
export async function samePicture(/** @type {any} */ engine, /** @type {Buffer} */ a, /** @type {Buffer} */ b) {
  const [x, y] = await Promise.all([a, b].map((png) => engine.sharp(png).raw().toBuffer()));
  let moved = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 12) moved++;
  return moved <= 50;
}

/** The layout check, plus that nothing moves in the last half second. */
async function problems(/** @type {any} */ engine, /** @type {Awaited<ReturnType<typeof openScene>>} */ scene, /** @type {any} */ facts) {
  const times = stillTimes(facts), last = /** @type {number} */ (times.at(-1));
  const found = await scene.check(times);
  const settled = await scene.shot(facts.seconds - SETTLE);
  if (!(await samePicture(engine, settled, await scene.shot(last)))) found.push(`still moving in the last ${SETTLE}s; finish every movement by SCENE.settle`);
  return found;
}

/**
 * Encodes PNG frames as H.264 and names the color standard in the file, so brand colors look the same in every player.
 * The matrix is BT.601 (bt470bg), not BT.709: the engine unpacks a clip into JPEGs without converting the matrix, so
 * a BT.709 clip came out about 9 levels off the brand in the finished video.
 * @param {string} out @param {number} fps @param {number} frames @param {(i: number) => Promise<Buffer>} frame @param {string[]} [audio]
 */
export async function encode(out, fps, frames, frame, audio = []) {
  // Written beside the file and moved over it at the end, so a failed render keeps the last good clip.
  const part = out.replace(/\.mp4$/, ".part.mp4");
  const ff = spawn("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-", ...audio,
    "-vf", "scale=out_color_matrix=bt601:out_range=tv,format=yuv420p,setparams=colorspace=bt470bg:color_primaries=bt709:color_trc=bt709:range=tv",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", ...(audio.length ? ["-c:a", "aac"] : []), "-t", (frames / fps).toFixed(3), "-movflags", "+faststart", part],
    { stdio: ["pipe", "inherit", "inherit"] });
  const ended = new Promise((done, fail) => {
    ff.once("error", fail);
    ff.once("close", (code) => (code === 0 ? done(undefined) : fail(new Error(`ffmpeg exited ${code} while writing ${out}`))));
  });
  ended.catch(() => {});
  ff.stdin.on("error", () => {});
  try {
    for (let i = 0; i < frames; i++) {
      const png = await frame(i);
      if (!ff.stdin.write(png)) await Promise.race([new Promise((r) => ff.stdin.once("drain", r)), ended]);
    }
    ff.stdin.end();
    await ended;
    renameSync(part, out);
  } finally {
    if (ff.exitCode === null) ff.kill("SIGKILL");
    rmSync(part, { force: true });
  }
}

async function main() {
  const argv = process.argv.slice(2);
  /** @type {Record<string, string>} */
  const opt = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = /** @type {string} */ (argv[i]);
    if (a === "--force") opt["force"] = "true";
    else if (a.startsWith("--")) {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      opt[a.slice(2)] = v;
    } else pos.push(a);
  }
  const [cmd, folderArg, ...names] = pos;
  if (!cmd || !folderArg || !["check", "stills", "preview", "render"].includes(cmd)) throw new Error("usage: node motion.mjs check|stills|preview|render <video folder> [scene ...]");
  const folder = resolve(folderArg);
  const engine = loadEngine(opt["engine"] ?? join(here, "../../../engine"));
  const files = { words: opt["words"], audio: opt["audio"] };

  if (cmd === "check") {
    const stale = checkScenes(engine, folder, files);
    for (const s of stale) console.log(s);
    if (stale.length) process.exitCode = 1;
    else console.log("every rendered motion scene matches");
    return;
  }
  for (const name of names.length ? names : sceneNames(folder)) {
    const dir = join(folder, "motion", name);
    const { facts, start, audio, lead } = sceneFacts(engine, folder, name, files);
    const scale = cmd === "preview" ? 0.5 : 1;
    const page = JSON.parse(readFileSync(join(dir, "scene.json"), "utf8")).page ?? "scene.html";
    const scene = await openScene(engine, resolve(dir, page), facts, scale);
    try {
      console.log(`${name}: beat ${facts.beat}, ${facts.seconds.toFixed(2)}s, ${facts.width}×${facts.height}, cues ${Object.entries(facts.cues).map(([k, v]) => `${k} ${v.toFixed(2)}s`).join(", ") || "none"}${audio ? "" : " (estimated: no voiceover)"}`);
      const found = await problems(engine, scene, facts);
      for (const p of found) console.log(`layout: ${p}`);
      if (cmd === "stills") {
        const out = join(dir, "stills");
        mkdirSync(out, { recursive: true });
        const t0 = Date.now(), times = stillTimes(facts);
        for (const t of times) writeFileSync(join(out, `still-${t.toFixed(2)}s.png`), await scene.shot(t));
        const total = ((Date.now() - t0) / 1000 / times.length) * facts.seconds * FPS;
        console.log(`stills in ${out}; full render about ${Math.ceil(total)}s`);
      } else if (cmd === "preview") {
        const out = join(dir, "preview.mp4");
        // The voiceover starts `lead` seconds into the video, so this beat's share begins that much earlier in the audio.
        const from = start - lead;
        const sound = audio ? [...(from > 0 ? ["-ss", from.toFixed(3)] : []), "-i", audio, "-af", `${from < 0 ? `adelay=${Math.round(-from * 1000)}:all=1,` : ""}apad`] : [];
        await encode(out, 15, Math.round(facts.seconds * 15), (i) => scene.shot(i / 15), sound);
        console.log(`preview ${out}`);
      } else {
        if (found.length && !opt["force"]) throw new Error(`motion/${name}: fix the layout problems above (or pass --force), then render`);
        const out = join(dir, "clip.mp4"), t0 = Date.now();
        await encode(out, FPS, Math.round(facts.seconds * FPS), (i) => scene.shot(i / FPS));
        writeFileSync(join(dir, "record.json"), JSON.stringify(facts, null, 2) + "\n");
        console.log(`wrote ${out} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
      }
    } finally { await scene.close(); }
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
}
