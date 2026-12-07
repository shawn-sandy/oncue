// @ts-check
/**
 * Draws a video's cover from the video's own prompt, so every video gets its own look instead of one shared poster.
 * The prompt's words pick a motif (terminal, network, layers, bloom, waves or orbit); a hash of the prompt picks the
 * hue, the layout and where the motif's shapes fall. Same prompt, same cover. Free and offline: an SVG drawn here and
 * turned into a PNG with the engine's sharp.
 *
 *   node cover.mjs [short.json] --prompt "<the video's prompt>" --out <cover.png> [--size 1080x1920] [--art]
 *
 * With short.json the size comes from its format and the headline from its first hook beat; without --prompt the
 * prompt is its title plus the hook's vo. --art leaves the text out, for art-beat.mjs to place behind the hook's own
 * headline. Prints the chosen design as JSON.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const die = (/** @type {string} */ msg, code = 1) => { console.error(`cover: ${msg}`); process.exit(code); };
const args = process.argv.slice(2);
/** @param {string} name */
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const art = args.includes("--art");
const out = opt("--out");
const specFile = args.find((a, i) => !a.startsWith("--") && !["--prompt", "--out", "--size"].includes(args[i - 1] ?? ""));
if (!out) die('usage: node cover.mjs [short.json] --prompt "<prompt>" --out <cover.png> [--size WxH] [--art]', 2);

const require = createRequire(import.meta.url);
const engine = (/** @type {string} */ p) => fileURLToPath(new URL(`../../../engine/${p}`, import.meta.url));

/** @type {any} */
let spec;
if (specFile) {
  try { require(engine("dist/spec.js")).loadSpec(specFile); } catch (e) { die(String(/** @type {Error} */ (e).message ?? e)); }
  spec = JSON.parse(readFileSync(specFile, "utf8"));
}
const hook = spec?.lines?.find((/** @type {any} */ l) => l.scene.kind === "hook");
const prompt = opt("--prompt") ?? (spec ? `${spec.title} ${hook?.vo ?? ""}` : undefined);
if (!prompt?.trim()) die("give --prompt, or a short.json to read it from", 2);

const size = opt("--size")?.match(/^(\d+)x(\d+)$/);
if (opt("--size") && !size) die("--size must look like 1080x1920", 2);
const W = size ? Number(size[1]) : spec?.format?.width ?? 1080, H = size ? Number(size[2]) : spec?.format?.height ?? 1920;

// ---- What the prompt says ----

/** FNV-1a: a stable 32-bit hash, so the same prompt always draws the same cover. @param {string} s */
const hash = (s) => { let h = 0x811c9dc5; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0; return h; };
const seed = hash(prompt.trim().toLowerCase());
/** mulberry32, seeded by the prompt: where the motif's shapes fall. */
let s = seed;
const rand = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Each motif: the words that call for it, its hue range and whether its ground is dark. */
const MOTIFS = {
  terminal: { words: ["cli", "command", "terminal", "shell", "code", "api", "script", "git", "npm", "deploy", "bash"], hue: [95, 60], dark: true },
  network: { words: ["team", "org", "share", "sharing", "collaborat", "govern", "version", "company", "roll", "together"], hue: [200, 50], dark: true },
  layers: { words: ["load", "demand", "prompt", "context", "stack", "layer", "architecture", "works", "inside", "under"], hue: [250, 50], dark: false },
  bloom: { words: ["non-technical", "beginner", "simple", "everyday", "plain", "anyone", "users", "friendly", "newcomer"], hue: [330, 50], dark: false },
  waves: { words: ["voice", "audio", "sound", "music", "podcast", "flow", "stream", "listen", "speech"], hue: [170, 40], dark: false },
  orbit: { words: ["agent", "ai", "model", "launch", "future", "space", "automat", "intelligen"], hue: [20, 40], dark: true },
};
/** @typedef {keyof typeof MOTIFS} Motif */
const words = prompt.toLowerCase().split(/[^a-z0-9-]+/).filter(Boolean);
const scores = /** @type {[Motif, number][]} */ (Object.entries(MOTIFS).map(([k, m]) => [k, words.filter((w) => m.words.some((p) => w.startsWith(p))).length]));
const best = Math.max(...scores.map(([, n]) => n));
// ponytail: keyword scoring, not understanding; a prompt that names no motif's words falls back to its hash.
const motif = best > 0 ? /** @type {Motif} */ (scores.find(([, n]) => n === best)?.[0]) : /** @type {Motif} */ (Object.keys(MOTIFS)[seed % 6]);
const M = MOTIFS[motif];

