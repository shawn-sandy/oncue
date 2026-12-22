"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.codeLayout = codeLayout;
exports.screenPicture = screenPicture;
exports.writeScenes = writeScenes;
/**
 * Writes the animated scenes page for a spec: <out>/scenes.html plus its fonts, logo, pictures and render.js.
 * Layout is designed on a stage whose short side is 1080 px (1080×1920 for 9:16, 1920×1080 for 16:9) and scaled
 * to spec.format. Frames wider than tall get the landscape layout (#stage.wide), arranged per scene kind by WIDE.
 */
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const sharp_1 = __importDefault(require("sharp"));
const cover_1 = require("./cover");
const cues_1 = require("./cues");
const highlight_1 = require("./highlight");
const icons_1 = require("./icons");
const markup_1 = require("./markup");
const screen_1 = require("./screen");
const spec_1 = require("./spec");
const html_fragment_1 = require("./html-fragment");
function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}
/** data-* attributes for an animated element. */
function fx(kind, cue, extra = {}) {
    return [`data-fx="${kind}"`, cue ? `data-cue="${cue}"` : "", extra.delay ? `data-delay="${extra.delay}"` : "",
        extra.dur ? `data-dur="${extra.dur}"` : "", extra.spot ? "data-spot" : ""].filter(Boolean).join(" ");
}
/** A content scene: kicker and title in .head, the rest in .body, so the landscape layout can place them side by side or stacked. */
const content = (kicker, title, inner) => `<div class="content"><div class="head"><div class="kicker" ${fx("up", undefined, { delay: 0.1 })}>${(0, markup_1.esc)(kicker)}</div>\n<h2 ${fx("up", undefined, { delay: 0.2 })}>${(0, markup_1.rich)(title)}</h2></div><div class="body">${inner}</div></div>`;
/** Each cover style's figure, centred on the logo. Every moving part is at rest at t = 0, so the cover frame is finished. */
const FIGURES = {
    poster: `<i></i><i></i><i class="pz-dash" data-spin></i>`,
    blueprint: `<i class="sq"></i><i class="sq tilt"></i><i class="sq pz-dash" data-spin="-0.6"></i>`,
    burst: `<i class="pz-rays" data-spin="0.5"></i><i></i>`,
    split: `<i class="card c3"></i><i class="card c2"></i><i class="card c1"></i>`,
    orbit: `<i class="orb o1" data-spin="2"><b></b></i><i class="orb o2" data-spin="-1.2"><b></b></i><i class="orb o3 pz-dash" data-spin="0.7"><b></b></i>`,
};
/** Where beat i's picture is copied, relative to the scenes page: numbered by beat, so names never collide or need escaping. */
const imageFile = (i, src) => `images/beat-${i + 1}${(0, node_path_1.extname)(src).toLowerCase()}`;
/** Where a story cover's art and subject are copied: by beat, like pictures. */
const coverFile = (i, layer, src) => `images/cover-${layer}-${i + 1}${(0, node_path_1.extname)(src).toLowerCase()}`;
/**
 * A hook that opens on a story cover: the cover's art fills the frame (the camera moving across it as cover.json's
 * motion says), its subject stands over it, a scrim in the ground colour rises under the words, and the brand and the
 * cover's kicker run along the top. The hook's own headline and sub are the words, so they keep their cues.
 */
function storyHook(story, words, sub) {
    const { cover, brand } = story.loaded, i = story.beat;
    const [fx, fy] = cover.art.focus ?? [0.5, 0.5];
    const cam = (0, cover_1.coverCamera)(cover.motion);
    const camAttrs = cam ? ` data-cam="${cam.move}" data-cam-amt="${cam.amount}"` : "";
    // A push in zooms toward the focus. A pan keeps the centred origin: render.ts's camera bounds a pan by the overflow
    // around the centre, and an off-centre origin would let one edge of the art into the frame.
    const origin = `object-position:${fx * 100}% ${fy * 100}%;transform-origin:${cam?.move === "in" ? `${fx * 100}% ${fy * 100}%` : "50% 50%"}`;
    return `<div class="sc-plate"><img src="${coverFile(i, "art", cover.art.src)}" alt="" style="${origin}"${camAttrs}></div>
${cover.subject ? `<div class="sc-subject"><img src="${coverFile(i, "subject", cover.subject.src)}" alt=""></div>` : ""}
<div class="sc-scrim"></div>
<div class="sc-top"><span class="sc-mark"><img src="logo.png" alt="">${(0, markup_1.esc)(brand.name)}</span>${cover.kicker ? `<span class="sc-kicker">${(0, markup_1.esc)(cover.kicker)}</span>` : ""}</div>
<div class="center sc-lock"><h1 class="hookline">${words}</h1>
${sub}</div>`;
}
/** JetBrains Mono and its kin advance 0.6 em a character. */
const ADVANCE = 0.6;
/**
 * A code beat's lines as the editor shows them: tabs as two spaces, the font size that fits the longest line in the
 * body (40 px down to 28 px, never smaller, so it reads on a phone), and any line still too long cut with an
 * ellipsis. Shared with the deck. About 42 characters fit at 28 px in portrait and 48 in landscape.
 */
function codeLayout(scene, wide) {
    const texts = scene.code.map((l) => l.text.replace(/\t/g, "  ").replace(/\s+$/, ""));
    const digits = Math.max(1, ...scene.code.map((l) => String(l.n ?? "").length));
    const gutter = digits + 3; // number, a space, the sign and a space
    // The editor's inner width, less the row's own side padding (1.3 em, .cd in the page's styles).
    const avail = wide ? 940 : 836, pad = 1.3;
    const cols = Math.max(20, ...texts.map((t) => t.length)) + gutter;
    const size = Math.max(28, Math.min(40, Math.floor(avail / (cols * ADVANCE + pad))));
    const fit = Math.floor((avail - pad * size) / (size * ADVANCE)) - gutter;
    return { size, gutter, texts: texts.map((t) => (t.length > fit ? `${t.slice(0, fit - 1)}…` : t)) };
}
/** The editor card: tab, gutter, highlighted lines, diff marks, typing, spotlight and the review's initials badge. */
function codeBody(scene, wide) {
    const { size, texts, gutter } = codeLayout(scene, wide);
    const toks = (0, highlight_1.highlight)(texts, (0, highlight_1.languageOf)(scene.file, scene.lang));
    const hasOps = scene.code.some((l) => l.op);
    const anyDel = scene.code.some((l) => l.op === "del");
    const anyFocus = scene.code.some((l) => l.focus);
    const typed = scene.code.map((l, i) => (hasOps ? l.op === "add" : true) && texts[i].trim() !== "");
    const indent = (t) => t.length - t.trimStart().length;
    const chars = texts.reduce((n, t, i) => n + (typed[i] ? t.length - indent(t) : 0), 0);
    const rate = chars * cues_1.KEY_RATE > cues_1.KEY_MAX ? cues_1.KEY_MAX / chars : cues_1.KEY_RATE;
    let at = hasOps && anyDel ? 0.6 : 0;
    const numbered = scene.code.some((l) => l.n !== undefined);
    const pinAt = scene.review?.line === undefined ? -1 : numbered ? scene.code.findIndex((l) => l.n === scene.review?.line) : scene.review.line - 1;
    const r2 = (v) => Number(v.toFixed(2));
    const rows = scene.code.map((l, i) => {
        const t = texts[i], len = t.length;
        const html = toks[i].map((k) => (k.kind === "plain" ? (0, markup_1.esc)(k.text) : `<span class="k-${k.kind}">${(0, markup_1.esc)(k.text)}</span>`)).join("");
        const sign = l.op === "add" ? "+" : l.op === "del" ? "−" : " ";
        let rowFx = "", tint = "", tx = `<span class="tx">${html}</span>`;
        if (l.op === "del") {
            rowFx = ` ${fx("collapse", "code", { delay: 0.5, dur: 0.45 })}`;
            tint = `<i class="tint" ${fx("fade", "code", { dur: 0.25 })}></i><i class="strike" ${fx("drawX", "code", { delay: 0.05, dur: 0.35 })}></i>`;
        }
        else if (typed[i] || (hasOps && l.op === "add")) {
            const dur = r2(Math.max(0.12, (len - indent(t)) * rate));
            if (hasOps)
                rowFx = ` ${fx("grow", "code", { delay: r2(at), dur: 0.18 })}`;
            if (len)
                tx = `<span class="tx" ${fx("key", "code", { delay: r2(at), dur })} data-len="${len}" data-from="${indent(t)}">${html}<i class="caret"></i></span>`;
            if (l.op === "add")
                tint = `<i class="tint" ${fx("fade", "code", { delay: r2(at + dur), dur: 0.3 })}></i>`;
            at += len ? dur + 0.08 : 0.1;
        }
        const glow = l.focus ? `<i class="glow" ${fx("fade", "focus", { dur: 0.3, spot: true })}></i>` : "";
        const dim = anyFocus && !l.focus && l.op !== "del" ? ` ${fx("dim", "focus", { dur: 0.4 })}` : "";
        const pin = i === pinAt && scene.review ? `<b class="pin" ${fx("pop", "review")}>${(0, markup_1.esc)(scene.review.initials.toUpperCase())}</b>` : "";
        return `<div class="cl${l.op ? ` ${l.op}` : ""}${l.focus ? " focus" : ""}"${rowFx}>${tint}${glow}<div class="cd"${dim}><span class="no">${l.n ?? ""}</span><span class="sg">${sign}</span>${tx}</div>${pin}</div>`;
    }).join("");
    // The body keeps the height of its tallest state, before or after the change, so nothing around it moves.
    const before = scene.code.filter((l) => l.op !== "add").length, after = scene.code.filter((l) => l.op !== "del").length;
    const review = scene.review ? `<div class="rv" ${fx("up", "review", { spot: true })}><b class="badge">${(0, markup_1.esc)(scene.review.initials.toUpperCase())}</b><div class="rv-text">${(0, markup_1.esc)(scene.review.text)}</div>${scene.review.line !== undefined ? `<span class="rv-line">L${scene.review.line}</span>` : ""}</div>` : "";
    return `<div class="editor" ${fx("up", undefined, { delay: 0.3 })}><div class="ed-bar"><i></i><i></i><i></i><span class="ed-tab">${(0, markup_1.esc)(scene.file)}</span></div>
<div class="ed-body" style="font-size:${size}px;height:${(Math.max(before, after) * 1.6 + 0.8).toFixed(2)}em;--gutter:${gutter}ch">${rows}</div></div>
${review}${scene.caption ? `<div class="caption" ${fx("up", "caption")}>${(0, markup_1.rich)(scene.caption)}</div>` : ""}`;
}
/**
 * A screen beat's picture, upright, with every blur box blurred: each box is cut out, blurred by itself and laid
 * back, so pixels outside a box are untouched and nothing under one survives. The video page and the deck both read
 * this, never the source file, so no output can show what a box hides.
 */
