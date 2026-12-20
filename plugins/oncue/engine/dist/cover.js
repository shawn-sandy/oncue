"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.COVER_MOVES = exports.COVER_FORMATS = exports.COVER_LAYOUTS = void 0;
exports.loadCover = loadCover;
exports.checkCoverPictures = checkCoverPictures;
exports.writeCoverPage = writeCoverPage;
exports.requiredFormats = requiredFormats;
exports.coverFormats = coverFormats;
exports.renderCover = renderCover;
exports.parseFormats = parseFormats;
exports.coverBrand = coverBrand;
exports.storyCovers = storyCovers;
exports.coverCamera = coverCamera;
exports.loadCoverBrand = loadCoverBrand;
exports.washPng = washPng;
/**
 * cover.json: a story's cover, a poster of the story that stands on its own. It is laid out once from layers (the art
 * plate, an optional subject cut-out, the title lockup, a meta line and the project's brand mark) and rendered at
 * every format it lists, as a PNG still and, with motion, as a short silent loop whose first frame is the still.
 *
 * Colours, type and logo come from the project's design system: short.json's brand beside cover.json, or cover.json's
 * own brand for a cover with no video. `style` names the layout; cinematic is the first. A new layout adds its name to
 * COVER_LAYOUTS and its CSS to LAYOUT_CSS, and keeps the same layers, so a cover can change style without new art.
 */
const node_child_process_1 = require("node:child_process");
const node_fs_1 = require("node:fs");
const node_os_1 = require("node:os");
const node_path_1 = require("node:path");
const node_url_1 = require("node:url");
const sharp_1 = __importDefault(require("sharp"));
const art_1 = require("./art");
const capture_1 = require("./capture");
const markup_1 = require("./markup");
const spec_1 = require("./spec");
/** The cover layouts the engine draws. Each uses every layer below; only the composition differs. */
exports.COVER_LAYOUTS = ["cinematic"];
/** The formats a cover renders at: the Short's own cover, a feed post, a square promo and a YouTube thumbnail. */
exports.COVER_FORMATS = {
    "9:16": { width: 1080, height: 1920 },
    "4:5": { width: 1080, height: 1350 },
    "1:1": { width: 1080, height: 1080 },
    "16:9": { width: 1920, height: 1080 },
};
const FORMAT_NAMES = Object.keys(exports.COVER_FORMATS);
/** How the art plate moves in the loop: push in and back, drift sideways and back, or hold still. */
exports.COVER_MOVES = ["in", "drift", "still"];
const HEX = /^#[0-9a-fA-F]{6}$/;
function fail(path, msg) { throw new Error(`cover.json ${path}: ${msg}`); }
function str(v, path) { if (typeof v !== "string" || !v.trim())
    fail(path, "must be a non-empty string"); }
function only(o, keys, at) {
    for (const k of Object.keys(o))
        if (!keys.includes(k))
            fail(`${at}.${k}`, `is not a key here; use ${keys.join(", ")}`);
}
function checkArt(a, at, dir) {
    if (!a || typeof a !== "object" || Array.isArray(a))
        fail(at, 'must be an object such as { "src": "images/cover.png", "alt": "…" }');
    only(a, ["src", "alt", "focus"], at);
    const { src, alt, focus } = a;
    str(src, `${at}.src`);
    str(alt, `${at}.alt`);
    if (!/\.(png|jpe?g)$/i.test(src))
        fail(`${at}.src`, `must be a PNG or JPEG file (.png, .jpg or .jpeg), got "${src}"`);
    const file = (0, node_path_1.resolve)(dir, src);
    if (!(0, node_fs_1.existsSync)(file) || !(0, node_fs_1.statSync)(file).isFile())
        fail(`${at}.src`, `file not found: ${file} (paths are relative to cover.json)`);
    if (focus !== undefined && !(Array.isArray(focus) && focus.length === 2 && focus.every((n) => typeof n === "number" && n >= 0 && n <= 1)))
        fail(`${at}.focus`, "must be [x, y], each from 0 to 1");
}
function checkBrand(b, at) {
    if (!b || typeof b !== "object")
        fail(at, "must be an object");
    const { name, logo, colors, fonts } = b;
    str(name, `${at}.name`);
    str(logo, `${at}.logo`);
    if (!colors || typeof colors !== "object")
        fail(`${at}.colors`, "needs ground, ink and accent");
    for (const k of ["ground", "ink", "accent"])
        if (!HEX.test(String(colors[k])))
            fail(`${at}.colors.${k}`, "must be #rrggbb");
    if (!fonts || typeof fonts !== "object")
        fail(`${at}.fonts`, "needs sans");
    str(fonts["sans"], `${at}.fonts.sans`);
    const art = b["art"];
    if (art !== undefined)
        (0, art_1.checkArt)(art, `${at}.art`, fail);
}
/**
 * Reads and checks cover.json; every error names the field to fix. The brand is cover.json's own, else projectBrand
 * (a video's brand, when its hook opens on this cover), else the brand of the short.json beside it, so a project's
 * covers always wear its design system.
 */