/** HSL to #rrggbb. @param {number} h @param {number} sat @param {number} l */
const hsl = (h, sat, l) => {
  const a = (sat / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (/** @type {number} */ n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); };
  return `#${f(0)}${f(8)}${f(4)}`;
};
const hue = (M.hue[0] + (seed >>> 8) % M.hue[1]) % 360;
const palette = M.dark
  ? { ground: hsl(hue, 35, 9), soft: hsl(hue, 30, 22), accent: hsl((hue + 20) % 360, 85, 62), ink: hsl(hue, 20, 96), muted: hsl(hue, 15, 72) }
  : { ground: hsl(hue, 60, 95), soft: hsl(hue, 55, 84), accent: hsl(hue, 75, 42), ink: hsl(hue, 45, 12), muted: hsl(hue, 20, 34) };
const layout = /** @type {const} */ (["top", "center", "bottom"])[(seed >>> 4) % 3] ?? "top";

// Headline, kicker and sub from the prompt: "make an explainer short about X for Y: Z" → X, "For Y", Z.
const lead = /^\s*(please\s+)?((make|create|build|render|do)\s+)?(me\s+)?(an?\s+)?((explainer|promo|product|short|youtube|vertical|video|reel|tiktok)\s+)*(about|on|explaining|for)?\s*/i;
const [topicPart = "", ...rest] = prompt.replace(lead, "").split(/[:;.\n]|,\s*(?=\w+ing\b)/);
const forAt = topicPart.search(/\s+for\s+/i);
const cap = (/** @type {string} */ t) => t.charAt(0).toUpperCase() + t.slice(1);
const plain = (/** @type {string} */ t) => t.replace(/[{}`]/g, "").trim();
const headline = hook ? plain(hook.scene.headline) : cap((forAt > 0 ? topicPart.slice(0, forAt) : topicPart).trim()).split(/\s+/).slice(0, 8).join(" ");
const kicker = forAt > 0 ? cap(topicPart.slice(forAt).trim()) : spec?.brand?.name ?? "Explainer";
const sub = rest.join(" ").trim() ? cap(rest.join(", ").trim().replace(/\s+/g, " ")) : "";

// ---- Drawing ----

const u = Math.min(W, H) / 1080;
const r = (/** @type {number} */ n) => Math.round(n * 10) / 10;
const { ground, soft, accent, ink, muted } = palette;
const escXml = (/** @type {string} */ t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The motif's shapes, spread over the whole frame. @returns {string} */
function drawMotif() {
  const g = [];
  if (motif === "terminal") {
    const x0 = 60 * u, y0 = H * (layout === "top" ? 0.42 : 0.08), w = W - 120 * u, h = H * 0.5;
    g.push(`<rect x="${r(x0)}" y="${r(y0)}" width="${r(w)}" height="${r(h)}" rx="${r(28 * u)}" fill="${soft}" opacity=".55"/>`);
    ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => g.push(`<circle cx="${r(x0 + (48 + i * 40) * u)}" cy="${r(y0 + 44 * u)}" r="${r(12 * u)}" fill="${c}"/>`));
    for (let y = y0 + 110 * u, i = 0; y < y0 + h - 150 * u; y += 54 * u, i++) {
      const indent = (Math.floor(rand() * 3) * 48 + 48) * u, len = (0.2 + rand() * 0.55) * (w - indent - 60 * u);
      g.push(`<rect x="${r(x0 + indent)}" y="${r(y)}" width="${r(len)}" height="${r(18 * u)}" rx="${r(9 * u)}" fill="${i % 4 === 1 ? accent : muted}" opacity="${i % 4 === 1 ? 0.8 : 0.3}"/>`);
    }
    g.push(`<text x="${r(x0 + 48 * u)}" y="${r(y0 + h - 50 * u)}" font-family="Menlo, Monaco, monospace" font-weight="700" font-size="${r(90 * u)}" fill="${accent}">&gt;_</text>`);
  } else if (motif === "network") {
    const pts = Array.from({ length: 22 }, () => [rand() * W, rand() * H]);
    pts.forEach(([x1 = 0, y1 = 0], i) => pts.slice(i + 1).forEach(([x2 = 0, y2 = 0]) => {
      if (Math.hypot(x2 - x1, y2 - y1) < 380 * u) g.push(`<line x1="${r(x1)}" y1="${r(y1)}" x2="${r(x2)}" y2="${r(y2)}" stroke="${muted}" stroke-width="${r(3 * u)}" opacity=".35"/>`);
    }));
    pts.forEach(([x = 0, y = 0], i) => g.push(`<circle cx="${r(x)}" cy="${r(y)}" r="${r((i % 5 === 0 ? 30 : 14) * u)}" fill="${i % 5 === 0 ? accent : soft}" stroke="${ground}" stroke-width="${r(6 * u)}"/>`));
  } else if (motif === "layers") {
    const cx = W * (0.5 + (rand() - 0.5) * 0.3), cy = H * (layout === "top" ? 0.66 : layout === "bottom" ? 0.3 : 0.5);
    for (let i = 4; i >= 0; i--) {
      const y = cy + (i - 2) * 110 * u, w = 760 * u, h = 400 * u;
      g.push(`<g transform="translate(${r(cx)} ${r(y)}) skewY(-14) skewX(28)"><rect x="${r(-w / 2)}" y="${r(-h / 2)}" width="${r(w)}" height="${r(h)}" rx="${r(36 * u)}" fill="${i === 0 ? accent : soft}" opacity="${i === 0 ? 0.9 : 0.35 + i * 0.1}" stroke="${ground}" stroke-width="${r(5 * u)}"/></g>`);
    }
  } else if (motif === "bloom") {
    g.push(`<defs>${[accent, soft, accent].map((c, i) => `<radialGradient id="b${i}"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("")}</defs>`);
    for (let i = 0; i < 7; i++) g.push(`<circle cx="${r(rand() * W)}" cy="${r(rand() * H)}" r="${r((220 + rand() * 360) * u)}" fill="url(#b${i % 3})"/>`);
    for (let i = 0; i < 14; i++) g.push(`<circle cx="${r(rand() * W)}" cy="${r(rand() * H)}" r="${r((6 + rand() * 14) * u)}" fill="${accent}" opacity=".5"/>`);
  } else if (motif === "waves") {
    const amp = (40 + rand() * 50) * u, len = (300 + rand() * 200) * u;
    for (let i = 0; i < 9; i++) {
      const y0 = H * (0.12 + i * 0.1), ph = rand() * Math.PI * 2;
      const d = Array.from({ length: 49 }, (_, k) => { const x = (k / 48) * W; return `${k ? "L" : "M"}${r(x)} ${r(y0 + amp * Math.sin((x / len) * Math.PI * 2 + ph))}`; }).join(" ");
      g.push(`<path d="${d}" fill="none" stroke="${i % 3 === 1 ? accent : soft}" stroke-width="${r((i % 3 === 1 ? 10 : 6) * u)}" stroke-linecap="round" opacity="${i % 3 === 1 ? 0.9 : 0.8}"/>`);
    }
  } else {
    const cx = W * (0.3 + rand() * 0.4), cy = H * (layout === "top" ? 0.68 : layout === "bottom" ? 0.3 : 0.5);
    for (let i = 1; i <= 5; i++) {
      const rx = i * 130 * u, ry = i * 52 * u, a = rand() * Math.PI * 2;
      g.push(`<ellipse cx="${r(cx)}" cy="${r(cy)}" rx="${r(rx)}" ry="${r(ry)}" fill="none" stroke="${muted}" stroke-width="${r(3 * u)}" opacity=".4" transform="rotate(-18 ${r(cx)} ${r(cy)})"/>`);
      const x = cx + rx * Math.cos(a), y = cy + ry * Math.sin(a);
      g.push(`<circle cx="${r(x)}" cy="${r(y)}" r="${r((10 + i * 4) * u)}" fill="${i % 2 ? accent : ink}" transform="rotate(-18 ${r(cx)} ${r(cy)})"/>`);
    }
    g.push(`<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(70 * u)}" fill="${accent}"/>`);
  }
  return g.join("\n");
}

/** Greedy word wrap by an estimated glyph width. @param {string} t @param {number} px @param {number} max */
const wrap = (t, px, max) => t.split(/\s+/).reduce((/** @type {string[]} */ ls, w) => {
  const last = ls[ls.length - 1];
  if (last !== undefined && (last.length + 1 + w.length) * px * 0.56 <= max) ls[ls.length - 1] = `${last} ${w}`; else ls.push(w);
  return ls;
}, []);

/** Kicker, headline (its last word in the accent) and sub, as one block placed by the layout. @returns {string} */
function drawText() {
  const x = 90 * u, max = W - 180 * u;
  let hs = 170 * u, lines = wrap(headline, hs, max);
  while (lines.length > 3 && hs > 70 * u) { hs -= 10 * u; lines = wrap(headline, hs, max); }
  const ss = 46 * u, subLines = sub ? wrap(sub, ss, max).slice(0, 3) : [], ks = 34 * u;
  const blockH = ks + 40 * u + lines.length * hs * 1.02 + (subLines.length ? 40 * u + subLines.length * ss * 1.3 : 0);
  const top = layout === "top" ? H * 0.1 : layout === "bottom" ? H * 0.8 - blockH : (H - blockH) / 2;
  const font = motif === "terminal" ? "Menlo, Monaco, monospace" : "Helvetica Neue, Helvetica, Arial, sans-serif";
  const t = [`<rect x="${r(x - 30 * u)}" y="${r(top - 40 * u)}" width="${r(max + 60 * u)}" height="${r(blockH + 80 * u)}" rx="${r(40 * u)}" fill="${ground}" opacity=".72"/>`,
    `<text x="${r(x)}" y="${r(top + ks)}" font-family="Menlo, Monaco, monospace" font-size="${r(ks)}" letter-spacing="${r(5 * u)}" fill="${accent}" font-weight="700">${escXml(kicker.toUpperCase())}</text>`];
  let y = top + ks + 40 * u;
  lines.forEach((l, i) => {
    y += hs;
    const last = i === lines.length - 1, cut = l.lastIndexOf(" ");
    const body = last && cut > 0 ? `${escXml(l.slice(0, cut + 1))}<tspan fill="${accent}">${escXml(l.slice(cut + 1))}</tspan>` : last ? `<tspan fill="${accent}">${escXml(l)}</tspan>` : escXml(l);
    t.push(`<text x="${r(x)}" y="${r(y - hs * 0.08)}" font-family="${font}" font-weight="800" font-size="${r(hs)}" letter-spacing="${r(-hs * 0.02)}" fill="${ink}" xml:space="preserve">${body}</text>`);
  });
  y += 40 * u;
  subLines.forEach((l) => { y += ss * 1.3; t.push(`<text x="${r(x)}" y="${r(y - ss * 0.3)}" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="${r(ss)}" fill="${muted}">${escXml(l)}</text>`); });
  return t.join("\n");
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="100%" height="100%" fill="${ground}"/>
${drawMotif()}
${art ? "" : drawText()}
</svg>`;

/** @type {typeof import("sharp")} */
const sharp = require(engine("node_modules/sharp"));
await sharp(Buffer.from(svg)).png().toFile(out);
console.log(JSON.stringify({ out, prompt, motif, layout, palette, headline: art ? undefined : headline, kicker: art ? undefined : kicker, sub: art ? undefined : sub || undefined, width: W, height: H, text: !art }));
