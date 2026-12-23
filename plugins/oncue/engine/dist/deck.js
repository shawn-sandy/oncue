"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deckSize = deckSize;
exports.writeDeck = writeDeck;
/**
 * Writes a native, editable .pptx from short.json: one slide per line, each scene's final state, the line's
 * voiceover in the speaker notes. The slide snaps to the two sizes its layouts are drawn for: 5.625×10 in
 * for portrait and square specs, 10×5.625 in for landscape ones, arranged per scene kind like the video (WIDE).
 */
const clips_1 = require("./clips");
const node_path_1 = require("node:path");
const pptxgenjs_1 = __importDefault(require("pptxgenjs"));
const sharp_1 = __importDefault(require("sharp"));
const cover_1 = require("./cover");
const highlight_1 = require("./highlight");
const icons_1 = require("./icons");
const scenes_1 = require("./scenes");
const screen_1 = require("./screen");
const spec_1 = require("./spec");
const M = 0.5;
const hex = (c) => c.replace("#", "");
/** pptxgenjs writes font names into typeface="…" unescaped, so a name with & < > or " would break the XML. */
/** A brand colour lifted toward white (35% colour, 65% white), as the video does for accents on a picture's dark band. */
const lighten = (c) => {
    const n = parseInt(c.slice(1), 16), mix = (v) => Math.round(v * 0.35 + 255 * 0.65);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => mix(v).toString(16).padStart(2, "0")).join("").toUpperCase();
};
const xmlAttr = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Slide size in inches, by the spec's orientation only; custom aspects apply to the video. */
function deckSize(format) {
    return (0, spec_1.stageFor)(format).wide ? { width: 10, height: 5.625 } : { width: 5.625, height: 10 };
}
/**
 * Where a content scene's kicker and title (head) and body go. Portrait is the original 9:16 slide, its body
 * kept clear of Shorts captions and buttons; landscape follows the scene kind's arrangement.
 */
