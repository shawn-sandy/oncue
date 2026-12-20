/**
 * cover.json: a story's cover, a poster of the story that stands on its own. It is laid out once from layers (the art
 * plate, an optional subject cut-out, the title lockup, a meta line and the project's brand mark) and rendered at
 * every format it lists, as a PNG still and, with motion, as a short silent loop whose first frame is the still.
 *
 * Colours, type and logo come from the project's design system: short.json's brand beside cover.json, or cover.json's
 * own brand for a cover with no video. `style` names the layout; cinematic is the first. A new layout adds its name to
 * COVER_LAYOUTS and its CSS to LAYOUT_CSS, and keeps the same layers, so a cover can change style without new art.
 */
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { checkArt as checkArtDirection, type Art } from "./art";
import { launchBrowser, type Size } from "./capture";
import { esc, fontFile, rich } from "./markup";
import { CAMERA_AMOUNTS, contrast, loadSpec, type Brand, type CameraAmount, type LoadedSpec, type Rich } from "./spec";

/** The cover layouts the engine draws. Each uses every layer below; only the composition differs. */
export const COVER_LAYOUTS = ["cinematic"] as const;
export type CoverLayout = (typeof COVER_LAYOUTS)[number];

/** The formats a cover renders at: the Short's own cover, a feed post, a square promo and a YouTube thumbnail. */
export const COVER_FORMATS = {
  "9:16": { width: 1080, height: 1920 },
  "4:5": { width: 1080, height: 1350 },
  "1:1": { width: 1080, height: 1080 },
  "16:9": { width: 1920, height: 1080 },
} as const satisfies Record<string, Size>;
export type CoverFormat = keyof typeof COVER_FORMATS;
const FORMAT_NAMES = Object.keys(COVER_FORMATS) as CoverFormat[];

/** How the art plate moves in the loop: push in and back, drift sideways and back, or hold still. */
export const COVER_MOVES = ["in", "drift", "still"] as const;
export type CoverMove = (typeof COVER_MOVES)[number];

/** A picture layer (PNG or JPEG, relative to cover.json). focus is the point, from 0 to 1 across and down, that every crop keeps in frame. */
export interface CoverArt { src: string; alt: string; focus?: [number, number] }
export interface CoverMotion { move?: CoverMove; amount?: CameraAmount; seconds?: number }
/** A brand for a cover with no short.json beside it: only what a cover draws. */
export interface CoverBrand { name: string; logo: string; colors: { ground: string; ink: string; accent: string }; fonts: { sans: string }; art?: Art }

export interface CoverSpec {
  style: CoverLayout;
  /** The story's title; {braces} mark the accent words. */
  title: Rich;
  /** A short label above the title, such as the series or the story's number. */
  kicker?: string;
  /** One line under the title saying what the story is about. */
  tagline?: Rich;
  /** The call to action on the pill, such as "Watch the Short". */
  cta?: string;
  /** The full-bleed plate: the story's key moment. */
  art: CoverArt;
  /** An optional cut-out (a PNG with transparency) of the story's subject, layered over the plate so it can move apart from it. */
  subject?: CoverArt;
  /** Which formats to render; all four when left out. */
  formats?: CoverFormat[];
  motion?: CoverMotion;
  brand?: CoverBrand;
}

export interface LoadedCover { cover: CoverSpec; dir: string; brand: CoverBrand; logoPath: string; warnings: string[] }

const HEX = /^#[0-9a-fA-F]{6}$/;
function fail(path: string, msg: string): never { throw new Error(`cover.json ${path}: ${msg}`); }
function str(v: unknown, path: string): asserts v is string { if (typeof v !== "string" || !v.trim()) fail(path, "must be a non-empty string"); }
function only(o: object, keys: readonly string[], at: string): void {
  for (const k of Object.keys(o)) if (!keys.includes(k)) fail(`${at}.${k}`, `is not a key here; use ${keys.join(", ")}`);
}