function loadCover(file, projectBrand, opts = {}) {
    const cover = JSON.parse((0, node_fs_1.readFileSync)(file, "utf8"));
    const dir = (0, node_path_1.dirname)((0, node_path_1.resolve)(file));
    only(cover, ["style", "title", "kicker", "tagline", "cta", "art", "subject", "formats", "motion", "brand"], "");
    if (!exports.COVER_LAYOUTS.includes(cover.style))
        fail("style", `must be one of ${exports.COVER_LAYOUTS.join(", ")}`);
    str(cover.title, "title");
    for (const k of ["kicker", "tagline", "cta"])
        if (cover[k] !== undefined)
            str(cover[k], k);
    checkArt(cover.art, "art", dir);
    if (cover.subject !== undefined) {
        checkArt(cover.subject, "subject", dir);
        if (!/\.png$/i.test(cover.subject.src))
            fail("subject.src", "must be a PNG with a transparent background, so the plate shows around it");
    }
    if (cover.formats !== undefined) {
        if (!Array.isArray(cover.formats) || cover.formats.length === 0)
            fail("formats", `must list one or more of ${FORMAT_NAMES.join(", ")}`);
        for (const f of cover.formats)
            if (!FORMAT_NAMES.includes(f))
                fail("formats", `"${String(f)}" is not a format; use ${FORMAT_NAMES.join(", ")}`);
    }
    if (cover.motion !== undefined) {
        const m = cover.motion;
        if (!m || typeof m !== "object")
            fail("motion", 'must be an object such as { "move": "in" }');
        only(m, ["move", "amount", "seconds"], "motion");
        if (m["move"] !== undefined && !exports.COVER_MOVES.includes(m["move"]))
            fail("motion.move", `must be one of ${exports.COVER_MOVES.join(", ")}`);
        if (m["amount"] !== undefined && !Object.hasOwn(spec_1.CAMERA_AMOUNTS, String(m["amount"])))
            fail("motion.amount", `must be one of ${Object.keys(spec_1.CAMERA_AMOUNTS).join(", ")}`);
        const s = m["seconds"];
        if (s !== undefined && (typeof s !== "number" || s < 2 || s > 20))
            fail("motion.seconds", "must be a number of seconds from 2 to 20");
    }
    let brand;
    if (cover.brand !== undefined)
        checkBrand(cover.brand, "brand");
    if (opts.videoBrand && projectBrand) {
        // Inside a video, the cover wears the video's brand, so one video never mixes two; its own brand is for its stills.
        brand = projectBrand;
    }
    else if (cover.brand !== undefined) {
        brand = cover.brand;
    }
    else if (projectBrand) {
        brand = projectBrand;
    }
    else {
        const short = (0, node_path_1.join)(dir, "short.json");
        if (!(0, node_fs_1.existsSync)(short))
            fail("brand", "is required when no short.json sits beside cover.json (a standalone cover names its own brand: name, logo, colors.ground, colors.ink, colors.accent, fonts.sans)");
        brand = coverBrand((0, spec_1.loadSpec)(short).spec.brand);
    }
    const logoPath = (0, node_path_1.resolve)(dir, brand.logo);
    if (!(0, node_fs_1.existsSync)(logoPath))
        fail("brand.logo", `file not found: ${logoPath}`);
    const warnings = [];
    const c = brand.colors;
    // The title sits on the ground colour's scrim, so ink on ground is the pair that must read.
    if ((0, spec_1.contrast)(c.ink, c.ground) < 4.5)
        warnings.push(`brand ink on ground is ${(0, spec_1.contrast)(c.ink, c.ground).toFixed(2)}:1; the title needs 4.5:1 or more over the scrim.`);
    if ((0, spec_1.contrast)(c.accent, c.ground) < 3)
        warnings.push(`brand accent on ground is ${(0, spec_1.contrast)(c.accent, c.ground).toFixed(2)}:1; accent words in the title need 3:1 or more at this size.`);
    return { cover, dir, brand, logoPath, warnings };
}
/** Decodes each picture in full and warns when one is too small to stay sharp at the largest format it fills. */
async function checkCoverPictures(loaded) {
    const out = [];
    const layers = [["art", loaded.cover.art], ["subject", loaded.cover.subject]];
    for (const [at, a] of layers) {
        if (!a)
            continue;
        const file = (0, node_path_1.resolve)(loaded.dir, a.src);
        const unreadable = (e) => fail(`${at}.src`, `cannot be read as a picture (${e instanceof Error ? e.message.split("\n")[0] : e}): ${file}`);
        const meta = await (0, sharp_1.default)(file).metadata().catch(unreadable);
        if (meta.format !== "png" && meta.format !== "jpeg")
            fail(`${at}.src`, `is a ${meta.format} picture named like a PNG or JPEG; convert it: ${file}`);
        await (0, sharp_1.default)(file).stats().catch(unreadable);
        if (at === "art" && Math.min(meta.width ?? 0, meta.height ?? 0) < 1080)
            out.push(`art is ${meta.width}×${meta.height}; at least 1080 px on the short side (1920 on the long side for 16:9) keeps every crop sharp.`);
        if (at === "subject" && !meta.hasAlpha)
            out.push("subject has no transparency, so it covers the plate as a rectangle; cut it out to a PNG with a transparent background.");
    }
    return out;
}
function frameFor(f) {
    switch (f) {
        case "9:16": return { wide: false, title: 136, tagline: 40, pad: 80 };
        case "4:5": return { wide: false, title: 112, tagline: 36, pad: 72 };
        case "1:1": return { wide: false, title: 100, tagline: 34, pad: 68 };
        case "16:9": return { wide: true, title: 120, tagline: 36, pad: 96 };
    }
}
/** Where the lockup ends above the foot: clear of the CTA pill when there is one. */
const footClear = (f, cta) => Math.round(cta ? f.pad * 0.7 + 110 : f.pad);
const LAYOUT_CSS = {
    // A film poster: the story's moment fills the frame, a scrim in the ground colour rises under a heavy title at the foot
    // (beside a left-hand scrim on wide frames), the brand mark and kicker run along the top, and the CTA pill closes it.
    cinematic: (f, size, cta) => `
.plate img{object-fit:cover}
.scrim{background:${f.wide
        ? "linear-gradient(90deg,var(--ground) 0%,var(--ground) 30%,rgba(var(--ground-rgb),.82) 46%,rgba(var(--ground-rgb),0) 70%)"
        : "linear-gradient(180deg,rgba(var(--ground-rgb),.55) 0%,rgba(var(--ground-rgb),0) 18%,rgba(var(--ground-rgb),0) 38%,rgba(var(--ground-rgb),.86) 62%,var(--ground) 78%)"}}
.subject{${f.wide ? `right:${f.pad}px;bottom:0;height:80%;width:46%` : `left:0;right:0;bottom:${Math.round(size.height * 0.26)}px;height:58%`}}
.subject img{object-fit:contain;object-position:${f.wide ? "right bottom" : "center bottom"}}
.top{left:${f.pad}px;right:${f.pad}px;top:${f.pad * 0.8}px}
.lockup{left:${f.pad}px;${f.wide ? `width:${Math.round(size.width * 0.5) - f.pad}px;top:${f.pad * 1.7}px;bottom:${footClear(f, cta) + 40}px;justify-content:center` : `right:${f.pad}px;bottom:${footClear(f, cta)}px;max-height:${Math.round(size.height * 0.46)}px;justify-content:flex-end`}}
.title{font-size:${f.title}px}
.tagline{font-size:${f.tagline}px;max-width:${f.wide ? "100%" : "88%"}}
.foot{left:${f.pad}px;${f.wide ? "" : `right:${f.pad}px;`}bottom:${f.pad * 0.7}px}
`,
};
/** The loop: every layer is at rest at t = 0, so the still and the loop's first frame are the same picture, and t = seconds returns there. */
const RENDER = `
const M = window.MOTION;
window.renderAt = function (t) {
  const turn = 2 * Math.PI * t / M.seconds, phase = (1 - Math.cos(turn)) / 2;
  const plate = document.querySelector(".plate img"), subject = document.querySelector(".subject img");
  if (M.move === "in") plate.style.transform = "scale(" + (1 + M.amount * phase) + ")";
  else if (M.move === "drift") {
    // Scaled about the focus point, the plate overhangs the frame by (s - 1) times the focus's distance to each edge.
    // Drift toward the larger overhang, and never past it, so the art covers the frame on every frame.
    const s = 1 + M.amount, w = window.innerWidth, right = (s - 1) * (1 - M.fx) * w, left = (s - 1) * M.fx * w;
    const dx = (right >= left ? -right : left) * 0.95 * phase;
    plate.style.transform = "translateX(" + dx + "px) scale(" + s + ")";
  }
  if (subject && M.move !== "still") subject.style.transform = "translateY(" + (-0.012 * window.innerHeight * Math.sin(turn)) + "px)";
};
(async function () {
  try {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    // Fit guard: shrink the title until the lockup fits its box, never below 70%. A foot-aligned lockup overflows
    // upward, which scrollHeight never counts, so compare the first line's top with the box too, and catch a word
    // too long for the width.
    const box = document.querySelector(".lockup"), title = document.querySelector(".title");
    const over = () => box.scrollHeight > box.clientHeight + 1 || box.firstElementChild.getBoundingClientRect().top < box.getBoundingClientRect().top - 1
      || title.scrollWidth > title.clientWidth + 1;
    const base = parseFloat(getComputedStyle(title).fontSize);
    let scale = 1;
    while (over() && scale > 0.7) { scale -= 0.04; title.style.fontSize = (base * scale) + "px"; }
    window.FIT = { scale: Math.round(scale * 100) / 100, fits: !over() };
    window.renderAt(0);
    window.ready = true;
  } catch (e) { window.bootError = String(e); }
})();
`;
function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}
/** Writes <out>/<slug>.html for one format with its fonts, logo and pictures beside it; returns the page's path. */
function writeCoverPage(loaded, format, outDir, engineRoot) {
    const { cover, brand, dir } = loaded;
    const size = exports.COVER_FORMATS[format], f = frameFor(format), c = brand.colors;
    (0, node_fs_1.mkdirSync)((0, node_path_1.join)(outDir, "fonts"), { recursive: true });
    const faces = [400, 600, 800].map((w) => {
        (0, node_fs_1.copyFileSync)((0, markup_1.fontFile)(brand.fonts.sans, w, engineRoot), (0, node_path_1.join)(outDir, "fonts", `sans-${w}.woff2`));
        return `@font-face{font-family:"Sans";src:url(fonts/sans-${w}.woff2) format("woff2");font-weight:${w}}`;
    });
    (0, node_fs_1.copyFileSync)(loaded.logoPath, (0, node_path_1.join)(outDir, "logo.png"));
    const place = (a, name) => {
        const to = `${name}${(0, node_path_1.extname)(a.src).toLowerCase()}`;
        (0, node_fs_1.copyFileSync)((0, node_path_1.resolve)(dir, a.src), (0, node_path_1.join)(outDir, to));
        return to;
    };
    const art = place(cover.art, "art");
    const subject = cover.subject ? place(cover.subject, "subject") : null;
    const [fx, fy] = cover.art.focus ?? [0.5, 0.5];
    const m = cover.motion ?? {};
    const motion = { move: m.move ?? "in", amount: spec_1.CAMERA_AMOUNTS[m.amount ?? "subtle"], seconds: m.seconds ?? 6, fx };
    const slug = format.replace(":", "x");
    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${(0, markup_1.esc)(cover.title.replace(/[{}`]/g, ""))}</title>
<style>
${faces.join("\n")}
:root{--ground:${c.ground};--ground-rgb:${rgb(c.ground)};--ink:${c.ink};--accent:${c.accent}}
*{box-sizing:border-box}
html,body{margin:0;width:${size.width}px;height:${size.height}px;overflow:hidden;background:var(--ground);color:var(--ink);font-family:"Sans",sans-serif}
.layer{position:absolute;overflow:hidden}
.plate,.scrim{position:absolute;inset:0}
.plate{overflow:hidden}
.plate img,.subject img{position:absolute;inset:0;width:100%;height:100%;display:block;transform-origin:${fx * 100}% ${fy * 100}%}
.plate img{object-position:${fx * 100}% ${fy * 100}%}
.top,.lockup,.foot{position:absolute;display:flex}
.top{justify-content:space-between;align-items:center;font-weight:600;font-size:30px}
.mark{display:flex;align-items:center;gap:16px;padding:8px 22px 8px 8px;border-radius:999px;background:rgba(var(--ground-rgb),.86)}.mark img{width:56px;height:56px;object-fit:contain;border-radius:12px}
.kicker{padding:10px 22px;border:3px solid var(--ink);border-radius:999px;background:rgba(var(--ground-rgb),.86);font-size:24px;letter-spacing:.12em;text-transform:uppercase}
.lockup{flex-direction:column;gap:28px;overflow:hidden}
.title{margin:0;font-weight:800;line-height:.92;letter-spacing:-.035em;text-wrap:balance}
.title .acc{color:var(--accent)}
.tagline{margin:0;font-weight:400;line-height:1.35;opacity:.9}.tagline .acc{color:var(--accent);font-weight:600}
.foot{align-items:center;gap:20px}
.cta{padding:16px 34px;border-radius:999px;background:var(--accent);color:var(--ground);font-weight:800;font-size:30px}
${LAYOUT_CSS[cover.style](f, size, cover.cta !== undefined)}
</style></head>
<body>
<div class="plate"><img src="${art}" alt="${(0, markup_1.esc)(cover.art.alt)}"></div>
${subject && cover.subject ? `<div class="layer subject"><img src="${subject}" alt="${(0, markup_1.esc)(cover.subject.alt)}"></div>` : ""}
<div class="scrim"></div>
<div class="top"><span class="mark"><img src="logo.png" alt="">${(0, markup_1.esc)(brand.name)}</span>${cover.kicker ? `<span class="kicker">${(0, markup_1.esc)(cover.kicker)}</span>` : ""}</div>
<div class="lockup"><h1 class="title">${(0, markup_1.rich)(cover.title)}</h1>${cover.tagline ? `<p class="tagline">${(0, markup_1.rich)(cover.tagline)}</p>` : ""}</div>
${cover.cta ? `<div class="foot"><span class="cta">${(0, markup_1.esc)(cover.cta)}</span></div>` : ""}
<script>window.MOTION = ${JSON.stringify(motion)};${RENDER}</script>
</body></html>`;
    const page = (0, node_path_1.join)(outDir, `${slug}.html`);
    (0, node_fs_1.writeFileSync)(page, html);
    return page;
}
/**
 * The formats every cover keeps, whatever cover.json lists: a 16:9 thumbnail always, and the 9:16 cover too
 * when the video beside it is vertical (a Short). Both are crops of the same art, so they cost nothing extra.
 */
function requiredFormats(dir) {
    const short = (0, node_path_1.join)(dir, "short.json");
    if (!(0, node_fs_1.existsSync)(short))
        return ["16:9"];
    try {
        const format = JSON.parse((0, node_fs_1.readFileSync)(short, "utf8")).format;
        return format?.width !== undefined && format.height !== undefined && format.height > format.width ? ["9:16", "16:9"] : ["16:9"];
    }
    catch {
        return ["16:9"];
    }
}
/** The formats a full render makes: cover.json's list (all four when unset) plus the required ones, in the usual order. */
function coverFormats(loaded) {
    const want = new Set([...(loaded.cover.formats ?? FORMAT_NAMES), ...requiredFormats(loaded.dir)]);
    return FORMAT_NAMES.filter((f) => want.has(f));
}
/**
 * Renders each format: a PNG still at t = 0 and, with motion, a silent H.264 loop of motion.seconds at fps.
 * Pages are built in a scratch folder, so the outputs folder holds only what the person keeps.
 */
async function renderCover(loaded, outDir, engineRoot, opts = {}) {
    // --formats re-renders just the named ones; a full render always keeps the required formats.
    const formats = opts.formats ?? coverFormats(loaded);
    const fps = opts.fps ?? 30;
    const seconds = loaded.cover.motion?.seconds ?? 6;
    (0, node_fs_1.mkdirSync)(outDir, { recursive: true });
    const pagesDir = (0, node_fs_1.mkdtempSync)((0, node_path_1.join)((0, node_os_1.tmpdir)(), "oncue-cover-"));
    try {
        const browser = await (0, capture_1.launchBrowser)();
        const results = [];
        try {
            for (const format of formats) {
                const size = exports.COVER_FORMATS[format], slug = format.replace(":", "x");
                const file = writeCoverPage(loaded, format, pagesDir, engineRoot);
                const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
                await page.goto((0, node_url_1.pathToFileURL)(file).href);
                await page.waitForFunction(() => { const w = window; return w.ready === true || w.bootError !== undefined; }, undefined, { timeout: 15000 });
                const boot = await page.evaluate(() => window.bootError);
                if (boot)
                    throw new Error(`Cover page ${format} failed to start: ${boot}`);
                const fit = await page.evaluate(() => window.FIT ?? { scale: 1, fits: true });
                const png = (0, node_path_1.join)(outDir, `cover-${slug}.png`);
                await page.evaluate(() => window.renderAt(0));
                (0, node_fs_1.writeFileSync)(png, await page.screenshot({ type: "png", clip: { x: 0, y: 0, ...size } }));
                const result = { format, png, ...fit };
                if (opts.motion) {
                    const mp4 = (0, node_path_1.join)(outDir, `cover-${slug}.mp4`);
                    await encodeLoop(mp4, Math.round(seconds * fps), fps, async (i) => {
                        await page.evaluate((t) => window.renderAt(t), i / fps);
                        return page.screenshot({ type: "jpeg", quality: 92, clip: { x: 0, y: 0, ...size } });
                    });
                    result.mp4 = mp4;
                }
                await page.close();
                results.push(result);
            }
            return results;
        }
        finally {
            await browser.close();
        }
    }
    finally {
        (0, node_fs_1.rmSync)(pagesDir, { recursive: true, force: true });
    }
}
/**
 * Pipes frames 0..frames-1 to ffmpeg as one silent H.264 file; frame `frames` would equal frame 0, so the loop joins cleanly.
 * If ffmpeg exits or its pipe breaks mid-loop, no "drain" ever comes, so every write and every wait for drain also
 * races `ended`, which rejects the moment the encoder stops: the render fails and its browser is closed instead of hanging.
 */
async function encodeLoop(out, frames, fps, frame) {
    const ff = (0, node_child_process_1.spawn)("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
        "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(fps), "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
    let finished = false;
    const ended = new Promise((res, rej) => {
        ff.once("error", (e) => rej(new Error(`ffmpeg could not start: ${e.message}`)));
        ff.stdin.once("error", (e) => rej(new Error(`ffmpeg closed its input: ${e.message}`)));
        ff.once("close", (code) => (finished && code === 0 ? res() : rej(new Error(`ffmpeg exited ${code} while writing ${out}`))));
    });
    ended.catch(() => { }); // raced below and awaited at the end; never an unhandled rejection
    try {
        for (let i = 0; i < frames; i++) {
            const buf = await Promise.race([frame(i), ended.then(() => { throw new Error(`ffmpeg stopped early while writing ${out}`); })]);
            if (!ff.stdin.write(buf))
                await Promise.race([new Promise((r) => ff.stdin.once("drain", () => r())), ended]);
        }
        finished = true;
        ff.stdin.end();
        await ended;
    }
    finally {
        if (!finished || ff.exitCode === null) {
            ff.stdin.destroy();
            ff.kill("SIGKILL");
        }
    }
}
/** `--formats` as a list of cover formats. */
function parseFormats(value) {
    if (value === undefined)
        return undefined;
    const list = value.split(",").map((s) => s.trim()).filter(Boolean);
    if (!list.length)
        throw new Error(`--formats needs one or more of ${FORMAT_NAMES.join(", ")}, such as --formats 9:16,16:9`);
    for (const f of list)
        if (!FORMAT_NAMES.includes(f))
            throw new Error(`--formats: "${f}" is not a format; use ${FORMAT_NAMES.join(", ")}`);
    return list;
}
/** The part of a video's brand a cover draws. */
function coverBrand(b) {
    return { name: b.name, logo: b.logo, colors: { ground: b.colors.ground, ink: b.colors.ink, accent: b.colors.accent }, fonts: { sans: b.fonts.sans }, ...(b.art ? { art: b.art } : {}) };
}
/**
 * Loads every hook's storyCover in the video's brand (a brand the cover names applies to its own stills only), each error prefixed with the
 * short.json field that names the cover. loadSpec has already checked that each file exists.
 */
function storyCovers({ spec, dir }) {
    return spec.lines.flatMap((l, beat) => {
        if (l.scene.kind !== "hook" || l.scene.storyCover === undefined)
            return [];
        try {
            // The logo is relative to short.json; made absolute so a cover in another folder still finds it.
            const brand = { ...coverBrand(spec.brand), logo: (0, node_path_1.resolve)(dir, spec.brand.logo) };
            return [{ beat, loaded: loadCover((0, node_path_1.resolve)(dir, l.scene.storyCover), brand, { videoBrand: true }) }];
        }
        catch (e) {
            throw new Error(`short.json lines[${beat}].scene.storyCover: ${e instanceof Error ? e.message : String(e)}`);
        }
    });
}
/** The camera a story cover's plate gets in the video, as picture beats take it (render.ts data-cam): drift pans left. */
function coverCamera(m) {
    const move = m?.move ?? "in";
    if (move === "still")
        return null;
    return { move: move === "drift" ? "left" : "in", amount: spec_1.CAMERA_AMOUNTS[m?.amount ?? "subtle"] };
}
/**
 * Only the brand a cover.json wears (its own, else the short.json beside it), without checking its pictures: the art
 * command builds the prompt that makes those pictures, so they need not exist yet.
 */
function loadCoverBrand(file) {
    const raw = JSON.parse((0, node_fs_1.readFileSync)(file, "utf8"));
    if (raw.brand !== undefined) {
        checkBrand(raw.brand, "brand");
        return raw.brand;
    }
    const short = (0, node_path_1.join)((0, node_path_1.dirname)((0, node_path_1.resolve)(file)), "short.json");
    if (!(0, node_fs_1.existsSync)(short))
        fail("brand", "is required when no short.json sits beside cover.json (a standalone cover names its own brand: name, logo, colors.ground, colors.ink, colors.accent, fonts.sans)");
    return coverBrand((0, spec_1.loadSpec)(short).spec.brand);
}
/**
 * theme.wash: the first story cover's art laid into the ground colour at `opacity`, cropped to width × height around
 * the art's focus, as one opaque PNG. The video puts it under every beat (cards and opaque beats stand over it) and the
 * deck uses it as each slide's background, so both show the same picture. Null when the spec has no story cover.
 */
async function washPng(stories, ground, opacity, stage) {
    const story = stories[0];
    if (!story || opacity <= 0)
        return null;
    // sharp takes whole pixels; a custom format can give a fractional stage, and the layer stretches to it anyway.
    const size = { width: Math.round(stage.width), height: Math.round(stage.height) };
    const { cover, dir } = story.loaded;
    // sRGB throughout, so grayscale art has the three bands the blend below expects.
    const src = (0, sharp_1.default)((0, node_path_1.resolve)(dir, cover.art.src)).autoOrient().pipelineColourspace("srgb");
    const meta = await src.metadata();
    const { width: aw, height: ah } = meta.autoOrient;
    // Scaled to cover the frame, then cut around the focus point, kept inside the picture.
    const s = Math.max(size.width / aw, size.height / ah);
    const sw = Math.max(size.width, Math.round(aw * s)), sh = Math.max(size.height, Math.round(ah * s));
    const [fx, fy] = cover.art.focus ?? [0.5, 0.5];
    const left = Math.min(sw - size.width, Math.max(0, Math.round(fx * sw - size.width / 2)));
    const top = Math.min(sh - size.height, Math.max(0, Math.round(fy * sh - size.height / 2)));
    const g = [1, 3, 5].map((i) => parseInt(ground.slice(i, i + 2), 16));
    // out = art × opacity + ground × (1 − opacity), channel by channel; transparency in the art falls back to the ground.
    return src.resize(sw, sh).extract({ left, top, width: size.width, height: size.height })
        .flatten({ background: ground }).removeAlpha()
        .linear([opacity, opacity, opacity], g.map((v) => v * (1 - opacity)))
        .png().toBuffer();
}