async function screenPicture(file, blur = []) {
    const meta = await (0, sharp_1.default)(file).metadata(), size = meta.autoOrient, png = meta.format === "png";
    const upright = await (0, sharp_1.default)(file).autoOrient().toBuffer();
    if (!blur.length)
        return { bytes: upright, size, png };
    // Set on white first: a blurred patch laid over a see-through pixel would let the sharp one show through it.
    const flat = await (0, sharp_1.default)(upright).flatten({ background: "#ffffff" }).toBuffer();
    const patches = await Promise.all(blur.map(async ([x, y, w, h]) => {
        const left = Math.floor(x), top = Math.floor(y);
        const width = Math.min(size.width - left, Math.ceil(x + w) - left), height = Math.min(size.height - top, Math.ceil(y + h) - top);
        // A sigma of a third of the box's short side, 10 px at least: letters smear into their neighbours and the line beside them.
        return { input: await (0, sharp_1.default)(flat).extract({ left, top, width, height }).blur(Math.max(10, Math.min(width, height) / 3)).toBuffer(), left, top };
    }));
    return { bytes: await (0, sharp_1.default)(flat).composite(patches).toBuffer(), size, png };
}
/** A screen beat's stage: the picture and, over it in the picture's own pixels, a ring per marked focus and a ripple per tap. */
function screenBody(scene, i, size) {
    const durs = scene.focus.map((f) => (f.move === "scroll" ? screen_1.SCROLL_SECONDS : screen_1.ZOOM_SECONDS));
    const marks = scene.focus.map((f, j) => {
        const mark = f.mark ?? "ring";
        if (mark === "none")
            return "";
        const [x, y, w, h] = f.box, pad = Math.max(4, 0.12 * Math.min(w, h)), rx = (0.35 * Math.min(w, h) + pad).toFixed(1);
        const rect = `x="${x - pad}" y="${y - pad}" width="${w + 2 * pad}" height="${h + 2 * pad}" rx="${rx}"`;
        // data-mark wraps the ring so render.ts can fade it when the camera leaves for the next focus; the draw effect owns the ring's own opacity.
        return `<g data-mark="${j}"><g ${fx("draw", `focus${j}`, { delay: durs[j] + screen_1.RING_PAUSE, dur: 0.45 })}><rect class="halo" ${rect}/><rect ${rect}/></g>` +
            (mark === "tap" ? `<circle class="tap" data-tap="${j}" cx="${x + w / 2}" cy="${y + h / 2}" r="0"/>` : "") + "</g>";
    }).join("");
    const data = (0, markup_1.esc)(JSON.stringify({ pw: size.width, ph: size.height, durs, pause: screen_1.RING_PAUSE, focus: scene.focus.map(({ box, move, zoom }) => ({ box, move, zoom })) }));
    return `<div class="screen" ${fx("up", scene.screenCue ? "screen" : undefined, { delay: scene.screenCue ? 0 : 0.3 })} data-screen="${data}"><div class="shot"><img src="${imageFile(i, scene.src)}" alt=""><svg viewBox="0 0 ${size.width} ${size.height}" preserveAspectRatio="none">${marks}</svg></div></div>
${scene.caption ? `<div class="caption" ${fx("up", "caption")}>${(0, markup_1.rich)(scene.caption)}</div>` : ""}`;
}
function body(scene, c, i, brand, story, wide = false, size) {
    const ico = (name, color = c.accent) => `<span class="svg">${(0, icons_1.iconSvg)(name, color)}</span>`;
    switch (scene.kind) {
        case "hook": {
            // The headline is the cover: its words enter on the scene's start, so in the first beat they are built at frame 0.
            // Accent words get a highlighter mark that sweeps in, word by word, on the headline cue.
            let i = 0, m = 0;
            const hw = (0, spec_1.runs)(scene.headline).flatMap((r) => r.text.split(/\s+/).filter(Boolean).map((w) => {
                const mark = r.accent ? `<i class="mark" ${fx("drawX", "headline", { delay: Number((0.12 * m++).toFixed(2)), dur: 0.4 })}></i>` : "";
                // .p swells on the headline cue, word after word; the cover at frame 0 has every word at rest.
                const pulse = fx("pulse", "headline", { delay: Number((0.08 * i).toFixed(2)), dur: 0.5 });
                return `<span class="w${r.accent ? " acc" : ""}" ${fx("up", undefined, { delay: Number((0.08 * i++).toFixed(2)) })}><span class="p" ${pulse}>${(0, markup_1.esc)(w)}</span>${mark}</span>`;
            })).join(" ");
            const sub = scene.sub ? `<div class="sub" ${fx("up", "sub")}>${(0, markup_1.rich)(scene.sub)}</div>` : "";
            if (story)
                return storyHook(story, hw, sub);
            // A poster behind the text: the accent (or ink) fills the frame, with a figure around the logo and a texture in tints
            // of the ground. scene.cover picks the composition (style), the fill and the side, so each video gets its own cover.
            // Ground-coloured type on the accent passes contrast wherever brand.colors.accent on ground does (loadSpec checks that pair).
            const cv = scene.cover ?? {}, style = cv.style ?? "poster";
            return `<div class="poster s-${style}${cv.fill === "ink" ? " f-ink" : ""}${cv.flip ? " flip" : ""}"><div class="pz-stripes" data-pan></div><div class="pz-dots"></div><div class="pz-grid"></div>
<div class="pz-rings">${FIGURES[style]}</div>
<div class="pz-tag" ${fx("fade")}>${(0, markup_1.esc)(brand)}</div>
<div class="pz-logo" data-float><i class="pz-ripple" data-ripple="0"></i><i class="pz-ripple" data-ripple="1.2"></i>
<div class="pz-pulse" ${fx("pulse", "headline", { dur: 0.6 })}><div class="pz-badge" ${fx("pop", undefined, { delay: 0.05, dur: 0.7 })}><img class="logo-xl" src="logo.png" alt=""></div></div></div></div>
<div class="center hook"><h1 class="hookline">${hw}</h1>
${sub}</div>`;
        }
        case "list":
            return content(scene.kicker, scene.title, `<div class="stack">${scene.items.map((it, i) => `<div class="card row" ${fx("left", `item${i}`, { spot: true })}><div class="ico">${ico(it.icon)}</div><div><div class="rt">${(0, markup_1.esc)(it.title)}</div>${it.desc ? `<div class="rd">${(0, markup_1.rich)(it.desc)}</div>` : ""}</div></div>`).join("")}</div>`);
        case "card": {
            const k = scene.card;
            return content(scene.kicker, scene.title, `
<div class="panel" ${fx("up", "card", { dur: 0.6 })}><div><div class="pt">${(0, markup_1.esc)(k.title)}</div>${k.meta ? `<div class="pm" ${fx("fade", "meta")}>${(0, markup_1.esc)(k.meta)}</div>` : ""}</div>
<div class="hr" ${fx("drawX", "card", { delay: 0.3, dur: 0.6 })}></div>
${k.rows.map((r, i) => `<div ${fx("left", `row${i}`)}><div class="pk">${(0, markup_1.esc)(r.label)}</div><div class="pv">${(0, markup_1.rich)(r.value)}</div></div>`).join("\n")}
${k.tags?.length ? `<div class="tags">${k.tags.map((t, i) => `<span class="tag" ${fx("pop", "tags", { delay: Number((0.12 * i).toFixed(2)) })}>${(0, markup_1.esc)(t)}</span>`).join("")}</div>` : ""}</div>`);
        }
        case "chat": {
            return content(scene.kicker, scene.title, `<div class="thread">
${scene.turns.map((t, i) => t.from === "you"
                ? `<div class="bubble" ${fx("up", `turn${i}`)}><div class="who">you</div><div class="said" ${fx("type", `turn${i}`, { delay: 0.15 })}>${(0, markup_1.esc)(t.text)}</div></div>`
                : `<div class="bubble reply" ${fx("up", `turn${i}`, { spot: true })}><b>${(0, markup_1.esc)(BRAND_LABEL)}</b> ${(0, markup_1.esc)(t.text)}</div>`).join("\n")}
</div>`);
        }
        case "steps":
            return content(scene.kicker, scene.title, `<div class="steps"><div class="line" ${fx("drawY", "step0", { dur: 5 })}></div>
${scene.steps.map((s, i) => `<div class="step"><div class="num" ${fx("pop", `step${i}`)}>${i + 1}</div><div ${fx("left", `step${i}`, { delay: 0.1 })}><div class="rt">${(0, markup_1.esc)(s.title)}</div>${s.desc ? `<div class="rd">${(0, markup_1.rich)(s.desc)}</div>` : ""}</div></div>`).join("\n")}</div>
${scene.result ? `<div class="result" ${fx("up", "result", { spot: true })}><span class="svg sm">${(0, icons_1.iconSvg)("FiCheck", c.panelInk)}</span>${(0, markup_1.esc)(scene.result.text)}</div>` : ""}`);
        case "grid":
            return content(scene.kicker, scene.title, `<div class="grid">${scene.tiles.map((t, i) => `<div class="tile" ${fx("pop", `tile${i}`, { spot: true })}><span class="svg md">${(0, icons_1.iconSvg)(t.icon, c.accent)}</span><span>${(0, markup_1.esc)(t.label)}</span></div>`).join("")}</div>`);
        case "media":
            return content(scene.kicker, scene.title, `
<div class="player" ${fx("pop", "media", { dur: 0.6 })}><div class="play" ${fx("pop", "media", { delay: 0.25, spot: true })}><span class="svg lg">${(0, icons_1.iconSvg)("FiPlay", c.ground)}</span></div><div class="scrub" ${fx("drawX", "media", { delay: 0.4, dur: 5 })}></div></div>
<div class="moments">${scene.moments.map((m, i) => `<div class="moment" ${fx("left", `moment${i}`, { spot: true })}><span class="ts">${(0, markup_1.esc)(m.time)}</span><span class="ml">${(0, markup_1.esc)(m.label)}</span></div>`).join("")}</div>`);
        case "image":
            return content(scene.kicker, scene.title, `<div class="photo" ${fx("pop", "image", { spot: true })}><img src="${imageFile(i, scene.src)}" alt=""></div>
${scene.caption ? `<div class="caption" ${fx("up", "caption")}>${(0, markup_1.rich)(scene.caption)}</div>` : ""}`);
        case "picture": {
            // Full bleed: the picture covers the frame and the camera moves across it (render.ts, data-cam). The title and
            // caption sit low over a dark scrim, so white type reads on any picture whatever the brand colours.
            const cam = scene.camera ?? {}, move = cam.move ?? "in";
            const camAttrs = move === "still" ? "" : ` data-cam="${move}" data-cam-amt="${spec_1.CAMERA_AMOUNTS[cam.amount ?? "medium"]}"${cam.cue ? ' data-cam-cue="camera"' : ""}`;
            const words = scene.title || scene.caption;
            return `<div class="pic"><img src="${imageFile(i, scene.src)}" alt=""${camAttrs}></div>
${words ? `<div class="pic-scrim"></div><div class="pic-text">${scene.kicker && scene.title ? `<div class="kicker" ${fx("up", scene.titleCue ? "title" : undefined, { delay: scene.titleCue ? 0 : 0.2 })}>${(0, markup_1.esc)(scene.kicker)}</div>` : ""}
${scene.title ? `<h2 ${fx("up", scene.titleCue ? "title" : undefined, { delay: scene.titleCue ? 0.1 : 0.3 })}>${(0, markup_1.rich)(scene.title)}</h2>` : ""}
${scene.caption ? `<div class="caption" ${fx("up", "caption")}>${(0, markup_1.rich)(scene.caption)}</div>` : ""}</div>` : ""}`;
        }
        case "screen":
            return content(scene.kicker, scene.title, screenBody(scene, i, size));
        case "code":
            return content(scene.kicker, scene.title, codeBody(scene, wide));
        case "clip": {
            // The frames are swapped in by render.ts; the words, cards and html sit on top, in that order from the back.
            const words = !!(scene.title || scene.caption || scene.cards?.length);
            const shade = scene.shade !== false && (words || scene.html !== undefined);
            const cards = (scene.cards ?? []).map((k, j) => `<div class="clip-card" ${fx("up", `card${j}`)}>${k.icon ? `<span class="svg md">${(0, icons_1.iconSvg)(k.icon, c.accent)}</span>` : ""}<div><div class="clip-title">${(0, markup_1.esc)(k.title)}</div>${k.desc ? `<div class="clip-desc">${(0, markup_1.rich)(k.desc)}</div>` : ""}</div></div>`).join("");
            return `<div class="pic"><img data-clip="${i + 1}" alt=""></div>
${shade ? `<div class="clip-shade"></div>` : ""}${scene.html !== undefined ? `<div class="free clip-free free-${i + 1}">${markup(scene.html, i)}</div>` : ""}
${words ? `<div class="pic-text clip-text">${scene.kicker && scene.title ? `<div class="kicker" ${fx("up", "title")}>${(0, markup_1.esc)(scene.kicker)}</div>` : ""}
${scene.title ? `<h2 ${fx("up", "title", { delay: 0.1 })}>${(0, markup_1.rich)(scene.title)}</h2>` : ""}${cards}
${scene.caption ? `<div class="caption" ${fx("up", "caption")}>${(0, markup_1.rich)(scene.caption)}</div>` : ""}</div>` : ""}`;
        }
        case "html":
            // The model's own markup, full-bleed. {{icon:FiName}} becomes an inline icon in the current text colour.
            // Written from the checked tokens, not the raw string, so the page holds exactly what check allowed.
            return `<div class="free free-${i + 1}">${markup(scene.html, i)}</div>`;
        case "cta":
            return `<div class="center"><div data-float><img class="logo-lg" src="logo.png" alt="" ${fx("pop", undefined, { delay: 0.05, dur: 0.7 })}></div>
<h1 class="cta" ${fx("up", undefined, { delay: 0.25 })}>${(0, markup_1.rich)(scene.headline)}</h1>
${scene.sub ? `<div class="sub" ${fx("up", "sub")}>${(0, markup_1.rich)(scene.sub)}</div>` : ""}
${scene.pill ? `<div class="pill" ${fx("pop", "pill", { spot: true })}><span class="svg md">${(0, icons_1.iconSvg)(scene.pill.icon, c.ground)}</span><span>${(0, markup_1.esc)(scene.pill.text)}</span></div>` : ""}
${scene.follow ? `<div class="follow" ${fx("up", "follow")}>${(0, markup_1.rich)(scene.follow)}</div>` : ""}</div>`;
    }
}
/** A beat's own html, written from the checked tokens, with {{icon:FiName}} as an inline icon. */
const markup = (html, i) => (0, html_fragment_1.serializeFragment)((0, spec_1.htmlBeatTokens)(html, `lines[${i}].scene`), (t) => t.replace(/\{\{icon:(\w+)\}\}/g, (_, n) => `<span class="oc-icon">${(0, icons_1.iconSvg)(n, "currentColor")}</span>`));
let BRAND_LABEL = "";
async function writeScenes(loaded, outDir, engineRoot) {
    const { spec, logoPath } = loaded;
    const c = spec.brand.colors;
    BRAND_LABEL = spec.brand.name.toLowerCase();
    (0, node_fs_1.mkdirSync)((0, node_path_1.join)(outDir, "fonts"), { recursive: true });
    const faces = [];
    for (const w of [400, 600, 700, 800]) {
        (0, node_fs_1.copyFileSync)((0, markup_1.fontFile)(spec.brand.fonts.sans, w, engineRoot), (0, node_path_1.join)(outDir, "fonts", `sans-${w}.woff2`));
        faces.push(`@font-face{font-family:"Sans";src:url(fonts/sans-${w}.woff2) format("woff2");font-weight:${w}}`);
    }
    for (const w of [400, 600]) {
        (0, node_fs_1.copyFileSync)((0, markup_1.fontFile)(spec.brand.fonts.mono, w, engineRoot), (0, node_path_1.join)(outDir, "fonts", `mono-${w}.woff2`));
        faces.push(`@font-face{font-family:"Mono";src:url(fonts/mono-${w}.woff2) format("woff2");font-weight:${w}}`);
    }
    // The handwriting face for annotations ships only with pages that have an html beat, the one kind that can use it.
    const hasHtml = spec.lines.some((l) => (0, spec_1.hasMarkup)(l.scene));
    (0, node_fs_1.rmSync)((0, node_path_1.join)(outDir, "fonts", "hand-400.woff2"), { force: true });
    if (hasHtml) {
        (0, node_fs_1.copyFileSync)((0, markup_1.fontFile)("caveat", 400, engineRoot), (0, node_path_1.join)(outDir, "fonts", "hand-400.woff2"));
        faces.push(`@font-face{font-family:"Hand";src:url(fonts/hand-400.woff2) format("woff2");font-weight:400}`);
    }
    (0, node_fs_1.copyFileSync)(logoPath, (0, node_path_1.join)(outDir, "logo.png"));
    (0, node_fs_1.copyFileSync)((0, node_path_1.resolve)(engineRoot, "dist", "render.js"), (0, node_path_1.join)(outDir, "render.js"));
    // The Three.js backdrop and three itself ship only with pages that use it. A build folder reused after switching
    // back to none drops them, so nothing stale is served or decides the browser's launch flags.
    const backdrop = (0, spec_1.look)(spec).backdrop !== "none";
    if (!backdrop)
        for (const f of ["beat.mjs", "backdrop.mjs", "three.module.js", "three.core.js"])
            (0, node_fs_1.rmSync)((0, node_path_1.join)(outDir, f), { force: true });
    else {
        for (const f of ["beat.mjs", "backdrop.mjs"])
            (0, node_fs_1.copyFileSync)((0, node_path_1.join)(engineRoot, "browser", f), (0, node_path_1.join)(outDir, f));
        for (const f of ["three.module.js", "three.core.js"]) {
            const src = (0, node_path_1.join)(engineRoot, "node_modules", "three", "build", f);
            if (!(0, node_fs_1.existsSync)(src))
                throw new Error(`${src} is missing. Run npm install in the engine folder (every theme.backdrop but "none" needs three).`);
            (0, node_fs_1.copyFileSync)(src, (0, node_path_1.join)(outDir, f));
        }
    }
    // Pictures are copied upright and at most 2160 px on the long side, never enlarged, so a large phone photo
    // doesn't slow every captured frame. The deck writes its own full-size copy.
    (0, node_fs_1.mkdirSync)((0, node_path_1.join)(outDir, "images"), { recursive: true });
    // A picture beat fills the frame and the camera zooms up to 1.2×, so it keeps up to 2880 px.
    await Promise.all(spec.lines.map((l, i) => l.scene.kind === "image" || l.scene.kind === "picture"
        ? (0, sharp_1.default)((0, node_path_1.resolve)(loaded.dir, l.scene.src)).autoOrient().resize(l.scene.kind === "picture" ? 2880 : 2160, l.scene.kind === "picture" ? 2880 : 2160, { fit: "inside", withoutEnlargement: true }).toFile((0, node_path_1.join)(outDir, imageFile(i, l.scene.src)))
        : undefined));
    // A screen beat's picture is blurred before anything else sees it. It is resized to 2880 px wide (screenScale), enlarged
    // if smaller: the camera shows a small control many times its size, and sharp's resampling keeps its edges crisper
    // than the browser stretching the original that far. A tall full page is never shrunk to fit its height.
    const sizes = await Promise.all(spec.lines.map(async (l, i) => {
        if (l.scene.kind !== "screen")
            return undefined;
        const { bytes, size } = await screenPicture((0, node_path_1.resolve)(loaded.dir, l.scene.src), l.scene.blur);
        await (0, sharp_1.default)(bytes).resize(Math.round(size.width * (0, screen_1.screenScale)(size.width, size.height))).toFile((0, node_path_1.join)(outDir, imageFile(i, l.scene.src)));
        return size;
    }));
    // A hook that opens on a story cover copies its art (up to 2880 px, as picture beats, for the camera) and subject.
    const stories = (0, cover_1.storyCovers)(loaded);
    await Promise.all(stories.flatMap(({ beat, loaded: lc }) => [["art", lc.cover.art], ["subject", lc.cover.subject]].map(([layer, a]) => a
        ? (0, sharp_1.default)((0, node_path_1.resolve)(lc.dir, a.src)).autoOrient().resize(2880, 2880, { fit: "inside", withoutEnlargement: true }).toFile((0, node_path_1.join)(outDir, coverFile(beat, layer, a.src)))
        : undefined)));
    const stage = (0, spec_1.stageFor)(spec.format);
    // Near-square frames (under 3:2 either way) get a compact hook poster: the tall layout needs about 1920 px of height,
    // the wide one about 1920 px of width. In landscape its rules carry .wide so they outrank the wide ones.
    const squat = stage.height < 1.5 * stage.width && stage.width < 1.5 * stage.height;
    const sq = stage.wide ? ".wide & " : "";
    // Theme scales on the design px; look() fills unset keys from DEFAULTS.
    const L = (0, spec_1.look)(spec);
    const px = (v) => `${Math.round(v * 100) / 100}px`;
    const r = (v) => px(v * L.radius), t = (v) => px(v * L.type), d = (v) => px(v * L.density);
    const o = (v) => String(Math.round(v * L.background * 1000) / 1000);
    const brandRow = L.header === "none" ? "" : `<div class="brand"><img src="logo.png" alt="">${L.header === "brand" ? (0, markup_1.esc)(spec.brand.name) : ""}</div>`;
    // theme.wash: the story cover's art in the ground, under the glows and the backdrop; cards and opaque beats stand over it.
    const washFile = (0, node_path_1.join)(outDir, "images", "wash.png");
    const wash = await (0, cover_1.washPng)(stories, c.ground, L.wash, stage);
    if (wash)
        (0, node_fs_1.writeFileSync)(washFile, wash);
    else
        (0, node_fs_1.rmSync)(washFile, { force: true });
    const washDiv = wash ? `<div class="oc-wash"></div>` : "";
    const blobs = L.background ? `<div class="oc-blob oc-blob-1"></div><div class="oc-blob oc-blob-2"></div><div class="oc-blob oc-blob-3"></div>` : "";
    const sceneHtml = spec.lines.map((l, i) => `<!-- ${i + 1} · ${l.scene.kind} -->\n<section class="scene${l.scene.kind === "html" ? " is-html" : l.scene.kind === "picture" || l.scene.kind === "clip" ? " is-picture" : ""}${stage.wide ? ` is-${spec_1.WIDE[l.scene.kind]}` : ""}">${l.scene.kind === "hook" || l.scene.kind === "cta" || l.scene.kind === "html" || l.scene.kind === "picture" || l.scene.kind === "clip" ? "" : brandRow}\n${body(l.scene, c, i, spec.brand.name, stories.find((x) => x.beat === i), stage.wide, sizes[i])}\n</section>`).join("\n\n");
    // Each html beat's css is nested under its own wrapper, so one beat's rules never reach another.
    // The style kit (theme.htmlStyle) is nested under every html beat and comes first. A beat's own css is nested under
    // .free-N.free-N: one class more than the kit's .free, so it ties with the kit's .wide & rules and, written later,
    // wins over the kit in both frames.
    // .st-note is the handwritten annotation label; it comes before the kit so a kit or a beat can restyle it.
    const note = hasHtml ? `.free .st-note{display:inline-block;font-family:"Hand",cursive;font-weight:400;font-size:1.15em;line-height:1.1;color:var(--muted)}\n` : "";
    const kit = note + (loaded.htmlCss !== undefined && hasHtml ? `.free{${loaded.htmlCss}}\n` : "");
    const freeCss = kit + spec.lines.map((l, i) => (l.scene.kind === "html" || l.scene.kind === "clip") && l.scene.css ? `.free-${i + 1}.free-${i + 1}{${l.scene.css}}` : "").filter(Boolean).join("\n");
    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${(0, markup_1.esc)(spec.title)}</title>
<style>
${faces.join("\n")}
:root{--ground:${c.ground};--ground-rgb:${rgb(c.ground)};--card:${c.card};--chip:${c.chip};--rule:${c.rule};--ink:${c.ink};--muted:${c.muted};--accent:${c.accent};--hl:${c.highlight};--hl-rgb:${rgb(c.highlight)};--you:${c.you};--panel:${c.panel};--panel-ink:${c.panelInk};--panel-muted:${c.panelMuted};--panel-rule:${c.panelRule}}
*{box-sizing:border-box}html,body{margin:0;background:var(--ground);overflow:hidden}
#stage{position:relative;width:${stage.width}px;height:${stage.height}px;overflow:hidden;background:var(--ground);font-family:"Sans",sans-serif;color:var(--ink);transform:scale(${stage.scale});transform-origin:0 0}
.oc-wash{position:absolute;inset:0;background:url(images/wash.png) 0 0/100% 100% no-repeat}
.oc-blob{position:absolute;border-radius:50%;filter:blur(90px);opacity:${o(0.55)}}
.oc-blob-1{width:900px;height:900px;left:-300px;top:-200px;background:var(--panel)}
.oc-blob-2{width:760px;height:760px;right:-320px;top:700px;background:var(--chip)}
.oc-blob-3{width:620px;height:620px;left:120px;bottom:-260px;background:var(--hl);opacity:${o(0.12)}}
#progress{position:absolute;left:0;top:0;width:100%;height:10px;background:var(--hl);transform-origin:left;transform:scaleX(0);z-index:5}
.scene{position:absolute;inset:0;visibility:hidden;transform-origin:50% 40%}
/* html beats: the whole stage, a size container (cqw/cqh), and safe-area variables for the Shorts inset. */
.free{position:absolute;inset:0;container-type:size;--safe-x:90px;--safe-t:96px;--safe-b:360px;font-size:${t(40)}}
.free h1,.free h2{margin:0;font-weight:${L.weight}}
.wide .free{--safe-t:64px;--safe-b:90px}
${freeCss}
.oc-icon{display:inline-flex;width:1em;height:1em;vertical-align:-.125em}.oc-icon svg{width:100%;height:100%}
.wide .oc-blob-2{top:240px}
/* The fixed kinds' rules are nested under their own sections, so an html beat starts from a clean slate. */
section.scene:not(.is-html){
.brand{position:absolute;left:90px;top:96px;display:flex;align-items:center;gap:20px;font-weight:700;font-size:${t(44)}}
.brand img{width:76px;height:76px;object-fit:contain}
.content{position:absolute;left:90px;right:90px;top:230px;bottom:360px;display:flex;flex-direction:column;justify-content:center;gap:${d(34)}}
.head,.body{display:flex;flex-direction:column;gap:${d(34)}}
.center{position:absolute;left:90px;right:90px;top:260px;bottom:340px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${d(44)};text-align:center}
.kicker{font-family:"Mono",monospace;font-size:${t(32)};letter-spacing:.14em;text-transform:uppercase;color:var(--accent)}
h1,h2{margin:0;font-weight:${L.weight};letter-spacing:-.02em;line-height:1.08}
h2{font-size:${t(80)}}.hookline{font-size:${t(128)}}.cta{font-size:${t(120)}}
.w{display:inline-block}
/* The hook is the cover, laid out as a poster: the accent fills the frame and every graphic is a tint of the ground. */
.poster{position:absolute;inset:0;overflow:hidden;background:var(--accent);color:var(--ground);--fig:var(--ground)}
/* fill: ink puts the poster on the ink colour; the figure and textures take a light tint of the accent. */
.poster.f-ink{background:var(--ink);--fig:color-mix(in srgb,var(--accent) 55%,var(--ground))}
.pz-stripes{position:absolute;left:0;right:0;bottom:0;height:300px;opacity:.1;background:repeating-linear-gradient(-45deg,var(--fig) 0 18px,transparent 18px 45.255px) 0 0/64px 64px}
.pz-dots{position:absolute;left:60px;top:230px;width:352px;height:352px;opacity:.28;background:radial-gradient(circle,var(--fig) 5px,transparent 6px) 0 0/44px 44px}
.pz-rings{position:absolute;left:720px;top:620px}
.pz-rings>i{position:absolute;border-radius:50%;border:3px solid var(--fig);opacity:.2;translate:-50% -50%}
.pz-rings>i:nth-child(1){width:520px;height:520px}.pz-rings>i:nth-child(2){width:780px;height:780px;opacity:.12}
.pz-rings>i.pz-dash{width:640px;height:640px;border:6px dashed var(--fig);opacity:.35}
.pz-tag{position:absolute;left:90px;top:96px;padding:${d(12)} ${d(30)};border:3px solid var(--ground);border-radius:999px;font-family:"Mono",monospace;font-size:${t(32)};letter-spacing:.16em;text-transform:uppercase}
.pz-logo{position:absolute;left:720px;top:620px;width:0;height:0;--disc:380px}
.pz-badge{position:absolute;width:var(--disc);height:var(--disc);left:calc(var(--disc)/-2);top:calc(var(--disc)/-2);border-radius:50%;background:var(--ground);display:flex;align-items:center;justify-content:center;box-shadow:0 30px 80px rgba(0,0,0,.25)}
.pz-badge .logo-xl{width:calc(var(--disc)*.605);height:calc(var(--disc)*.605)}
.pz-pulse{position:absolute;left:0;top:0;width:0;height:0}
.pz-ripple{position:absolute;width:var(--disc);height:var(--disc);left:calc(var(--disc)/-2);top:calc(var(--disc)/-2);border-radius:50%;border:4px solid var(--fig);opacity:0}
/* Cover styles (scene.cover): each has its own composition and figure in one vocabulary: hairline and dashed strokes, dot and line
   textures, all in tints of --fig (the ground, or a light accent on ink) on one flat fill. */
.pz-grid{display:none;position:absolute;inset:0;opacity:.09;background:linear-gradient(var(--fig) 2px,transparent 2px) 0 0/90px 90px,linear-gradient(90deg,var(--fig) 2px,transparent 2px) 0 0/90px 90px}
.s-blueprint .pz-grid{display:block}.s-blueprint .pz-stripes,.s-blueprint .pz-dots,.s-burst .pz-dots,.s-burst .pz-stripes,.s-split .pz-stripes,.s-orbit .pz-stripes{display:none}
.s-blueprint .pz-badge,.s-blueprint .pz-ripple,.s-split .pz-badge,.s-split .pz-ripple{border-radius:22%}
.pz-rings>i.sq{width:560px;height:560px;border-radius:12%}.pz-rings>i.sq.tilt{width:700px;height:700px;transform:rotate(45deg);opacity:.12}
.pz-rings>i.sq.pz-dash{width:820px;height:820px;border-radius:16%}
.pz-rings>i.pz-rays{width:1100px;height:1100px;border:0;opacity:.2;background:repeating-conic-gradient(var(--fig) 0 1.2deg,transparent 1.2deg 10deg);-webkit-mask:radial-gradient(circle,transparent 0 250px,#000 252px 420px,transparent 550px);mask:radial-gradient(circle,transparent 0 250px,#000 252px 420px,transparent 550px)}
.s-burst .pz-rings>i:not(.pz-rays){width:560px;height:560px;opacity:.3}
.pz-rings>i.card{width:440px;height:440px;border-radius:22%;opacity:.2}
.pz-rings>i.card.c2{margin:-70px 0 0 70px;opacity:.32}.pz-rings>i.card.c3{margin:-140px 0 0 140px;background:var(--fig);opacity:.1;border-style:dashed}
.pz-rings>i.card.c1{margin:70px 0 0 -70px;opacity:.14}
.pz-rings>i.orb{opacity:.28}.pz-rings>i.o1{width:540px;height:540px}.pz-rings>i.o2{width:740px;height:740px;opacity:.18}.pz-rings>i.o3{width:940px;height:940px;border-width:4px;opacity:.22}
.pz-rings>i.orb>b{position:absolute;left:50%;top:0;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:var(--fig)}
.pz-rings>i.o2>b{top:auto;bottom:0;margin:0 0 -11px -11px;width:22px;height:22px}.pz-rings>i.o3>b{left:0;top:50%;margin:-18px 0 0 -18px;width:36px;height:36px}
&:has(.f-ink) .mark{background:var(--accent);opacity:.75}
&:has(.f-ink) .hook .code{color:inherit}
.hookline .p{display:inline-block}
.center.hook{top:900px;bottom:340px;align-items:flex-start;justify-content:flex-start;text-align:left;gap:${d(36)};color:var(--ground)}
.hook .hookline{font-size:${t(128)};line-height:1;letter-spacing:-.04em}
.hook .acc{color:var(--ground);position:relative;z-index:0}
.mark{position:absolute;left:0;right:0;bottom:.02em;height:.42em;border-radius:.08em;background:var(--ground);opacity:.24;z-index:-1;transform-origin:left}
.hook .sub{color:var(--ground);opacity:.9;padding-left:${d(30)};border-left:8px solid var(--ground)}.hook .sub .acc{color:var(--ground)}
.acc{color:var(--accent)}.code{font-family:"Mono",monospace;color:var(--ink)}
.logo-xl{width:360px;height:360px;display:block;object-fit:contain}.logo-lg{width:260px;height:260px;display:block;object-fit:contain}
.sub{font-size:${t(46)};color:var(--muted)}.sub .acc{color:var(--hl);font-weight:700}
.follow{font-size:${t(44)};color:var(--accent)}
.svg{display:inline-flex;width:54px;height:54px}.svg svg{width:100%;height:100%}
.svg.sm{width:56px;height:56px}.svg.md{width:64px;height:64px}.svg.lg{width:84px;height:84px}
.stack{display:flex;flex-direction:column;gap:${d(30)};margin-top:${d(10)}}
.card{background:var(--card);border:${L.stroke.border}px solid var(--rule);border-radius:${r(36)}}
.row{display:flex;gap:${d(34)};align-items:center;padding:${d(34)} ${d(38)}}
.ico{width:110px;height:110px;flex:none;border-radius:50%;background:var(--chip);display:flex;align-items:center;justify-content:center}
.rt{font-size:${t(46)};font-weight:700;line-height:1.15}.rd{font-size:${t(34)};color:var(--muted);line-height:1.3;margin-top:6px}
.panel{background:var(--panel);border-radius:${r(44)};padding:${d(48)} ${d(50)};display:flex;flex-direction:column;gap:${d(26)};color:var(--panel-ink)}
.pt{font-size:${t(52)};font-weight:${L.weight}}.pm{font-family:"Mono",monospace;font-size:${t(28)};color:var(--panel-muted)}
.hr{height:${L.stroke.rule}px;background:var(--panel-rule);transform-origin:left}
.pk{font-size:${t(38)};font-weight:700}.pv{font-size:${t(34)};color:var(--panel-muted);margin-top:2px}
.tags{display:flex;gap:${d(16)};flex-wrap:wrap}.tag{font-family:"Mono",monospace;font-size:${t(32)};padding:${d(10)} ${d(28)};border-radius:999px;background:var(--panel-rule);color:var(--panel-ink)}
.thread{position:relative;display:flex;flex-direction:column;gap:${d(30)};margin-top:${d(10)}}
.bubble{position:relative;background:var(--card);border:${L.stroke.border}px solid var(--rule);border-radius:${r(30)};padding:${d(28)} ${d(36)}}
.who{font-family:"Mono",monospace;font-size:${t(26)};letter-spacing:.14em;text-transform:uppercase;color:var(--you)}
.said{font-family:"Mono",monospace;font-size:${t(42)};margin-top:8px;min-height:${t(52)}}
.reply{font-size:${t(38)};line-height:1.3}.reply b{color:var(--accent)}
.steps{position:relative;display:flex;flex-direction:column;gap:${d(64)};margin-top:${d(20)}}
.steps .line{position:absolute;left:61px;top:70px;bottom:70px;width:8px;border-radius:4px;background:var(--hl);transform-origin:top}
.step{position:relative;display:flex;gap:${d(40)};align-items:flex-start}
.num{width:130px;height:130px;flex:none;border-radius:50%;background:var(--hl);color:var(--ground);font-size:${t(58)};font-weight:${L.weight};display:flex;align-items:center;justify-content:center}
.result{display:flex;align-items:center;gap:${d(24)};padding:${d(28)} ${d(36)};border-radius:${r(30)};background:var(--panel);color:var(--panel-ink);font-size:${t(38)};font-weight:700;margin-top:${d(10)}}
.player{position:relative;height:500px;border-radius:${r(44)};background:var(--card);border:${L.stroke.border}px solid var(--rule);display:flex;align-items:center;justify-content:center;overflow:hidden}
.play{width:190px;height:190px;border-radius:50%;background:var(--accent);display:flex;align-items:center;justify-content:center}
.scrub{position:absolute;left:0;bottom:0;height:12px;width:100%;background:var(--hl);transform-origin:left}
.moments{display:flex;flex-direction:column;gap:${d(14)}}.moment{display:flex;align-items:center;gap:${d(32)};padding:${d(20)} ${d(26)};border-radius:999px}
.ts{font-family:"Mono",monospace;font-size:${t(36)};font-weight:600;padding:${d(12)} ${d(32)};border-radius:999px;background:var(--chip);color:var(--accent)}.ml{font-size:${t(40)}}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:${d(30)};margin-top:${d(10)}}
.tile{display:flex;flex-direction:column;gap:${d(30)};padding:${d(40)} ${d(36)};border-radius:${r(36)};background:var(--card);border:${L.stroke.border}px solid var(--rule)}.tile>span:last-child{font-size:${t(40)};font-weight:700;line-height:1.15}
.body:has(>.photo){flex:1;min-height:0}
/* The picture takes the height the title leaves, but never under a third of the short side: in a frame too
   short for that (a square one), the scene overflows and the fit guard shrinks it and warns. */
.photo{position:relative;flex:1;min-height:360px;background:var(--card);border:${L.stroke.border}px solid var(--rule);border-radius:${r(36)};overflow:hidden}
.photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.caption{font-size:${t(36)};color:var(--muted);line-height:1.3}
/* screen: a real screenshot under the camera (render.ts sizes and places .shot each frame). The area paints nothing,
   so theme.wash shows wherever the picture does not reach. Marks are drawn in the picture's own pixels and move
   with it; --sw is their stroke in those pixels, set each frame so a ring keeps one weight on screen at any zoom. */
.body:has(>.screen){flex:1;min-height:0}
.screen{position:relative;flex:1;min-height:360px;overflow:hidden;border-radius:${r(36)}}
/* Before the first frame .shot is the area itself, so the fit guard measures the area and not a tall picture's overflow. */
.shot{position:absolute;inset:0}
.shot img{display:block;width:100%;height:100%;border-radius:${r(20)};outline:${L.stroke.border}px solid var(--rule);outline-offset:-${L.stroke.border}px}
.shot svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;fill:none;stroke:var(--accent);stroke-width:calc(var(--sw,4)*1px);stroke-linecap:round;--sw:4}
.shot .halo{stroke:#fff;stroke-width:calc(var(--sw,4)*2.1px)}.shot .tap{opacity:0}
/* code: an editor card whose lines type themselves out (render.ts key, grow, collapse, dim). Rows are 1.6em of the
   body's font size, which scenes.ts picks to fit the longest line. Diff tints are fixed hues so add and remove read
   the same in every brand. */
.editor{background:var(--card);border:${L.stroke.border}px solid var(--rule);border-radius:${r(30)};overflow:hidden}
.ed-bar{display:flex;align-items:center;gap:12px;padding:${d(18)} ${d(26)};background:var(--chip)}
.ed-bar>i{width:18px;height:18px;border-radius:50%;background:var(--muted);opacity:.45}
.ed-tab{margin-left:${d(14)};font-family:"Mono",monospace;font-size:${t(28)};color:var(--ink)}
.ed-body{position:relative;padding:.4em 0;font-family:"Mono",monospace;font-variant-ligatures:none;color:var(--ink)}
.cl{position:relative;height:1.6em;line-height:1.6em;overflow:hidden;white-space:pre}
.cd{position:relative;display:flex;padding:0 .8em 0 .5em;z-index:1}
.no{flex:none;width:calc(var(--gutter) - 2ch);text-align:right;color:var(--muted);opacity:.7}
.sg{flex:none;width:2ch;text-align:center;color:var(--muted)}
.add .sg{color:#2ea043;font-weight:600}.del .sg{color:#e5534b;font-weight:600}
.tx{position:relative;display:inline-block;--n:0;--caret:0}
.caret{position:absolute;top:.2em;bottom:.2em;left:calc(var(--n) * 1ch);width:1ch;background:var(--hl);opacity:var(--caret)}
.tint{position:absolute;inset:0}.add .tint{background:rgba(46,160,67,.18)}.del .tint{background:rgba(229,83,75,.18)}
.strike{position:absolute;left:calc(var(--gutter) + .5em);right:.8em;top:50%;height:3px;background:#e5534b;transform-origin:left;z-index:2}
.glow{position:absolute;inset:0;background:rgba(var(--hl-rgb),.16);border-left:6px solid var(--hl)}
.pin{position:absolute;right:.5em;top:.2em;height:1.2em;min-width:1.2em;padding:0 .3em;border-radius:999px;background:var(--accent);color:var(--ground);font-family:"Sans",sans-serif;font-size:.8em;line-height:1.2em;text-align:center;z-index:3}
.k-kw{color:var(--accent)}.k-str,.k-num{color:var(--hl)}.k-com{color:var(--muted);font-style:italic}.k-fn{font-weight:600}.k-type{color:color-mix(in srgb,var(--accent) 55%,var(--ink))}
.rv{display:flex;align-items:center;gap:${d(24)};padding:${d(24)} ${d(30)};background:var(--card);border:${L.stroke.border}px solid var(--rule);border-radius:${r(30)}}
.badge{flex:none;width:84px;height:84px;border-radius:50%;background:var(--accent);color:var(--ground);display:flex;align-items:center;justify-content:center;font-size:${t(32)};font-weight:700}
.rv-text{flex:1;font-size:${t(34)};line-height:1.3}
.rv-line{flex:none;font-family:"Mono",monospace;font-size:${t(26)};padding:${d(8)} ${d(18)};border-radius:999px;background:var(--chip);color:var(--accent)}
/* picture: the picture covers the frame; the camera moves the img (render.ts). The words sit at the foot of the
   frame, above the Shorts captions and buttons in portrait. They are not a .content box: the fit guard would
   centre them, and a picture beat's words are a short title and caption. */
.pic{position:absolute;inset:0;overflow:hidden;background:#000}
.pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:50% 50%}
.pic-scrim{position:absolute;left:0;right:0;bottom:0;height:62%;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.55) 45%,rgba(0,0,0,.78))}
.pic-text{position:absolute;left:90px;right:90px;bottom:380px;display:flex;flex-direction:column;gap:${d(22)};color:#fff;text-shadow:0 2px 18px rgba(0,0,0,.45)}
.wide & .pic-text{left:110px;right:110px;bottom:90px;max-width:1300px}
.wide & .pic-scrim{height:50%}
/* Brand colours are picked for the ground, not for a dark scrim: accents here are lifted toward white so they read. */
.pic-text .kicker,.pic-text .acc{color:color-mix(in srgb,var(--hl) 35%,#fff)}.pic-text .caption{color:rgba(255,255,255,.9);font-size:${t(40)}}.pic-text .code{color:#fff}
/* clip: the frames fill the screen; the shade and cards keep what sits on top readable over moving footage. */
.clip-shade{position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.2),rgba(0,0,0,.4) 40%,rgba(0,0,0,.75))}
.free.clip-free{box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;padding:var(--safe-t) var(--safe-x) var(--safe-b);background:transparent}
.clip-card{display:flex;align-items:center;gap:${d(24)};padding:${d(24)} ${d(30)};background:var(--card);color:var(--ink);border-radius:${r(28)};text-shadow:none}
@media (orientation:landscape){.clip-card{width:44%}}
.clip-card .svg{flex:none}.clip-title{font-size:${t(40)};font-weight:700;line-height:1.2}.clip-desc{font-size:${t(30)};line-height:1.3;color:var(--muted)}
.pic-text .clip-card .acc{color:var(--accent)}
/* A story cover as the hook (cover.json): the art full-bleed under the camera, the subject over it, a scrim in the
   ground colour under the words. Portrait keeps the words above the Shorts captions and buttons; landscape puts them
   on the left. The lockup is a .center so the fit guard shrinks a long headline. */
.sc-plate{position:absolute;inset:0;overflow:hidden;background:var(--ground)}
.sc-plate img,.sc-subject img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.sc-subject{position:absolute;left:0;right:0;bottom:520px;height:56%}.sc-subject img{object-fit:contain;object-position:center bottom}
.sc-scrim{position:absolute;inset:0;background:linear-gradient(180deg,rgba(var(--ground-rgb),.55) 0%,rgba(var(--ground-rgb),0) 16%,rgba(var(--ground-rgb),0) 40%,rgba(var(--ground-rgb),.86) 62%,var(--ground) 80%)}
.sc-top{position:absolute;left:90px;right:90px;top:96px;display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:${t(40)}}
.sc-mark{display:flex;align-items:center;gap:20px;padding:${d(10)} ${d(26)} ${d(10)} ${d(10)};border-radius:999px;background:rgba(var(--ground-rgb),.86)}.sc-mark img{width:72px;height:72px;object-fit:contain;border-radius:14px}
.sc-kicker{padding:${d(10)} ${d(26)};border:3px solid var(--ink);border-radius:999px;background:rgba(var(--ground-rgb),.86);font-family:"Mono",monospace;font-size:${t(28)};letter-spacing:.14em;text-transform:uppercase}
.center.sc-lock{top:auto;height:auto;max-height:52%;bottom:380px;align-items:flex-start;justify-content:flex-end;text-align:left;gap:${d(30)}}
.sc-lock .hookline{font-size:${t(128)};font-weight:800;line-height:.95;letter-spacing:-.035em;color:var(--ink)}
.sc-lock .sub{color:var(--ink);opacity:.9}
.wide & .sc-scrim{background:linear-gradient(90deg,var(--ground) 0%,var(--ground) 28%,rgba(var(--ground-rgb),.82) 44%,rgba(var(--ground-rgb),0) 70%)}
.wide & .sc-subject{left:auto;right:110px;bottom:0;width:46%;height:82%}.wide & .sc-subject img{object-position:right bottom}
.wide & .sc-top{left:110px;right:110px;top:64px}
.wide & .center.sc-lock{left:110px;right:auto;width:46%;top:200px;bottom:110px;max-height:none;justify-content:center}
.wide & .sc-lock .hookline{font-size:${t(112)}}
.pill{display:flex;align-items:center;gap:${d(24)};padding:${d(34)} ${d(52)};border-radius:999px;background:var(--accent);color:var(--ground)}.pill>span:last-child{font-family:"Mono",monospace;font-size:${t(44)};font-weight:600}
/* Landscape: a 1080 px tall canvas with no Shorts safe zone (YouTube overlays only captions and the progress bar). */
.wide & .brand{top:64px}
.wide & .content{top:180px;bottom:90px}
.wide & .center{top:110px;bottom:110px}
.wide & .logo-xl{width:300px;height:300px}.wide & .logo-lg{width:220px;height:220px}
.wide & .player{height:380px}
/* Content "side": kicker and title in a column beside the body. */
.wide &.is-side .content{flex-direction:row;align-items:center;gap:${d(100)}}
.wide &.is-side .head{flex:0 0 36%}.wide &.is-side .body{flex:1;min-width:0}.wide &.is-side .body:has(>.photo){align-self:stretch}
.wide & .screen{min-height:300px}
/* Content "top": kicker and title above a body laid out across the width. */
.wide &.is-top .stack,.wide &.is-top .steps{flex-direction:row;gap:${d(30)}}
.wide &.is-top .stack>*,.wide &.is-top .step{flex:1;min-width:0}
.wide &.is-top .row{flex-direction:column;align-items:flex-start}.wide &.is-top .steps .line{display:none}
.wide &.is-top .grid{grid-template-columns:repeat(3,minmax(0,1fr))}
.wide &.is-top .body:has(>.player){flex-direction:row;align-items:center}.wide &.is-top .player{flex:1.4}.wide &.is-top .moments{flex:1}
/* hook and cta "stack" keeps the portrait column; "side" moves the logo left of a left-aligned text column. */
.wide &.is-side .center{align-items:flex-start;text-align:left;padding-left:420px}
.wide &.is-side .center>[data-float]{position:absolute;left:0;top:0;bottom:0;display:flex;align-items:center}
/* The poster in landscape: rings and logo on the right, the text in a column on the left, whichever hook layout is set. */
${squat ? "" : `.wide & .pz-rings,.wide & .pz-logo{left:1450px;top:560px}
.wide & .pz-tag{top:64px;left:110px}
.wide & .pz-dots{left:auto;right:40px;top:40px;width:264px;height:264px}
.wide & .pz-badge .logo-xl{width:calc(var(--disc)*.605);height:calc(var(--disc)*.605)}
.wide & .pz-stripes{height:110px}
.wide & .center.hook{left:110px;right:880px;top:170px;bottom:130px;padding-left:0;justify-content:center}`}
/* Each style's own composition, in portrait and landscape; a square frame keeps the poster's compact layout below. */
${squat ? "" : `&:has(.s-split) .center.hook{color:var(--ink)}&:has(.s-split) .hook .acc{color:var(--accent)}&:has(.s-split) .mark{background:var(--accent);opacity:.18}
&:has(.s-split) .hook .sub{color:var(--muted);opacity:1;border-left-color:var(--accent)}&:has(.s-split) .hook .sub .acc{color:var(--accent)}`}
${squat ? "" : stage.wide ? `.wide & .s-poster.flip .pz-rings,.wide & .s-poster.flip .pz-logo{left:470px}.wide & .s-poster.flip .pz-dots{right:auto;left:40px}.wide & .s-poster.flip .pz-tag{left:auto;right:110px}
.wide &:has(.s-poster.flip) .center.hook{left:930px;right:110px}
.wide & .s-blueprint .pz-rings,.wide & .s-blueprint .pz-logo{left:1620px;top:800px}.wide & .s-blueprint .pz-logo{--disc:240px}.wide & .s-blueprint .pz-rings{scale:.55}
.wide & .s-blueprint .pz-stripes{display:block;top:auto;bottom:110px;left:110px;right:600px;height:24px;opacity:.35}
.wide &:has(.s-blueprint) .center.hook{left:110px;right:560px;top:170px;bottom:200px;justify-content:flex-start}
.wide &:has(.s-blueprint) .hook .hookline{font-family:"Mono",monospace;font-size:${t(100)};letter-spacing:-.03em;line-height:1.05}
.wide & .s-burst .pz-rings,.wide & .s-burst .pz-logo{left:960px;top:330px}.wide & .s-burst .pz-logo{--disc:280px}.wide & .s-burst .pz-rings{scale:.8}
.wide & .s-burst .pz-tag{left:110px}
.wide &:has(.s-burst) .center.hook{left:160px;right:160px;top:560px;bottom:90px;justify-content:flex-start;align-items:center;text-align:center}
.wide &:has(.s-burst) .hook .hookline{font-size:${t(100)}}
.wide & .s-split{background:linear-gradient(90deg,var(--accent) 0 42%,var(--ground) 42%)}.wide & .s-split.f-ink{background:linear-gradient(90deg,var(--ink) 0 42%,var(--ground) 42%)}
.wide & .s-split .pz-rings,.wide & .s-split .pz-logo{left:400px;top:560px}.wide & .s-split.flip .pz-rings{scale:-.8 .8}.wide & .s-split .pz-logo{--disc:300px}.wide & .s-split .pz-rings{scale:.8}.wide & .s-split .pz-dots{display:none}
.wide &:has(.s-split) .center.hook{left:920px;right:110px;top:110px;bottom:110px;justify-content:center}
.wide & .s-orbit .pz-rings,.wide & .s-orbit .pz-logo{left:1700px;top:230px}.wide & .s-orbit .pz-logo{--disc:240px}.wide & .s-orbit .pz-rings{scale:1.2}
.wide & .s-orbit .pz-dots{right:auto;left:110px;top:auto;bottom:60px;width:264px;height:88px}
.wide &:has(.s-orbit) .center.hook{left:110px;right:560px;top:170px;bottom:180px;justify-content:flex-end}
.wide &:has(.s-orbit) .hook .hookline{font-size:${t(140)};letter-spacing:-.05em;line-height:.95}` : `.s-poster.flip .pz-rings,.s-poster.flip .pz-logo{left:360px}.s-poster.flip .pz-dots{left:auto;right:60px}.s-poster.flip .pz-tag{left:auto;right:90px}
.s-blueprint .pz-rings,.s-blueprint .pz-logo{left:300px;top:1360px}.s-blueprint .pz-logo{--disc:240px}.s-blueprint .pz-rings{scale:.55}
.s-blueprint.flip .pz-rings,.s-blueprint.flip .pz-logo{left:780px}
.s-blueprint .pz-stripes{display:block;top:1060px;bottom:auto;left:90px;right:90px;height:24px;opacity:.35}
&:has(.s-blueprint) .center.hook{top:250px;bottom:900px;justify-content:flex-end}
&:has(.s-blueprint) .hook .hookline{font-family:"Mono",monospace;font-size:${t(112)};letter-spacing:-.03em;line-height:1.05}
.s-burst .pz-rings,.s-burst .pz-logo{left:540px;top:660px}.s-burst .pz-tag{left:50%;translate:-50% 0}
&:has(.s-burst) .center.hook{top:1080px;bottom:340px;align-items:center;text-align:center}
&:has(.s-burst) .hook .hookline{font-size:${t(118)}}&:has(.s-burst) .hook .sub{border-left:0;padding-left:0}
.s-split{background:linear-gradient(var(--accent) 0 50%,var(--ground) 50%)}.s-split.f-ink{background:linear-gradient(var(--ink) 0 50%,var(--ground) 50%)}
.s-split .pz-rings,.s-split .pz-logo{left:540px;top:540px}.s-split.flip .pz-rings{scale:-1 1}
.s-split .pz-dots{left:60px;top:200px;width:264px;height:264px}.s-split.flip .pz-dots{left:auto;right:60px}
.s-split .pz-stripes{display:block;top:900px;bottom:auto;height:60px;opacity:.2}
&:has(.s-split) .center.hook{top:1000px;bottom:340px;justify-content:center}
.s-orbit .pz-rings,.s-orbit .pz-logo{left:840px;top:400px}.s-orbit .pz-logo{--disc:280px}.s-orbit .pz-rings{scale:1.3}
.s-orbit.flip .pz-rings,.s-orbit.flip .pz-logo{left:240px}.s-orbit.flip .pz-tag{left:auto;right:90px}
.s-orbit .pz-dots{top:auto;bottom:360px;left:auto;right:60px;width:264px;height:88px}
&:has(.s-orbit) .center.hook{top:760px;bottom:360px;justify-content:flex-end}
&:has(.s-orbit) .hook .hookline{font-size:${t(150)};letter-spacing:-.05em;line-height:.95}
&:has(.s-orbit.flip) .center.hook{align-items:flex-end;text-align:right}&:has(.s-orbit.flip) .hook .sub{border-left:0;padding-left:0;border-right:8px solid var(--ground);padding-right:${d(30)}}`}
/* A frame too short for the tall poster (a square one): logo and rings move to the top right, the text takes the column below the tag. */
${squat ? `${sq}.pz-rings,${sq}.pz-logo{left:auto;right:170px;top:150px}${sq}.pz-rings{left:calc(100% - 170px)}
${sq}.pz-badge,${sq}.pz-ripple{width:180px;height:180px;left:-90px;top:-90px}${sq}.pz-badge .logo-xl{width:110px;height:110px}
${sq}.pz-dots{left:auto;right:40px;top:auto;bottom:310px;width:264px;height:132px}
${sq}.center.hook{top:220px;bottom:340px;padding-left:0}
${sq}.poster:not(.s-poster) .pz-rings{scale:.55}` : ""}
.wide &.is-side .logo-xl,.wide &.is-side .logo-lg{width:320px;height:320px}
}
</style></head>
<body><div id="stage"${stage.wide ? ' class="wide"' : ""}${backdrop ? ` data-backdrop="${(0, spec_1.look)(spec).backdrop}"` : ""}${L.transition !== "fade" ? ` data-transition="${L.transition}"` : ""}>${washDiv}${blobs}<div id="progress"></div>
${sceneHtml}
</div>${sizes.some(Boolean) ? `<script>window.screenViews=${screen_1.screenViews.toString()};window.screenAt=${screen_1.screenAt.toString()}</script>` : ""}<script src="render.js"></script>${backdrop ? '<script type="module" src="backdrop.mjs"></script>' : ""}</body></html>`;
    const file = (0, node_path_1.join)(outDir, "scenes.html");
    (0, node_fs_1.writeFileSync)(file, html);
    return file;
}
