// @ts-check
/**
 * Turns a grid, list or steps beat into an html beat whose SVG diagram draws one branch per item, each on that item's
 * own cue word. Free and offline; the beat's vo is never touched.
 *
 *   node diagram.mjs <short.json> <beat> [--layout fanout|flow] [--write]
 *
 * <beat> is 1-based. Prints the scene JSON; --write replaces that beat's scene in short.json instead.
 * fanout (grid, list): one source, one branch per item. flow (steps): the items joined in sequence.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const SUPPORTED = "grid, list, steps";
const die = (/** @type {string} */ msg, code = 1) => { console.error(`diagram: ${msg}`); process.exit(code); };

const args = process.argv.slice(2);
const write = args.includes("--write");
const li = args.indexOf("--layout");
const layoutArg = li >= 0 ? args[li + 1] : undefined;
const pos = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--layout");
const [file, beatArg] = pos;
if (!file || !beatArg) die("usage: node diagram.mjs <short.json> <beat> [--layout fanout|flow] [--write]", 2);
if (args.some((a) => a.startsWith("--layout")) && layoutArg !== "fanout" && layoutArg !== "flow") die("--layout must be fanout or flow", 2);

// The engine is the folder this runs from (the workspace oncue-engine/): an installed plugin's own engine has no node_modules.
const engine = process.cwd();
if (!existsSync(join(engine, "dist", "spec.js")) || !existsSync(join(engine, "node_modules", "sharp"))) die(`run this from the OnCue engine folder (oncue-engine/, with npm install done); ${engine} is not one`, 2);
// loadSpec validates the whole storyboard first, so a bad file fails here with the engine's own message.
const require = createRequire(join(engine, "package.json"));
const spec = require(join(engine, "dist", "spec.js"));
try { spec.loadSpec(file); } catch (e) { die(String(/** @type {Error} */ (e).message ?? e)); }

const raw = JSON.parse(readFileSync(file, "utf8"));
const beat = Number(beatArg);
const line = Number.isInteger(beat) ? raw.lines[beat - 1] : undefined;
if (!line) die(`beat ${beatArg} is not in ${file} (it has ${raw.lines.length})`, 2);
const sc = line.scene;
const source = sc.kind === "grid" ? sc.tiles : sc.kind === "list" ? sc.items : sc.kind === "steps" ? sc.steps : undefined;
if (!source) die(`beat ${beat} is a ${sc.kind} beat; the diagram lane supports ${SUPPORTED} beats`, 2);

/** Drops the {accent} and `mono` marks; the diagram sets its own type. @param {string} s */
const plain = (s) => s.replace(/[{}`]/g, "");
/** @param {string} s */
const escHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** @param {string} s */
const esc = (s) => escHtml(plain(s));
/** Rich text as html: {braces} become the accent span. @param {string} s */
const rich = (s) => escHtml(s.replace(/`/g, "")).replace(/\{([^}]*)\}/g, '<span class="ocx-hi">$1</span>').replace(/[{}]/g, "");

/** @type {{ icon?: string, text: string, desc?: string, cue: object }[]} */
const items = source.map((/** @type {any} */ it, /** @type {number} */ i) => {
  if (!it.cue) die(`beat ${beat} item ${i + 1} has no cue; give it one so its branch draws on a word`);
  return { icon: it.icon, text: it.label ?? it.title, desc: it.desc, cue: it.cue };
});
const n = items.length;
const layout = layoutArg ?? (sc.kind === "steps" ? "flow" : "fanout");

// One set of numbers places every row and every branch end, so they cannot drift apart.
// Percent of the diagram's box. Row i is centred on Y[i]; the rows share these in both frame shapes.
const TOP = 18, SPAN = 82, GAP = 0.78;
const Y = items.map((_, i) => +(TOP + ((i + 0.5) * SPAN) / n).toFixed(2));
const RH = +((SPAN / n) * GAP).toFixed(2);
// Portrait (viewBox 80 wide, ~4:5 box): source at the top, rows below it. Landscape (250 wide, ~5:2 box): source left, rows right.
const FRAMES = {
  p: { w: 80, src: { x: 7, y: 10 }, rowX: 14, stroke: 0.55, vertical: true },
  l: { w: 250, src: { x: 26, y: 50 }, rowX: 40, stroke: 0.86, vertical: false },
};
/** @param {number} v */ const f = (v) => +v.toFixed(2);

/** The branches of one frame shape. @param {"p" | "l"} k */
function svg(k) {
  const F = FRAMES[k];
  const sx = f((F.src.x * F.w) / 100), sy = F.src.y, ex = f((F.rowX * F.w) / 100);
  const d = Y.map((y, i) => {
    if (layout === "flow" && i > 0) { // from the previous row's edge, bowing out to the left so the line reads as a rail
      const py = /** @type {number} */ (Y[i - 1]), bow = f(ex - F.w * 0.04);
      return `M ${ex} ${py} C ${bow} ${py}, ${bow} ${y}, ${ex} ${y}`;
    }
    const mx = f((sx + ex) / 2);
    return F.vertical ? `M ${sx} ${sy} C ${sx} ${y}, ${sx} ${y}, ${ex} ${y}` : `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${y}, ${ex} ${y}`;
  });
  const paths = d.map((p, i) => `<path class="ocx-br${i === n - 1 ? " ocx-hl" : ""}" d="${p}" fill="none" stroke-linecap="round" data-fx="draw" data-cue="i${i}" data-dur="0.3"/>`).join("");
  return `<svg class="ocx-${k}" viewBox="0 0 ${F.w} 100" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>`;
}