function checkArt(a: unknown, at: string, dir: string): asserts a is CoverArt {
  if (!a || typeof a !== "object" || Array.isArray(a)) fail(at, 'must be an object such as { "src": "images/cover.png", "alt": "…" }');
  only(a, ["src", "alt", "focus"], at);
  const { src, alt, focus } = a as Record<string, unknown>;
  str(src, `${at}.src`); str(alt, `${at}.alt`);
  if (!/\.(png|jpe?g)$/i.test(src)) fail(`${at}.src`, `must be a PNG or JPEG file (.png, .jpg or .jpeg), got "${src}"`);
  const file = resolve(dir, src);
  if (!existsSync(file) || !statSync(file).isFile()) fail(`${at}.src`, `file not found: ${file} (paths are relative to cover.json)`);
  if (focus !== undefined && !(Array.isArray(focus) && focus.length === 2 && focus.every((n) => typeof n === "number" && n >= 0 && n <= 1)))
    fail(`${at}.focus`, "must be [x, y], each from 0 to 1");
}

function checkBrand(b: unknown, at: string): asserts b is CoverBrand {
  if (!b || typeof b !== "object") fail(at, "must be an object");
  const { name, logo, colors, fonts } = b as Record<string, unknown>;
  str(name, `${at}.name`); str(logo, `${at}.logo`);
  if (!colors || typeof colors !== "object") fail(`${at}.colors`, "needs ground, ink and accent");
  for (const k of ["ground", "ink", "accent"] as const) if (!HEX.test(String((colors as Record<string, unknown>)[k]))) fail(`${at}.colors.${k}`, "must be #rrggbb");
  if (!fonts || typeof fonts !== "object") fail(`${at}.fonts`, "needs sans");
  str((fonts as Record<string, unknown>)["sans"], `${at}.fonts.sans`);
  const art = (b as Record<string, unknown>)["art"];
  if (art !== undefined) checkArtDirection(art, `${at}.art`, fail);
}

/**
 * Reads and checks cover.json; every error names the field to fix. The brand is cover.json's own, else projectBrand
 * (a video's brand, when its hook opens on this cover), else the brand of the short.json beside it, so a project's
 * covers always wear its design system.
 */
export function loadCover(file: string, projectBrand?: CoverBrand, opts: { videoBrand?: boolean } = {}): LoadedCover {
  const cover = JSON.parse(readFileSync(file, "utf8")) as CoverSpec;
  const dir = dirname(resolve(file));
  only(cover, ["style", "title", "kicker", "tagline", "cta", "art", "subject", "formats", "motion", "brand"], "");
  if (!(COVER_LAYOUTS as readonly unknown[]).includes(cover.style)) fail("style", `must be one of ${COVER_LAYOUTS.join(", ")}`);
  str(cover.title, "title");
  for (const k of ["kicker", "tagline", "cta"] as const) if (cover[k] !== undefined) str(cover[k], k);
  checkArt(cover.art, "art", dir);
  if (cover.subject !== undefined) {
    checkArt(cover.subject, "subject", dir);
    if (!/\.png$/i.test(cover.subject.src)) fail("subject.src", "must be a PNG with a transparent background, so the plate shows around it");
  }
  if (cover.formats !== undefined) {
    if (!Array.isArray(cover.formats) || cover.formats.length === 0) fail("formats", `must list one or more of ${FORMAT_NAMES.join(", ")}`);
    for (const f of cover.formats) if (!(FORMAT_NAMES as unknown[]).includes(f)) fail("formats", `"${String(f)}" is not a format; use ${FORMAT_NAMES.join(", ")}`);
  }
  if (cover.motion !== undefined) {
    const m = cover.motion as Record<string, unknown>;
    if (!m || typeof m !== "object") fail("motion", 'must be an object such as { "move": "in" }');
    only(m, ["move", "amount", "seconds"], "motion");
    if (m["move"] !== undefined && !(COVER_MOVES as readonly unknown[]).includes(m["move"])) fail("motion.move", `must be one of ${COVER_MOVES.join(", ")}`);
    if (m["amount"] !== undefined && !Object.hasOwn(CAMERA_AMOUNTS, String(m["amount"]))) fail("motion.amount", `must be one of ${Object.keys(CAMERA_AMOUNTS).join(", ")}`);
    const s = m["seconds"];
    if (s !== undefined && (typeof s !== "number" || s < 2 || s > 20)) fail("motion.seconds", "must be a number of seconds from 2 to 20");
  }

  let brand: CoverBrand;
  if (cover.brand !== undefined) checkBrand(cover.brand, "brand");
  if (opts.videoBrand && projectBrand) {
    // Inside a video, the cover wears the video's brand, so one video never mixes two; its own brand is for its stills.
    brand = projectBrand;
  } else if (cover.brand !== undefined) {
    brand = cover.brand;
  } else if (projectBrand) {
    brand = projectBrand;
  } else {
    const short = join(dir, "short.json");
    if (!existsSync(short)) fail("brand", "is required when no short.json sits beside cover.json (a standalone cover names its own brand: name, logo, colors.ground, colors.ink, colors.accent, fonts.sans)");
    brand = coverBrand(loadSpec(short).spec.brand);
  }
  const logoPath = resolve(dir, brand.logo);
  if (!existsSync(logoPath)) fail("brand.logo", `file not found: ${logoPath}`);

  const warnings: string[] = [];
  const c = brand.colors;
  // The title sits on the ground colour's scrim, so ink on ground is the pair that must read.
  if (contrast(c.ink, c.ground) < 4.5) warnings.push(`brand ink on ground is ${contrast(c.ink, c.ground).toFixed(2)}:1; the title needs 4.5:1 or more over the scrim.`);
  if (contrast(c.accent, c.ground) < 3) warnings.push(`brand accent on ground is ${contrast(c.accent, c.ground).toFixed(2)}:1; accent words in the title need 3:1 or more at this size.`);
  return { cover, dir, brand, logoPath, warnings };
}