function contentBoxes(W, H, wide, arr) {
    if (!wide)
        return { head: { x: M, y: 1.35, w: W - M * 2, h: 2.15 }, titleSize: 32, body: { x: M, y: 3.8, w: W - M * 2, h: H - 1.4 - 3.8 } };
    if (arr === "top")
        return { head: { x: M, y: 1.0, w: W - M * 2, h: 1.25 }, titleSize: 28, body: { x: M, y: 2.45, w: W - M * 2, h: H - M - 2.45 } };
    return { head: { x: M, y: 1.4, w: 3.3, h: 3.05 }, titleSize: 28, body: { x: 4.3, y: 0.55, w: W - M - 4.3, h: H - M - 0.55 } };
}
/** Hand-placed hook and cta positions: the original 9:16 slide, or landscape "stack" (logo above) or "side" (logo left). */
function heroSpots(W, H, wide, arr) {
    const CW = W - M * 2;
    if (!wide)
        return {
            align: "center",
            hook: { logo: { x: (W - 2.2) / 2, y: 1.6, w: 2.2, h: 2.2 }, headline: { x: M, y: 4.2, w: CW, h: 2.3 }, sub: { x: M, y: 6.7, w: CW, h: 0.5 } },
            cta: { logo: { x: (W - 1.6) / 2, y: 1.5, w: 1.6, h: 1.6 }, headline: { x: M, y: 3.4, w: CW, h: 1.0 }, sub: { x: M, y: 4.4, w: CW, h: 0.5 },
                pill: { x: M, y: 5.3, w: CW, h: 1.1 }, follow: { x: M, y: 6.8, w: CW, h: 0.5 } },
        };
    if (arr === "side") {
        const x = 3.9, w = W - M - x, logo = { x: 0.8, y: (H - 2.6) / 2, w: 2.6, h: 2.6 };
        return {
            align: "left",
            hook: { logo, headline: { x, y: 1.2, w, h: 2.3 }, sub: { x, y: 3.6, w, h: 0.5 } },
            cta: { logo, headline: { x, y: 0.95, w, h: 0.9 }, sub: { x, y: 1.85, w, h: 0.5 }, pill: { x, y: 2.55, w: 4.6, h: 1.0 }, follow: { x, y: 3.85, w, h: 0.5 } },
        };
    }
    return {
        align: "center",
        hook: { logo: { x: (W - 1.6) / 2, y: 0.55, w: 1.6, h: 1.6 }, headline: { x: M, y: 2.35, w: CW, h: 1.6 }, sub: { x: M, y: 4.1, w: CW, h: 0.5 } },
        cta: { logo: { x: (W - 1.1) / 2, y: 0.4, w: 1.1, h: 1.1 }, headline: { x: M, y: 1.65, w: CW, h: 0.8 }, sub: { x: M, y: 2.45, w: CW, h: 0.45 },
            pill: { x: (W - 5) / 2, y: 3.05, w: 5, h: 1.0 }, follow: { x: M, y: 4.3, w: CW, h: 0.5 } },
    };
}
async function writeDeck(loaded, outFile) {
    const { spec, logoPath } = loaded;
    const c = spec.brand.colors;
    const { wide } = (0, spec_1.stageFor)(spec.format);
    const { width: W, height: H } = deckSize(spec.format);
    const head = xmlAttr(spec.brand.deckFonts.head);
    const bodyFont = xmlAttr(spec.brand.deckFonts.body);
    const mono = xmlAttr(spec.brand.deckFonts.mono ?? "Courier New");
    // The theme at the deck's 192 px per inch: the same multipliers as the video, ×1 by default.
    const L = (0, spec_1.look)(spec);
    // stroke: hairline outlines the deck's bordered shapes at 0.75pt; bold leaves them as before. weight is video only.
    const hairline = L.stroke.border === spec_1.SCALES.stroke.hairline.border;
    const stories = (0, cover_1.storyCovers)(loaded);
    // theme.wash: every slide's background is the story cover's art in the ground, as in the video; the hook's cover slide draws over it.
    const wash = await (0, cover_1.washPng)(stories, c.ground, L.wash, (0, spec_1.stageFor)(spec.format));
    const pres = new pptxgenjs_1.default();
    pres.defineLayout({ name: "SHORT", width: W, height: H });
    pres.layout = "SHORT";
    pres.title = spec.title;
    pres.theme = { headFontFace: head, bodyFontFace: bodyFont };
    /** Rich text → pptxgenjs runs: accent in the accent colour, code in the deck's mono font. */
    const rt = (text, base = {}) => (0, spec_1.runs)(text).map((r) => ({ text: r.text, options: { ...base, ...(r.accent ? { color: hex(c.accent) } : {}), ...(r.code ? { fontFace: mono } : {}) } }));
    /** A rounded card; `outlined` cards get the theme's hairline, the shapes the video borders. */
    const card = (s, x, y, w, h, fill, name, radius = 0.18 * L.radius, outlined = false) => {
        const line = outlined && hairline ? { color: hex(c.rule), width: 0.75 } : { color: hex(fill), width: 0 };
        s.addShape(pres.ShapeType.roundRect, { x, y, w, h, fill: { color: hex(fill) }, line, rectRadius: radius, objectName: name });
    };
    const dot = async (s, icon, x, y, d = 0.7) => {
        s.addShape(pres.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color: hex(c.highlight) }, line: { color: hex(c.highlight), width: 0 }, objectName: `dot-${icon}` });
        const p = d * 0.25;
        s.addImage({ data: await (0, icons_1.iconPng)(icon, c.ground), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, altText: icon });
    };
    /** Every slide's text goes through here, so the theme's type scale applies to each box and each run. */
    const text = (s, t, o) => {
        const sized = (p) => (typeof p?.["fontSize"] === "number" ? { ...p, fontSize: p["fontSize"] * L.type } : p);
        s.addText((typeof t === "string" ? t : t.map((r) => ({ ...r, options: sized(r.options) }))), sized({ margin: 0, isTextBox: true, fontFace: bodyFont, color: hex(c.ink), ...o }));
    };
    const brandRow = (s) => {
        if (L.header === "none")
            return;
        s.addImage({ path: logoPath, x: M, y: 0.45, w: 0.42, h: 0.42, altText: `${spec.brand.name} logo` });
        if (L.header === "brand")
            text(s, spec.brand.name, { x: M + 0.52, y: 0.45, w: 2.5, h: 0.42, fontSize: 15, bold: true, fontFace: head, valign: "middle" });
    };
    const header = (s, kicker, title, b, size) => {
        brandRow(s);
        text(s, kicker.toUpperCase(), { x: b.x, y: b.y, w: b.w, h: 0.4, fontSize: 13, bold: true, color: hex(c.accent), charSpacing: 2, fontFace: mono });
        text(s, rt(title), { x: b.x, y: b.y + 0.45, w: b.w, h: b.h - 0.45, fontSize: size, bold: true, fontFace: head, valign: "top" });
    };
    /**
     * A hook that opens on a story cover: its art cropped to the slide around art.focus, the subject over it, a band in
     * the ground colour under the words (on the left in landscape), and the brand mark and kicker along the top.
     */
    const storySlide = async (s, scene, story) => {
        const { cover, dir, logoPath: coverLogo, brand } = story.loaded;
        const art = (0, node_path_1.resolve)(dir, cover.art.src);
        const meta = await (0, sharp_1.default)(art).autoOrient().metadata();
        const iw = meta.autoOrient?.width ?? meta.width ?? 1, ih = meta.autoOrient?.height ?? meta.height ?? 1;
        const [fx, fy] = cover.art.focus ?? [0.5, 0.5];
        const a = W / H, cw = Math.min(iw, Math.round(ih * a)), ch = Math.min(ih, Math.round(iw / a));
        const left = Math.round(Math.min(Math.max(fx * iw - cw / 2, 0), iw - cw)), top = Math.round(Math.min(Math.max(fy * ih - ch / 2, 0), ih - ch));
        const longest = 2400, [ow, oh] = W >= H ? [longest, Math.round((longest * H) / W)] : [Math.round((longest * W) / H), longest];
        const png = meta.format === "png";
        const crop = (0, sharp_1.default)(art).autoOrient().extract({ left, top, width: cw, height: ch }).resize(ow, oh);
        const bytes = await (png ? crop.png() : crop.jpeg({ quality: 92 })).toBuffer();
        s.addImage({ data: `image/${png ? "png" : "jpeg"};base64,${bytes.toString("base64")}`, x: 0, y: 0, w: W, h: H, altText: cover.art.alt });
        if (cover.subject) {
            const sm = await (0, sharp_1.default)((0, node_path_1.resolve)(dir, cover.subject.src)).metadata();
            const box = wide ? { x: W * 0.5, y: H * 0.18, w: W * 0.46, h: H * 0.82 } : { x: 0, y: H * 0.16, w: W, h: H * 0.46 };
            const r = Math.min(box.w / (sm.width ?? 1), box.h / (sm.height ?? 1)), w = (sm.width ?? 1) * r, h = (sm.height ?? 1) * r;
            s.addImage({ path: (0, node_path_1.resolve)(dir, cover.subject.src), x: box.x + (wide ? box.w - w : (box.w - w) / 2), y: box.y + box.h - h, w, h, altText: cover.subject.alt });
        }
        const band = wide ? { x: 0, y: 0, w: W * 0.52, h: H } : { x: 0, y: H * 0.56, w: W, h: H * 0.44 };
        s.addShape(pres.ShapeType.rect, { ...band, fill: { color: hex(c.ground), transparency: 12 }, line: { color: hex(c.ground), width: 0, transparency: 100 }, objectName: "scrim" });
        // The brand mark and kicker sit on pills in the ground colour, so they read on any art.
        const pill = (x, w, name) => { s.addShape(pres.ShapeType.roundRect, { x, y: 0.34, w, h: 0.54, fill: { color: hex(c.ground), transparency: 14 }, line: { color: hex(c.ground), width: 0, transparency: 100 }, rectRadius: 0.27, objectName: name }); };
        pill(M - 0.06, 0.62 + Math.min(2.4, 0.13 * brand.name.length + 0.2), "brand-pill");
        if (cover.kicker)
            pill(W - M - Math.min(2.2, 0.13 * cover.kicker.length + 0.45), Math.min(2.2, 0.13 * cover.kicker.length + 0.45), "kicker-pill");
        s.addImage({ path: coverLogo, x: M, y: 0.4, w: 0.42, h: 0.42, altText: `${brand.name} logo` });
        text(s, brand.name, { x: M + 0.52, y: 0.4, w: 2.4, h: 0.42, fontSize: 15, bold: true, color: hex(c.ink), fontFace: head, valign: "middle" });
        if (cover.kicker)
            text(s, cover.kicker.toUpperCase(), { x: W - M - 2.2 - 0.2, y: 0.4, w: 2.2, h: 0.42, fontSize: 12, bold: true, color: hex(c.ink), charSpacing: 2, fontFace: mono, align: "right", valign: "middle" });
        const tx = M, tw = band.w - M * 2;
        const hy = wide ? H * 0.3 : band.y + 0.3, hh = wide ? 1.9 : 2.0;
        text(s, rt(scene.headline, { color: hex(c.ink) }), { x: tx, y: hy, w: tw, h: hh, fontSize: wide ? 34 : 36, bold: true, fontFace: head, valign: "bottom" });
        if (scene.sub)
            text(s, rt(scene.sub, { color: hex(c.ink) }), { x: tx, y: hy + hh + 0.1, w: tw, h: 0.8, fontSize: 16, valign: "top" });
    };
    /** Draws a scene's final state; content scenes fill the body box, hook and cta use the hand-placed spots. */
    const slideFor = async (s, scene, box, arr) => {
        // The body box under the names the fixed 9:16 slide used (margin, top, content width), so the layouts read as before.
        const { x: M, y: top, w: CW, h: bh } = box;
        const spot = heroSpots(W, H, wide, arr);
        switch (scene.kind) {
            case "hook": {
                const story = stories.find((x) => spec.lines[x.beat]?.scene === scene);
                if (story)
                    return storySlide(s, scene, story);
                const { logo, headline, sub } = spot.hook;
                s.addImage({ path: logoPath, ...logo, altText: `${spec.brand.name} logo` });
                text(s, rt(scene.headline), { ...headline, fontSize: 40, bold: true, fontFace: head, align: spot.align, valign: "middle" });
                if (scene.sub)
                    text(s, rt(scene.sub, { color: hex(c.muted) }).map((r) => r.options?.["color"] === hex(c.accent) ? { ...r, options: { ...r.options, color: hex(c.highlight), bold: true } } : r), { ...sub, fontSize: 18, align: spot.align });
                return;
            }
            case "list": {
                // Gaps (and the icon and text padding) shrink only when the rows would not otherwise fit, so every
                // count keeps positive heights inside the box; the documented 2-4 items lay out as they always have.
                const n = scene.items.length, gap = Math.min(0.2 * L.density, bh / n / 4), h = Math.min(1.3, bh / n - gap), d = Math.min(0.7, h), pad = Math.min(0.1, h / 4);
                for (const [i, it] of scene.items.entries()) {
                    const y = top + i * (h + gap);
                    card(s, M, y, CW, h, c.card, `item-${i}`, undefined, true);
                    await dot(s, it.icon, M + 0.3, y + (h - d) / 2, d);
                    text(s, [{ text: it.title, options: { bold: true, fontSize: 20, breakLine: true } }, ...(it.desc ? rt(it.desc, { fontSize: 15, color: hex(c.muted) }) : [])], { x: M + 1.2, y: y + pad, w: CW - 1.4, h: h - 2 * pad, valign: "middle" });
                }
                return;
            }
            case "card": {
                const k = scene.card, rows = k.rows.length;
                // Rows close up when the box is shorter than the card wants (0.8 in apart on the 9:16 slide).
                const pitch = Math.min(0.8, (bh - 1.35 - (k.tags?.length ? 0.75 : 0.1)) / rows);
                const h = Math.min(bh, 1.5 + rows * pitch + (k.tags?.length ? 0.6 : 0));
                card(s, M, top, CW, h, c.panel, "panel");
                const x = M + 0.35, w = CW - 0.7;
                text(s, k.title, { x, y: top + 0.3, w, h: 0.5, fontSize: 20, bold: true, color: hex(c.panelInk), fontFace: head });
                if (k.meta)
                    text(s, k.meta, { x, y: top + 0.8, w, h: 0.35, fontSize: 12, color: hex(c.panelMuted) });
                k.rows.forEach((r, i) => text(s, [{ text: r.label, options: { bold: true, color: hex(c.panelInk), breakLine: true } }, ...rt(r.value, { color: hex(c.panelMuted) })], { x, y: top + 1.35 + i * pitch, w, h: Math.min(0.7, pitch), fontSize: 15, valign: "top" }));
                let tx = x;
                for (const t of k.tags ?? []) {
                    const tw = 0.3 + t.length * 0.1;
                    s.addShape(pres.ShapeType.roundRect, { x: tx, y: top + h - 0.7, w: tw, h: 0.4, fill: { color: hex(c.panelRule) }, line: { color: hex(c.panelRule), width: 0 }, rectRadius: 0.2 });
                    text(s, t, { x: tx, y: top + h - 0.7, w: tw, h: 0.4, fontSize: 12, color: hex(c.panelInk), align: "center", valign: "middle", fontFace: mono });
                    tx += tw + 0.15;
                }
                return;
            }
            case "chat": {
                const n = scene.turns.length, gap = Math.min(0.2 * L.density, bh / n / 4), h = Math.min(0.95, bh / n - gap), bw = 3.9;
                scene.turns.forEach((t, i) => {
                    const you = t.from === "you", y = top + i * (h + gap), x = you ? M + CW - bw : M;
                    card(s, x, y, bw, h, you ? c.highlight : c.card, `turn-${i}`, undefined, true);
                    text(s, you ? [{ text: `“${t.text}”`, options: { color: hex(c.ground) } }] : [{ text: `${spec.brand.name.toLowerCase()} `, options: { bold: true, color: hex(c.accent) } }, { text: t.text }], { x: x + 0.25, y, w: bw - 0.5, h, fontSize: 15, valign: "middle" });
                });
                return;
            }
            case "steps": {
                const n = scene.steps.length + (scene.result ? 1 : 0), pitch = Math.min(0.8 + 0.75 * L.density, bh / n);
                scene.steps.forEach((st, i) => {
                    const y = top + i * pitch;
                    s.addShape(pres.ShapeType.ellipse, { x: M, y, w: 0.8, h: 0.8, fill: { color: hex(c.highlight) }, line: { color: hex(c.highlight), width: 0 } });
                    text(s, String(i + 1), { x: M, y, w: 0.8, h: 0.8, fontSize: 24, bold: true, color: hex(c.ground), align: "center", valign: "middle", fontFace: head });
                    text(s, [{ text: st.title, options: { bold: true, fontSize: 20, breakLine: true } }, ...(st.desc ? rt(st.desc, { fontSize: 15, color: hex(c.muted) }) : [])], { x: M + 1.1, y: y - 0.05, w: CW - 1.1, h: 1.1, valign: "top" });
                    // No connector when the steps sit closer than a circle and its gap: its height would be negative, which is invalid OOXML.
                    if (i < scene.steps.length - 1 && pitch > 1.0)
                        s.addShape(pres.ShapeType.line, { x: M + 0.4, y: y + 0.9, w: 0, h: pitch - 1.0, line: { color: hex(c.muted), width: 2, dashType: "dash" } });
                });
                if (scene.result) {
                    const y = top + scene.steps.length * pitch;
                    card(s, M, y, CW, 0.8, c.panel, "result");
                    text(s, `✓  ${scene.result.text}`, { x: M + 0.3, y, w: CW - 0.6, h: 0.8, fontSize: 16, bold: true, color: hex(c.panelInk), valign: "middle" });
                }
                return;
            }
            case "grid": {
                // Three columns when the body runs across the width; short tiles put the label beside the icon.
                // Row gaps shrink only when the rows would not otherwise fit, as in list.
                const cols = CW > 2 * bh ? 3 : 2, cg = 0.3 * L.density, gw = (CW - cg * (cols - 1)) / cols, rowsN = Math.ceil(scene.tiles.length / cols);
                const rg = Math.min(0.25 * L.density, bh / rowsN / 4), gh = Math.min(1.35, bh / rowsN - rg), d = Math.min(0.55, gh);
                const beside = gh < 1.3;
                for (const [i, t] of scene.tiles.entries()) {
                    const x = M + (i % cols) * (gw + cg), y = top + Math.floor(i / cols) * (gh + rg);
                    card(s, x, y, gw, gh, c.card, `tile-${i}`, undefined, true);
                    await dot(s, t.icon, x + 0.25, beside ? y + (gh - d) / 2 : y + 0.25, d);
                    text(s, t.label, beside ? { x: x + 0.95, y, w: gw - 1.1, h: gh, fontSize: 15, bold: true, valign: "middle" }
                        : { x: x + 0.25, y: y + gh - 0.5, w: gw - 0.4, h: 0.4, fontSize: 15, bold: true, valign: "middle" });
                }
                return;
            }
            case "media": {
                // Across the width: player left, moments right. Otherwise the player sits above the moments.
                const across = arr === "top" && wide;
                const pw = across ? CW * 0.58 : CW, ph = across ? bh : 2.0;
                card(s, M, top, pw, ph, c.card, "player", undefined, true);
                await dot(s, "FiPlay", M + (pw - 1.0) / 2, top + (across ? (ph - 1.0) / 2 : 0.5), 1.0);
                const mx = across ? M + pw + 0.4 : M, mw = across ? CW - pw - 0.4 : CW;
                // Moments sit 0.7 in apart (0.5 in chips, 0.2 in gaps at regular density); when more than fit, they close up
                // together (k < 1) so the last stays in the box.
                const g = 0.2 * L.density, n = scene.moments.length, room = across ? bh : bh - 2.3, k = Math.min(1, room / (n * (0.5 + g) - g));
                const pitch = (0.5 + g) * k, mh = 0.5 * k;
                const my = across ? top + (bh - n * pitch + g * k) / 2 : top + 2.3;
                scene.moments.forEach((m, i) => {
                    const y = my + i * pitch;
                    s.addShape(pres.ShapeType.roundRect, { x: mx, y, w: 1.0, h: mh, fill: { color: hex(c.chip) }, line: { color: hex(c.chip), width: 0 }, rectRadius: 0.25 * k });
                    text(s, m.time, { x: mx, y, w: 1.0, h: mh, fontSize: 14, bold: true, color: hex(c.accent), align: "center", valign: "middle", fontFace: mono });
                    text(s, m.label, { x: mx + 1.2, y, w: mw - 1.2, h: mh, fontSize: 16, valign: "middle" });
                });
                return;
            }
            case "image": {
                // The picture keeps its aspect ratio inside a card that fills the body, the caption below it, as in the video.
                const file = (0, node_path_1.resolve)(loaded.dir, scene.src);
                const meta = await (0, sharp_1.default)(file).metadata();
                const { width: pw, height: ph } = meta.autoOrient;
                const ch = scene.caption ? 0.5 : 0, fh = bh - ch, pad = 0.12;
                card(s, M, top, CW, fh, c.card, "image", undefined, true);
                const k = Math.min((CW - 2 * pad) / pw, (fh - 2 * pad) / ph), w = pw * k, h = ph * k;
                // Re-encoded at full size through sharp, which writes no metadata: the deck is the file people share, and a
                // phone photo's EXIF can say where it was taken. autoOrient puts a rotated photo upright, since PowerPoint may
                // ignore the tag.
                const png = meta.format === "png", upright = (0, sharp_1.default)(file).autoOrient();
                const bytes = await (png ? upright.png() : upright.jpeg({ quality: 95 })).toBuffer();
                s.addImage({ data: `image/${png ? "png" : "jpeg"};base64,${bytes.toString("base64")}`, x: M + (CW - w) / 2, y: top + (fh - h) / 2, w, h, altText: scene.alt });
                if (scene.caption)
                    text(s, rt(scene.caption, { color: hex(c.muted) }), { x: M, y: top + fh + 0.1, w: CW, h: ch - 0.1, fontSize: 15, valign: "middle" });
                return;
            }
            case "screen": {
                // The video's last frame as a still: the picture (blur boxes already blurred) cropped to where the camera
                // ends, by the same maths, with that focus's ring as a shape. Sharp writes no metadata into the crop.
                const { bytes, size, png } = await (0, scenes_1.screenPicture)((0, node_path_1.resolve)(loaded.dir, scene.src), scene.blur);
                const ch = scene.caption ? 0.5 : 0, fh = bh - ch, last = scene.focus.at(-1);
                const v = (0, screen_1.screenViews)(size.width, size.height, CW, fh, scene.focus).at(-1);
                // The part of the picture inside the area, in picture px, and where it sits on the slide, in inches.
                const left = Math.round(Math.max(0, -v.x / v.k)), up = Math.round(Math.max(0, -v.y / v.k));
                const width = Math.min(size.width - left, Math.round(Math.min(size.width, CW / v.k))), height = Math.min(size.height - up, Math.round(Math.min(size.height, fh / v.k)));
                const crop = (0, sharp_1.default)(bytes).extract({ left, top: up, width, height });
                const data = (await (png ? crop.png() : crop.jpeg({ quality: 95 })).toBuffer()).toString("base64");
                const x0 = M + Math.max(0, v.x), y0 = top + Math.max(0, v.y);
                s.addImage({ data: `image/${png ? "png" : "jpeg"};base64,${data}`, x: x0, y: y0, w: width * v.k, h: height * v.k, altText: scene.alt });
                if ((last.mark ?? "ring") !== "none") {
                    const [bx, by, bw, bhh] = last.box, pad = Math.max(4, 0.12 * Math.min(bw, bhh));
                    s.addShape(pres.ShapeType.roundRect, { x: x0 + (bx - pad - left) * v.k, y: y0 + (by - pad - up) * v.k, w: (bw + 2 * pad) * v.k, h: (bhh + 2 * pad) * v.k,
                        fill: { color: "FFFFFF", transparency: 100 }, line: { color: hex(c.accent), width: 3 }, rectRadius: Math.min(0.2, ((0.35 * Math.min(bw, bhh) + pad) * v.k)), objectName: `ring${last.label ? `: ${last.label}` : ""}` });
                }
                if (scene.caption)
                    text(s, rt(scene.caption, { color: hex(c.muted) }), { x: M, y: top + fh + 0.1, w: CW, h: ch - 0.1, fontSize: 15, valign: "middle" });
                return;
            }
            case "clip": {
                // The clip's last frame, cropped as the video frames it, with the words and cards over it.
                const longest = 2400, [cw, ch] = W >= H ? [longest, Math.round((longest * H) / W)] : [Math.round((longest * W) / H), longest];
                const bytes = await (0, sharp_1.default)((0, clips_1.lastFrame)((0, node_path_1.resolve)(loaded.dir, scene.src))).resize(cw, ch, { fit: "cover", position: "centre" }).jpeg({ quality: 92 }).toBuffer();
                s.addImage({ data: `image/jpeg;base64,${bytes.toString("base64")}`, x: 0, y: 0, w: W, h: H, altText: scene.alt });
                const rows = scene.cards ? scene.cards.map((k) => (k.desc ? `${k.title}: ${k.desc}` : k.title)) : (scene.points ?? []);
                if (!scene.title && !scene.caption && !rows.length)
                    return;
                const foot = wide ? M : 1.4, tw = W - M * 2, rowH = 0.55;
                let y = H - foot - (scene.title ? 1.3 : 0) - rows.length * rowH - (scene.caption ? 0.8 : 0);
                if (scene.shade !== false)
                    s.addShape(pres.ShapeType.rect, { x: 0, y: y - 0.35, w: W, h: H - y + 0.35, fill: { color: "000000", transparency: 40 }, line: { color: "000000", width: 0, transparency: 100 }, objectName: "scrim" });
                const white = (r) => rt(r, { color: "FFFFFF" });
                if (scene.title) {
                    text(s, white(scene.title), { x: M, y, w: tw, h: 1.2, fontSize: 32, bold: true, fontFace: head, valign: "bottom" });
                    y += 1.3;
                }
                for (const row of rows) {
                    text(s, white(row), { x: M, y, w: tw, h: rowH, fontSize: 18, valign: "middle", bullet: true });
                    y += rowH;
                }
                if (scene.caption)
                    text(s, white(scene.caption), { x: M, y, w: tw, h: 0.8, fontSize: 16, valign: "middle" });
                return;
            }
            case "picture": {
                // The picture covers the whole slide, cropped to the slide's shape around its centre as the video frames it,
                // so it is never stretched. The title and caption sit low on a dark band, accents lifted toward white to read.
                const file = (0, node_path_1.resolve)(loaded.dir, scene.src);
                const meta = await (0, sharp_1.default)(file).metadata();
                const png = meta.format === "png";
                const longest = 2400, [cw, ch] = W >= H ? [longest, Math.round((longest * H) / W)] : [Math.round((longest * W) / H), longest];
                const cropped = (0, sharp_1.default)(file).autoOrient().resize(cw, ch, { fit: "cover", position: "centre" });
                const bytes = await (png ? cropped.png() : cropped.jpeg({ quality: 92 })).toBuffer();
                s.addImage({ data: `image/${png ? "png" : "jpeg"};base64,${bytes.toString("base64")}`, x: 0, y: 0, w: W, h: H, altText: scene.alt });
                if (!scene.title && !scene.caption)
                    return;
                // Portrait keeps the words above the Shorts captions and buttons, as the video does.
                const foot = wide ? M : 1.4, bandH = wide ? 1.9 : 2.6, by = H - foot - bandH;
                s.addShape(pres.ShapeType.rect, { x: 0, y: by - 0.35, w: W, h: H - by + 0.35, fill: { color: "000000", transparency: 40 }, line: { color: "000000", width: 0, transparency: 100 }, objectName: "scrim" });
                const lift = lighten(c.highlight), tw = W - M * 2;
                const onDark = (r, base) => rt(r, base).map((x) => x.options?.["color"] === hex(c.accent) ? { ...x, options: { ...x.options, color: lift } } : x);
                let y = by;
                if (scene.kicker && scene.title) {
                    text(s, scene.kicker.toUpperCase(), { x: M, y, w: tw, h: 0.35, fontSize: 13, bold: true, color: lift, charSpacing: 2, fontFace: mono });
                    y += 0.42;
                }
                if (scene.title) {
                    const h = wide ? 0.8 : 1.15;
                    text(s, onDark(scene.title, { color: "FFFFFF" }), { x: M, y, w: tw, h, fontSize: wide ? 28 : 30, bold: true, fontFace: head, valign: "top" });
                    y += h + 0.05;
                }
                if (scene.caption)
                    text(s, onDark(scene.caption, { color: "FFFFFF" }), { x: M, y, w: tw, h: Math.max(0.5, by + bandH - y), fontSize: 16, valign: "top" });
                return;
            }
            case "code": {
                // The change as a still diff: removed lines struck through on a red band, added lines on a green one, the
                // focus line ruled in the highlight colour, highlighted like the video, then the review and the caption.
                const { texts } = (0, scenes_1.codeLayout)(scene, wide);
                const toks = (0, highlight_1.highlight)(texts, (0, highlight_1.languageOf)(scene.file, scene.lang));
                const tone = {
                    kw: { color: hex(c.accent) }, str: { color: hex(c.highlight) }, num: { color: hex(c.highlight) }, com: { color: hex(c.muted), italic: true },
                    fn: { bold: true }, type: { color: hex(c.accent) }, plain: {},
                };
                const rvH = scene.review ? 0.75 : 0, capH = scene.caption ? 0.5 : 0, barH = 0.4;
                const n = scene.code.length, edH = Math.min(bh - rvH - capH - (rvH ? 0.15 : 0), barH + 0.2 + n * 0.32);
                const digits = Math.max(1, ...scene.code.map((l) => String(l.n ?? "").length));
                // Mono type advances 0.6 em: the longest line (with its gutter) sets the largest size that stays on the card.
                const cols = Math.max(...texts.map((t) => t.length)) + digits + 3;
                const rowH = (edH - barH - 0.2) / n, size = Math.max(6, Math.min(13, rowH * 40, ((CW - 0.25) * 72) / (cols * 0.6) / L.type));
                card(s, M, top, CW, edH, c.card, "editor", undefined, true);
                s.addShape(pres.ShapeType.rect, { x: M, y: top, w: CW, h: barH, fill: { color: hex(c.chip) }, line: { color: hex(c.chip), width: 0 }, objectName: "editor-bar" });
                text(s, scene.file, { x: M + 0.2, y: top, w: CW - 0.4, h: barH, fontSize: 11, fontFace: mono, valign: "middle" });
                scene.code.forEach((l, i) => {
                    const y = top + barH + 0.1 + i * rowH;
                    if (l.op || l.focus)
                        s.addShape(pres.ShapeType.rect, { x: M, y, w: CW, h: rowH,
                            fill: { color: l.op === "add" ? "2EA043" : l.op === "del" ? "E5534B" : hex(c.highlight), transparency: 82 }, line: { color: "FFFFFF", width: 0, transparency: 100 }, objectName: `code-${l.op ?? "focus"}-${i}` });
                    const sign = l.op === "add" ? "+" : l.op === "del" ? "−" : " ";
                    const gutter = { text: `${String(l.n ?? "").padStart(digits)} ${sign} `, options: { color: l.op === "add" ? "2EA043" : l.op === "del" ? "E5534B" : hex(c.muted) } };
                    const body = toks[i].map((k) => ({ text: k.text, options: { ...tone[k.kind], ...(l.op === "del" ? { strike: "sngStrike" } : {}) } }));
                    text(s, [gutter, ...body], { x: M + 0.1, y, w: CW - 0.2, h: rowH, fontSize: size, fontFace: mono, valign: "middle", fit: "none", wrap: false });
                });
                let y = top + edH + 0.15;
                if (scene.review) {
                    card(s, M, y, CW, rvH, c.card, "review", undefined, true);
                    s.addShape(pres.ShapeType.ellipse, { x: M + 0.15, y: y + 0.12, w: 0.5, h: 0.5, fill: { color: hex(c.accent) }, line: { color: hex(c.accent), width: 0 }, objectName: "review-initials" });
                    text(s, scene.review.initials.toUpperCase(), { x: M + 0.15, y: y + 0.12, w: 0.5, h: 0.5, fontSize: 12, bold: true, color: hex(c.ground), align: "center", valign: "middle" });
                    text(s, [{ text: scene.review.text }, ...(scene.review.line !== undefined ? [{ text: `  L${scene.review.line}`, options: { color: hex(c.accent), fontFace: mono } }] : [])], { x: M + 0.8, y, w: CW - 0.95, h: rvH, fontSize: 13, valign: "middle" });
                    y += rvH + 0.1;
                }
                if (scene.caption)
                    text(s, rt(scene.caption, { color: hex(c.muted) }), { x: M, y, w: CW, h: capH - 0.05, fontSize: 15, valign: "middle" });
                return;
            }
            case "html": {
                // The designed layout lives in the video; the slide carries the header and the beat's points as plain bullets.
                const pts = scene.points ?? [];
                pts.forEach((p, i) => {
                    const h = Math.min(0.8, bh / Math.max(1, pts.length));
                    text(s, rt(p), { x: M, y: top + i * h, w: CW, h, fontSize: 20, valign: "middle", bullet: true });
                });
                return;
            }
            case "cta": {
                const { logo, headline, sub, pill, follow } = spot.cta;
                s.addImage({ path: logoPath, ...logo, altText: `${spec.brand.name} logo` });
                text(s, rt(scene.headline), { ...headline, fontSize: 42, bold: true, fontFace: head, align: spot.align, valign: "middle" });
                if (scene.sub)
                    text(s, rt(scene.sub, { color: hex(c.muted) }), { ...sub, fontSize: 18, align: spot.align });
                if (scene.pill) {
                    card(s, pill.x, pill.y, pill.w, pill.h, c.card, "pill", 0.18); // a pill in the video, so radius leaves it alone
                    await dot(s, scene.pill.icon, pill.x + 0.25, pill.y + (pill.h - 0.7) / 2);
                    text(s, scene.pill.text, { x: pill.x + 1.1, y: pill.y, w: pill.w - 1.25, h: pill.h, fontSize: 16, bold: true, valign: "middle" });
                }
                if (scene.follow)
                    text(s, rt(scene.follow, { color: hex(c.accent) }), { ...follow, fontSize: 16, align: spot.align });
                return;
            }
        }
    };
    for (const line of spec.lines) {
        const s = pres.addSlide();
        s.background = wash ? { data: `image/png;base64,${wash.toString("base64")}` } : { color: hex(c.ground) };
        const sc = line.scene;
        const arr = spec_1.WIDE[sc.kind];
        const { head: hb, titleSize, body } = contentBoxes(W, H, wide, arr);
        if (sc.kind !== "hook" && sc.kind !== "cta" && sc.kind !== "picture" && sc.kind !== "clip")
            header(s, sc.kicker, sc.title, hb, titleSize);
        await slideFor(s, sc, body, arr);
        s.addNotes(line.vo);
    }
    await pres.writeFile({ fileName: outFile });
    return outFile;
}