/** A steps beat's closing bar; the other kinds have none. @type {{ text: string, cue?: object } | undefined} */
const result = sc.kind === "steps" ? sc.result : undefined;

const rows = items.map((it, i) => {
  const lead = sc.kind === "steps" ? `<span class="ocx-num">${i + 1}</span>` : it.icon ? `<span class="ocx-ic">{{icon:${it.icon}}}</span>` : "";
  const desc = it.desc ? `<small class="ocx-desc">${esc(it.desc)}</small>` : "";
  return `<div class="ocx-row${i === n - 1 ? " ocx-hl" : ""}" data-row="${i}" style="top:${Y[i]}%;height:${RH}%" data-fx="left" data-cue="i${i}" data-delay="0" data-dur="0.3">${lead}<div><b class="ocx-label">${esc(it.text)}</b>${desc}</div></div>`;
}).join("");

const html = `<div class="ocx-root">`
  + `<div class="ocx-head"><p class="ocx-kicker" data-fx="fade" data-cue="start">${esc(sc.kicker)}</p>`
  + `<h2 class="ocx-title" data-fx="up" data-cue="start" data-delay="0.15">${rich(sc.title)}</h2></div>`
  + `<div class="ocx-map"><div class="ocx-src" data-fx="pop" data-cue="start" data-delay="0.3">${esc(raw.brand?.name ?? sc.kicker)}</div>${svg("p")}${svg("l")}${rows}</div>`
  + (result ? `<div class="ocx-result" data-fx="up" data-cue="result">{{icon:FiCheck}}<span>${esc(result.text)}</span></div>` : "")
  + `</div>`;

const css = `
.ocx-root{position:absolute;inset:0;--u:1cqw;display:flex;flex-direction:column;padding:var(--safe-t) var(--safe-x) var(--safe-b);color:var(--ink);font-family:"Sans"}
.ocx-root{.wide &{--u:1cqh}}
.ocx-kicker{margin:0 0 calc(1.2*var(--u));font:600 calc(2.4*var(--u))/1 "Mono";letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.ocx-title{font-size:calc(6.2*var(--u));line-height:1.08}
.ocx-hi{color:var(--accent)}
.ocx-map{position:relative;flex:1;min-height:0;margin-top:calc(2.4*var(--u))}
.ocx-src{position:absolute;left:0;top:0;width:44%;height:10%;display:flex;align-items:center;padding:0 calc(2.2*var(--u));border-radius:calc(1.8*var(--u));background:var(--accent);color:var(--ground);font:600 calc(2.6*var(--u))/1 "Mono";letter-spacing:.06em;text-transform:uppercase}
.ocx-src{.wide &{top:50%;translate:0 -50%;width:26%;height:14%}}
.ocx-p,.ocx-l{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.ocx-l{display:none;.wide &{display:block}}
.ocx-p{.wide &{display:none}}
.ocx-br{stroke:var(--accent)}
.ocx-p .ocx-br{stroke-width:${FRAMES.p.stroke}}
.ocx-l .ocx-br{stroke-width:${FRAMES.l.stroke}}
.ocx-br.ocx-hl{stroke:var(--hl)}
.ocx-row{position:absolute;left:${FRAMES.p.rowX}%;width:${100 - FRAMES.p.rowX}%;translate:0 -50%;display:flex;align-items:center;gap:calc(2*var(--u));padding:0 calc(2.4*var(--u));border-radius:calc(1.8*var(--u));background:var(--card);border:1px solid var(--rule)}
.ocx-row{.wide &{left:${FRAMES.l.rowX}%;width:${100 - FRAMES.l.rowX}%}}
.ocx-row.ocx-hl{border-color:var(--hl);background:var(--chip)}
.ocx-ic,.ocx-num{flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:calc(4.2*var(--u));color:var(--accent)}
.ocx-num{width:1.6em;height:1.6em;border-radius:50%;background:var(--accent);color:var(--ground);font:700 calc(2.6*var(--u))/1 "Mono"}
.ocx-hl .ocx-ic{color:var(--hl)}
.ocx-label{display:block;font-size:calc(3.4*var(--u));line-height:1.15}
.ocx-result{flex:none;display:flex;align-items:center;gap:calc(2*var(--u));margin-top:calc(2.4*var(--u));padding:calc(2*var(--u)) calc(2.6*var(--u));border-radius:calc(1.8*var(--u));background:var(--accent);color:var(--ground);font-size:calc(3.2*var(--u));font-weight:700}
.ocx-desc{display:block;margin-top:.15em;font-size:calc(2.4*var(--u));color:var(--muted)}
`.trim();

const cues = Object.fromEntries([...items.map((it, i) => [`i${i}`, it.cue]), ...(result?.cue ? [["result", result.cue]] : [])]);
/** @type {Record<string, unknown>} */
const scene = { kind: "html", kicker: sc.kicker, title: sc.title, html, css, cues, points: [...items.map((it) => plain(it.text)), ...(result ? [plain(result.text)] : [])] };

if (write) {
  line.scene = scene;
  writeFileSync(file, JSON.stringify(raw, null, 2) + "\n");
  console.error(`diagram: beat ${beat} is now an html beat (${layout}, ${n} branches); run check and stills`);
} else console.log(JSON.stringify(scene));