/** Decodes each picture in full and warns when one is too small to stay sharp at the largest format it fills. */
export async function checkCoverPictures(loaded: LoadedCover): Promise<string[]> {
  const out: string[] = [];
  const layers: [string, CoverArt | undefined][] = [["art", loaded.cover.art], ["subject", loaded.cover.subject]];
  for (const [at, a] of layers) {
    if (!a) continue;
    const file = resolve(loaded.dir, a.src);
    const unreadable = (e: unknown): never => fail(`${at}.src`, `cannot be read as a picture (${e instanceof Error ? e.message.split("\n")[0] : e}): ${file}`);
    const meta = await sharp(file).metadata().catch(unreadable);
    if (meta.format !== "png" && meta.format !== "jpeg") fail(`${at}.src`, `is a ${meta.format} picture named like a PNG or JPEG; convert it: ${file}`);
    await sharp(file).stats().catch(unreadable);
    if (at === "art" && Math.min(meta.width ?? 0, meta.height ?? 0) < 1080) out.push(`art is ${meta.width}×${meta.height}; at least 1080 px on the short side (1920 on the long side for 16:9) keeps every crop sharp.`);
    if (at === "subject" && !meta.hasAlpha) out.push("subject has no transparency, so it covers the plate as a rectangle; cut it out to a PNG with a transparent background.");
  }
  return out;
}

/** Per-format layout: type sizes and where each layer sits. Wide frames put the lockup beside the subject; the rest stack it at the foot. */
interface Frame { wide: boolean; title: number; tagline: number; pad: number }
function frameFor(f: CoverFormat): Frame {
  switch (f) {
    case "9:16": return { wide: false, title: 136, tagline: 40, pad: 80 };
    case "4:5": return { wide: false, title: 112, tagline: 36, pad: 72 };
    case "1:1": return { wide: false, title: 100, tagline: 34, pad: 68 };
    case "16:9": return { wide: true, title: 120, tagline: 36, pad: 96 };
  }
}

/** Where the lockup ends above the foot: clear of the CTA pill when there is one. */
const footClear = (f: Frame, cta: boolean): number => Math.round(cta ? f.pad * 0.7 + 110 : f.pad);

