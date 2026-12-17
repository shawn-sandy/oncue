// @ts-check
/**
 * Turns a hook or cta beat into an html beat: a local image fills the whole frame behind the beat's own headline and
 * text, which keep their cue words. The script generates nothing (generation spends credits and is the model's job, see
 * the visuals skill); it only places a picture the person or the model already has. The beat's vo is never touched.
 *
 *   node art-beat.mjs <short.json> <beat> <image> [--write]
 *
 * <beat> is 1-based. The picture is re-encoded as a JPEG, long side at most 1600 px, and refused when its data URI
 * would still pass 150 KB, because html beats take pictures only as data: URIs and they all live inside short.json.
 */
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const MAX_SIDE = 1600, LIMIT = 150 * 1024;
const die = (/** @type {string} */ msg, code = 1) => { console.error(`art-beat: ${msg}`); process.exit(code); };

const args = process.argv.slice(2);
const write = args.includes("--write");
const [file, beatArg, image] = args.filter((a) => !a.startsWith("--"));
if (!file || !beatArg || !image) die("usage: node art-beat.mjs <short.json> <beat> <image> [--write]", 2);

// The engine is the folder this runs from (the workspace oncue-engine/): an installed plugin's own engine has no node_modules.
const root = process.cwd();
if (!existsSync(join(root, "dist", "spec.js")) || !existsSync(join(root, "node_modules", "sharp"))) die(`run this from the OnCue engine folder (oncue-engine/, with npm install done); ${root} is not one`, 2);
const require = createRequire(join(root, "package.json"));
const engine = (/** @type {string} */ p) => join(root, p);
try { require(engine("dist/spec.js")).loadSpec(file); } catch (e) { die(String(/** @type {Error} */ (e).message ?? e)); }

const raw = JSON.parse(readFileSync(file, "utf8"));
const beat = Number(beatArg);
const line = Number.isInteger(beat) ? raw.lines[beat - 1] : undefined;
if (!line) die(`beat ${beatArg} is not in ${file} (it has ${raw.lines.length})`, 2);
const sc = line.scene;
if (sc.kind !== "hook" && sc.kind !== "cta") die(`beat ${beat} is a ${sc.kind} beat; art takes hook, cta beats (a picture behind a list or grid would sit under its text)`, 2);
if (!existsSync(image)) die(`image not found: ${image}`, 2);

// The cap. Quality steps down once; past that the picture is the problem, so say so with the number.
/** @type {typeof import("sharp")} */
const sharp = require(engine("node_modules/sharp"));
/** @param {number} quality */
const encode = (quality) => sharp(image).rotate().resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true }).jpeg({ quality }).toBuffer();
/** @type {Buffer} */
let jpeg;
try {
  jpeg = await encode(78);
  if (Math.ceil((jpeg.length * 4) / 3) + 23 > LIMIT) jpeg = await encode(60);
} catch (e) { die(`cannot read ${image} as an image (${String(/** @type {Error} */ (e).message ?? e).split("\n")[0]})`); }
const uri = `data:image/jpeg;base64,${jpeg.toString("base64")}`;
if (uri.length > LIMIT) die(`${image} is still ${Math.ceil(uri.length / 1024)} KB as an embedded JPEG at ${MAX_SIDE} px; the limit is 150 KB. Use a simpler, smoother picture (art with fine grain or noise does not compress).`);

/** Drops the {accent} and `mono` marks. @param {string} s */
const plain = (s) => s.replace(/[{}`]/g, "");
/** @param {string} s */
const escHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** @param {string} s */
const esc = (s) => escHtml(plain(s));
/** Rich text as html: {braces} become the accent span. @param {string} s */
const rich = (s) => escHtml(s.replace(/`/g, "")).replace(/\{([^}]*)\}/g, '<span class="ocx-hi">$1</span>').replace(/[{}]/g, "");

/** Text blocks in reading order: [cue name, cue, tag, class, html, plain text]. */
/** @type {{ name: string, cue: object | undefined, tag: string, cls: string, html: string, text: string }[]} */
const blocks = [{ name: "headline", cue: sc.headlineCue, tag: "h1", cls: "ocx-head", html: rich(sc.headline), text: plain(sc.headline) }];
if (sc.sub) blocks.push({ name: "sub", cue: sc.subCue, tag: "p", cls: "ocx-sub", html: rich(sc.sub), text: plain(sc.sub) });
if (sc.pill) blocks.push({ name: "pill", cue: sc.pill.cue, tag: "p", cls: "ocx-pill", html: `${sc.pill.icon ? `{{icon:${sc.pill.icon}}} ` : ""}${esc(sc.pill.text)}`, text: plain(sc.pill.text) });
if (sc.follow) blocks.push({ name: "follow", cue: sc.followCue, tag: "p", cls: "ocx-follow", html: esc(sc.follow), text: plain(sc.follow) });

const text = blocks.map((b, i) => `<${b.tag} class="${b.cls}" data-fx="up" data-cue="${b.cue ? b.name : "start"}" data-delay="${b.cue ? 0 : 0.2 + i * 0.25}">${b.html}</${b.tag}>`).join("");
const html = `<div class="ocx-root"><div class="ocx-art" data-fx="fade" data-cue="start" data-dur="0.8"></div><div class="ocx-shade"></div><div class="ocx-copy">${text}</div></div>`;

const css = `
.ocx-root{position:absolute;inset:0;--u:1cqw;color:var(--ink);font-family:"Sans"}
.ocx-root{.wide &{--u:1cqh}}
.ocx-art{position:absolute;inset:0;background:url(${uri}) center/cover var(--ground)}
.ocx-shade{position:absolute;inset:0;background:color-mix(in srgb,var(--ground) 40%,transparent)}
.ocx-copy{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:calc(2.4*var(--u));padding:var(--safe-t) var(--safe-x) var(--safe-b);text-align:center}
.ocx-head{font-size:calc(9*var(--u));line-height:1.04}
.ocx-hi{color:var(--accent)}
.ocx-sub{margin:0;font-size:calc(3.8*var(--u));color:var(--muted)}
.ocx-pill{margin:0;padding:calc(1.2*var(--u)) calc(2.6*var(--u));border-radius:999px;background:var(--accent);color:var(--ground);font:600 calc(3.2*var(--u))/1 "Mono"}
.ocx-follow{margin:0;font-size:calc(3*var(--u));color:var(--muted)}
`.trim();

/** @type {Record<string, unknown>} */
const cues = Object.fromEntries(blocks.filter((b) => b.cue).map((b) => [b.name, b.cue]));
/** @type {Record<string, unknown>} */
const scene = { kind: "html", kicker: sc.kicker ?? sc.headline.replace(/[{}`]/g, ""), title: sc.headline, html, css, cues, points: blocks.map((b) => b.text) };

if (write) {
  line.scene = scene;
  // Check the edited spec on a temp file beside short.json (paths resolve the same) and swap it in only if the engine accepts it.
  const tmp = join(dirname(file), `.short.${process.pid}.tmp.json`);
  writeFileSync(tmp, JSON.stringify(raw, null, 2) + "\n");
  try { require(engine("dist/spec.js")).loadSpec(tmp); } catch (e) { rmSync(tmp, { force: true }); die(String(/** @type {Error} */ (e).message ?? e)); }
  renameSync(tmp, file);
  console.error(`art-beat: beat ${beat} is now an html beat over ${Math.ceil(uri.length / 1024)} KB of art; run check and stills`);
} else console.log(JSON.stringify(scene));