const LAYOUT_CSS: Record<CoverLayout, (f: Frame, size: Size, cta: boolean) => string> = {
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

function rgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/** Writes <out>/<slug>.html for one format with its fonts, logo and pictures beside it; returns the page's path. */
export function writeCoverPage(loaded: LoadedCover, format: CoverFormat, outDir: string, engineRoot: string): string {
  const { cover, brand, dir } = loaded;
  const size = COVER_FORMATS[format], f = frameFor(format), c = brand.colors;
  mkdirSync(join(outDir, "fonts"), { recursive: true });
  const faces = [400, 600, 800].map((w) => {
    copyFileSync(fontFile(brand.fonts.sans, w, engineRoot), join(outDir, "fonts", `sans-${w}.woff2`));
    return `@font-face{font-family:"Sans";src:url(fonts/sans-${w}.woff2) format("woff2");font-weight:${w}}`;
  });
  copyFileSync(loaded.logoPath, join(outDir, "logo.png"));
  const place = (a: CoverArt, name: string): string => {
    const to = `${name}${extname(a.src).toLowerCase()}`;
    copyFileSync(resolve(dir, a.src), join(outDir, to));
    return to;
  };
  const art = place(cover.art, "art");
  const subject = cover.subject ? place(cover.subject, "subject") : null;
  const [fx, fy] = cover.art.focus ?? [0.5, 0.5];
  const m = cover.motion ?? {};
  const motion = { move: m.move ?? "in", amount: CAMERA_AMOUNTS[m.amount ?? "subtle"], seconds: m.seconds ?? 6, fx };
  const slug = format.replace(":", "x");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(cover.title.replace(/[{}`]/g, ""))}</title>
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
<div class="plate"><img src="${art}" alt="${esc(cover.art.alt)}"></div>
${subject && cover.subject ? `<div class="layer subject"><img src="${subject}" alt="${esc(cover.subject.alt)}"></div>` : ""}
<div class="scrim"></div>
<div class="top"><span class="mark"><img src="logo.png" alt="">${esc(brand.name)}</span>${cover.kicker ? `<span class="kicker">${esc(cover.kicker)}</span>` : ""}</div>
<div class="lockup"><h1 class="title">${rich(cover.title)}</h1>${cover.tagline ? `<p class="tagline">${rich(cover.tagline)}</p>` : ""}</div>
${cover.cta ? `<div class="foot"><span class="cta">${esc(cover.cta)}</span></div>` : ""}
<script>window.MOTION = ${JSON.stringify(motion)};${RENDER}</script>
</body></html>`;
  const page = join(outDir, `${slug}.html`);
  writeFileSync(page, html);
  return page;
}

/**
 * The formats every cover keeps, whatever cover.json lists: a 16:9 thumbnail always, and the 9:16 cover too
 * when the video beside it is vertical (a Short). Both are crops of the same art, so they cost nothing extra.
 */
export function requiredFormats(dir: string): CoverFormat[] {
  const short = join(dir, "short.json");
  if (!existsSync(short)) return ["16:9"];
  try {
    const format = (JSON.parse(readFileSync(short, "utf8")) as { format?: { width?: number; height?: number } }).format;
    return format?.width !== undefined && format.height !== undefined && format.height > format.width ? ["9:16", "16:9"] : ["16:9"];
  } catch { return ["16:9"]; }
}

/** The formats a full render makes: cover.json's list (all four when unset) plus the required ones, in the usual order. */
export function coverFormats(loaded: LoadedCover): CoverFormat[] {
  const want = new Set<CoverFormat>([...(loaded.cover.formats ?? FORMAT_NAMES), ...requiredFormats(loaded.dir)]);
  return FORMAT_NAMES.filter((f) => want.has(f));
}

export interface CoverResult { format: CoverFormat; png: string; mp4?: string; scale: number; fits: boolean }

interface CoverWindow { renderAt: (t: number) => void; ready?: boolean; bootError?: string; FIT?: { scale: number; fits: boolean } }

/**
 * Renders each format: a PNG still at t = 0 and, with motion, a silent H.264 loop of motion.seconds at fps.
 * Pages are built in a scratch folder, so the outputs folder holds only what the person keeps.
 */
export async function renderCover(loaded: LoadedCover, outDir: string, engineRoot: string, opts: { formats?: CoverFormat[]; motion?: boolean; fps?: number } = {}): Promise<CoverResult[]> {
  // --formats re-renders just the named ones; a full render always keeps the required formats.
  const formats = opts.formats ?? coverFormats(loaded);
  const fps = opts.fps ?? 30;
  const seconds = loaded.cover.motion?.seconds ?? 6;
  mkdirSync(outDir, { recursive: true });
  const pagesDir = mkdtempSync(join(tmpdir(), "oncue-cover-"));
  try {
    const browser = await launchBrowser();
    const results: CoverResult[] = [];
    try {
      for (const format of formats) {
        const size = COVER_FORMATS[format], slug = format.replace(":", "x");
        const file = writeCoverPage(loaded, format, pagesDir, engineRoot);
        const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
        await page.goto(pathToFileURL(file).href);
        await page.waitForFunction(() => { const w = window as unknown as CoverWindow; return w.ready === true || w.bootError !== undefined; }, undefined, { timeout: 15000 });
        const boot = await page.evaluate(() => (window as unknown as CoverWindow).bootError);
        if (boot) throw new Error(`Cover page ${format} failed to start: ${boot}`);
        const fit = await page.evaluate(() => (window as unknown as CoverWindow).FIT ?? { scale: 1, fits: true });
        const png = join(outDir, `cover-${slug}.png`);
        await page.evaluate(() => (window as unknown as CoverWindow).renderAt(0));
        writeFileSync(png, await page.screenshot({ type: "png", clip: { x: 0, y: 0, ...size } }));
        const result: CoverResult = { format, png, ...fit };
        if (opts.motion) {
          const mp4 = join(outDir, `cover-${slug}.mp4`);
          await encodeLoop(mp4, Math.round(seconds * fps), fps, async (i) => {
            await page.evaluate((t: number) => (window as unknown as CoverWindow).renderAt(t), i / fps);
            return page.screenshot({ type: "jpeg", quality: 92, clip: { x: 0, y: 0, ...size } });
          });
          result.mp4 = mp4;
        }
        await page.close();
        results.push(result);
      }
      return results;
    } finally { await browser.close(); }
  } finally { rmSync(pagesDir, { recursive: true, force: true }); }
}

/**
 * Pipes frames 0..frames-1 to ffmpeg as one silent H.264 file; frame `frames` would equal frame 0, so the loop joins cleanly.
 * If ffmpeg exits or its pipe breaks mid-loop, no "drain" ever comes, so every write and every wait for drain also
 * races `ended`, which rejects the moment the encoder stops: the render fails and its browser is closed instead of hanging.
 */
async function encodeLoop(out: string, frames: number, fps: number, frame: (i: number) => Promise<Buffer>): Promise<void> {
  const ff = spawn("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
    "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(fps), "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
  let finished = false;
  const ended = new Promise<void>((res, rej) => {
    ff.once("error", (e) => rej(new Error(`ffmpeg could not start: ${e.message}`)));
    ff.stdin.once("error", (e) => rej(new Error(`ffmpeg closed its input: ${e.message}`)));
    ff.once("close", (code) => (finished && code === 0 ? res() : rej(new Error(`ffmpeg exited ${code} while writing ${out}`))));
  });
  ended.catch(() => {}); // raced below and awaited at the end; never an unhandled rejection
  try {
    for (let i = 0; i < frames; i++) {
      const buf = await Promise.race([frame(i), ended.then(() => { throw new Error(`ffmpeg stopped early while writing ${out}`); })]);
      if (!ff.stdin.write(buf)) await Promise.race([new Promise<void>((r) => ff.stdin.once("drain", () => r())), ended]);
    }
    finished = true;
    ff.stdin.end();
    await ended;
  } finally { if (!finished || ff.exitCode === null) { ff.stdin.destroy(); ff.kill("SIGKILL"); } }
}

/** `--formats` as a list of cover formats. */
export function parseFormats(value: string | undefined): CoverFormat[] | undefined {
  if (value === undefined) return undefined;
  const list = value.split(",").map((s) => s.trim()).filter(Boolean);
  if (!list.length) throw new Error(`--formats needs one or more of ${FORMAT_NAMES.join(", ")}, such as --formats 9:16,16:9`);
  for (const f of list) if (!(FORMAT_NAMES as string[]).includes(f)) throw new Error(`--formats: "${f}" is not a format; use ${FORMAT_NAMES.join(", ")}`);
  return list as CoverFormat[];
}

/** The part of a video's brand a cover draws. */
export function coverBrand(b: Brand): CoverBrand {
  return { name: b.name, logo: b.logo, colors: { ground: b.colors.ground, ink: b.colors.ink, accent: b.colors.accent }, fonts: { sans: b.fonts.sans }, ...(b.art ? { art: b.art } : {}) };
}

/** A hook beat that opens on a story cover: its beat index and the loaded cover. */
export interface StoryCover { beat: number; loaded: LoadedCover }

/**
 * Loads every hook's storyCover in the video's brand (a brand the cover names applies to its own stills only), each error prefixed with the
 * short.json field that names the cover. loadSpec has already checked that each file exists.
 */
export function storyCovers({ spec, dir }: LoadedSpec): StoryCover[] {
  return spec.lines.flatMap((l, beat) => {
    if (l.scene.kind !== "hook" || l.scene.storyCover === undefined) return [];
    try {
      // The logo is relative to short.json; made absolute so a cover in another folder still finds it.
      const brand = { ...coverBrand(spec.brand), logo: resolve(dir, spec.brand.logo) };
      return [{ beat, loaded: loadCover(resolve(dir, l.scene.storyCover), brand, { videoBrand: true }) }];
    } catch (e) {
      throw new Error(`short.json lines[${beat}].scene.storyCover: ${e instanceof Error ? e.message : String(e)}`);
    }
  });
}

/** The camera a story cover's plate gets in the video, as picture beats take it (render.ts data-cam): drift pans left. */
export function coverCamera(m: CoverMotion | undefined): { move: "in" | "left"; amount: number } | null {
  const move = m?.move ?? "in";
  if (move === "still") return null;
  return { move: move === "drift" ? "left" : "in", amount: CAMERA_AMOUNTS[m?.amount ?? "subtle"] };
}

/**
 * Only the brand a cover.json wears (its own, else the short.json beside it), without checking its pictures: the art
 * command builds the prompt that makes those pictures, so they need not exist yet.
 */
export function loadCoverBrand(file: string): CoverBrand {
  const raw = JSON.parse(readFileSync(file, "utf8")) as { brand?: unknown };
  if (raw.brand !== undefined) {
    checkBrand(raw.brand, "brand");
    return raw.brand;
  }
  const short = join(dirname(resolve(file)), "short.json");
  if (!existsSync(short)) fail("brand", "is required when no short.json sits beside cover.json (a standalone cover names its own brand: name, logo, colors.ground, colors.ink, colors.accent, fonts.sans)");
  return coverBrand(loadSpec(short).spec.brand);
}

/**
 * theme.wash: the first story cover's art laid into the ground colour at `opacity`, cropped to width × height around
 * the art's focus, as one opaque PNG. The video puts it under every beat (cards and opaque beats stand over it) and the
 * deck uses it as each slide's background, so both show the same picture. Null when the spec has no story cover.
 */
export async function washPng(stories: StoryCover[], ground: string, opacity: number, stage: Size): Promise<Buffer | null> {
  const story = stories[0];
  if (!story || opacity <= 0) return null;
  // sharp takes whole pixels; a custom format can give a fractional stage, and the layer stretches to it anyway.
  const size = { width: Math.round(stage.width), height: Math.round(stage.height) };
  const { cover, dir } = story.loaded;
  // sRGB throughout, so grayscale art has the three bands the blend below expects.
  const src = sharp(resolve(dir, cover.art.src)).autoOrient().pipelineColourspace("srgb");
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
