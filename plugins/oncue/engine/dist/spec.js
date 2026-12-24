"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.plain = exports.hasMarkup = exports.WIDE = exports.VOICES = exports.MAX_CLIP_CARDS = exports.MAX_CODE_LINES = exports.CAMERA_AMOUNTS = exports.CAMERA_MOVES = exports.MAX_SCREEN_FOCUS = exports.COVER_STYLES = exports.HTML_STYLES = exports.TRANSITIONS = exports.BACKDROPS = exports.HEADERS = exports.DEFAULTS = exports.SCALES = void 0;
exports.look = look;
exports.checkFormat = checkFormat;
exports.stageFor = stageFor;
exports.htmlBeatTokens = htmlBeatTokens;
exports.contrast = contrast;
exports.contrastWarnings = contrastWarnings;
exports.loadSpec = loadSpec;
exports.checkPictures = checkPictures;
exports.runs = runs;
/**
 * short.json — the single source of truth for one explainer.
 * The storyboard, the deck, the voiceover script and the animated video all read it.
 */
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const sharp_1 = __importDefault(require("sharp"));
const art_1 = require("./art");
const html_fragment_1 = require("./html-fragment");
const timeline_1 = require("./timeline");
/**
 * Each theme value and what it sets. radius, type, density and background are multipliers on the design px: radius
 * on card corners, type on font sizes, density on gaps and paddings, background on the glow's opacity. wash is the
 * opacity of the story cover's art laid into the ground behind every beat (it needs a hook with storyCover). stroke is the
 * card border and panel rule width in px, and weight the heading font weight. DEFAULTS is the look of a spec that
 * leaves a key out: flat, hairline, soft corners and semibold headings.
 */
exports.SCALES = {
    radius: { sharp: 0.2, soft: 0.55, round: 1 },
    type: { small: 0.9, regular: 1, large: 1.1 },
    density: { compact: 0.75, regular: 1, airy: 1.3 },
    background: { glow: 1, subtle: 0.4, flat: 0 },
    stroke: { bold: { border: 2, rule: 3 }, hairline: { border: 1, rule: 2 } },
    weight: { heavy: 800, semibold: 600 },
    /** The story cover's art, washed into the ground behind every card: its opacity over the ground colour. */
    wash: { none: 0, faint: 0.07, light: 0.12 },
};
/** The value each unset theme key takes. */
exports.DEFAULTS = {
    radius: "soft", type: "regular", density: "regular", background: "flat", stroke: "hairline", weight: "semibold", wash: "none", header: "brand", backdrop: "none", transition: "fade",
};
/** What content scenes show above the kicker: logo and name, logo only, or nothing. */
exports.HEADERS = ["brand", "logo", "none"];
/** The video's backdrop layer: none, a Three.js particle space the camera moves through on each scene start and that pulses on each cue, calm: the same with fewer particles and a slower camera for long landscape videos, or drift: a sparse field of soft points turning slowly behind fixed cards, with no camera travel, pulse or tilt. Video only. */
exports.BACKDROPS = ["none", "space", "calm", "drift"];
/** How one scene hands over to the next: fade (lift and cross-fade), or blur: the outgoing scene pushes through the lens and the next one pulls into focus, with the backdrop defocusing in step, or 3d: each scene swings in on a hinge in depth and its cards tip up into place. Video only. */
exports.TRANSITIONS = ["fade", "blur", "3d"];
/**
 * Built-in style kits for html beats, in engine/styles/<name>.css. A kit styles the shared st-* classes (st-frame,
 * st-head, st-kicker, st-title, st-hi, st-list, st-item, st-num, st-icon, st-label, st-desc) in both layouts.
 * theme.htmlStyle picks one by name, or names a .css file beside short.json that styles the same classes.
 */
exports.HTML_STYLES = ["basic", "organic", "indie", "neon", "corporate"];
const STYLES_DIR = (0, node_path_1.resolve)(__dirname, "..", "styles");
function look(spec) {
    const t = spec.theme ?? {};
    return {
        radius: exports.SCALES.radius[t.radius ?? exports.DEFAULTS.radius], type: exports.SCALES.type[t.type ?? exports.DEFAULTS.type],
        density: exports.SCALES.density[t.density ?? exports.DEFAULTS.density], background: exports.SCALES.background[t.background ?? exports.DEFAULTS.background],
        wash: exports.SCALES.wash[t.wash ?? exports.DEFAULTS.wash],
        stroke: exports.SCALES.stroke[t.stroke ?? exports.DEFAULTS.stroke], weight: exports.SCALES.weight[t.weight ?? exports.DEFAULTS.weight],
        header: t.header ?? exports.DEFAULTS.header, backdrop: t.backdrop ?? exports.DEFAULTS.backdrop, transition: t.transition ?? exports.DEFAULTS.transition,
    };
}
/** The hook poster's look, picked per video so no two videos share a cover: its composition (style), its fill, and flip to mirror it. */
exports.COVER_STYLES = ["poster", "blueprint", "burst", "split", "orbit"];
exports.MAX_SCREEN_FOCUS = 6;
/** How the camera moves across a picture beat: push in, pull out, pan left or right, tilt up or down, or hold still. */
exports.CAMERA_MOVES = ["in", "out", "left", "right", "up", "down", "still"];
/** How far the camera travels: subtle (6% zoom), medium (12%, the default) or strong (20%). */
exports.CAMERA_AMOUNTS = { subtle: 0.06, medium: 0.12, strong: 0.2 };
exports.MAX_CODE_LINES = 16;
/** The most cards that fit over a clip. */
exports.MAX_CLIP_CARDS = 4;
/** Who reads the script: the free voice on this computer, the paid ElevenLabs voices, or the person's own recording. */
exports.VOICES = ["kokoro", "elevenlabs", "recording"];
const KINDS = new Set(["hook", "list", "card", "chat", "steps", "grid", "media", "image", "picture", "screen", "code", "html", "clip", "cta"]);
const HEX = /^#[0-9a-fA-F]{6}$/;
function fail(path, msg) { throw new Error(`short.json ${path}: ${msg}`); }
function str(v, path) { if (typeof v !== "string" || !v.trim())
    fail(path, "must be a non-empty string"); }
/** Sizes the H.264 encoder (yuv420p needs even sides) and both layouts can handle. */
function checkFormat(format) {
    const f = format;
    if (!f || typeof f !== "object")
        fail("format", "needs width and height");
    for (const k of ["width", "height"]) {
        const v = f[k];
        if (typeof v !== "number" || !Number.isInteger(v))
            fail(`format.${k}`, "must be a whole number of pixels");
        if (v < 320 || v > 4096)
            fail(`format.${k}`, `must be between 320 and 4096 (got ${v})`);
        if (v % 2)
            fail(`format.${k}`, `must be even, which H.264 video needs (got ${v})`);
    }
    const { width, height } = f;
    if (Math.max(width, height) / Math.min(width, height) > 2.4)
        fail("format", `the long side may be at most 2.4× the short side (got ${width}×${height})`);
}
function stageFor(format) {
    const wide = format.width > format.height;
    const scale = Math.min(format.width, format.height) / 1080;
    return { wide, width: format.width / scale, height: format.height / scale, scale };
}
exports.WIDE = {
    hook: "stack", list: "side", card: "side", chat: "side", steps: "side", grid: "top", media: "top", image: "side", picture: "top", screen: "top", code: "side", html: "side", clip: "top", cta: "stack",
};
const CSS_BANNED = /@import|@keyframes|image-set|file:|\bsrc\s*\(|\b(?:animation|transition)(?:-[a-z]+)?\s*:|\b(?:https?:)?\/\/[\w-]+\.|expression\s*\(|url\(\s*(?!['"]?(?:data:|#))/i;
const FX_NAMES = new Set(["up", "pop", "left", "right", "fade", "drawY", "drawX", "type", "draw", "write", "pulse"]);
/** True when css's braces balance and never close early, ignoring any inside strings and comments; so it cannot leave its wrapper. */
function cssBalanced(css) {
    const bare = css.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/"[^"\n]*"|'[^'\n]*'/g, '""');
    if (/\/\*|["']/.test(bare.replace(/""/g, "")))
        return false; // an unterminated comment or string would swallow what follows
    let depth = 0;
    for (const ch of bare) {
        if (ch === "{")
            depth++;
        else if (ch === "}" && --depth < 0)
            return false;
    }
    return depth === 0;
}
/** An inline style="…" is CSS too: no url(), transitions or animation. "&" and "\" are refused because the browser
 * decodes character references (&#117;rl( is url()) and CSS escapes (\75rl() before this check could see them. */
function inlineStyleProblem(v) {
    return v.includes("\\") || v.includes("&") || CSS_BANNED.test(v)
        ? "an inline style may not use a backslash or &, url() other than data:, transition, animation or remote URLs"
        : undefined;
}
/** True for a scene that draws the spec's own html: an html beat, or a clip beat with html on top. */
const hasMarkup = (s) => s.kind === "html" || (s.kind === "clip" && s.html !== undefined);
exports.hasMarkup = hasMarkup;
/** Parses an html beat's markup against the allowlist (see html-fragment.ts); the renderer writes out these same tokens. */
function htmlBeatTokens(html, at) {
    try {
        return (0, html_fragment_1.checkFragment)(html, { style: inlineStyleProblem });
    }
    catch (e) {
        if (e instanceof html_fragment_1.FragmentError)
            fail(`${at}.html`, `${e.message}. Use plain layout, text, table and SVG markup; put styles in css and animate with data-fx`);
        throw e;
    }
}
/** css goes into a <style> element nested under an html beat's wrapper; at names the field to fix. */
function checkCss(css, at) {
    // No "<" at all: "</style>" would end the element and let the rest run as markup.
    // No backslash either: CSS decodes escapes (\75rl( is url(), so no pattern here could see through them.
    if (css.includes("\\"))
        fail(at, "may not contain a backslash (CSS escapes would hide banned rules from check)");
    if (!cssBalanced(css))
        fail(at, "must have balanced braces and no unterminated comment or string, so it stays inside this beat");
    if (css.includes("<"))
        fail(at, 'may not contain "<" (it could close the style element)');
    if (CSS_BANNED.test(css))
        fail(at, "may not use @import, @keyframes, animation, transition, image-set(), remote URLs or url() other than data: URIs; motion comes from data-fx");
}
/**
 * The html beats' style kit: theme.htmlStyle's built-in or a .css file relative to short.json, checked like a beat's
 * css. basic when unset. Undefined when nothing would use it: no html beat and no htmlStyle.
 */
function htmlStyleCss(spec, dir) {
    const v = spec.theme?.htmlStyle;
    if (v === undefined && !spec.lines.some((l) => (0, exports.hasMarkup)(l.scene)))
        return undefined;
    if (v !== undefined && (typeof v !== "string" || !v.trim()))
        fail("theme.htmlStyle", "must be a style name or a .css file path");
    const name = v ?? "basic";
    const custom = /\.css$/i.test(name);
    if (!custom && !exports.HTML_STYLES.includes(name))
        fail("theme.htmlStyle", `must be one of ${exports.HTML_STYLES.join(", ")}, or a .css file beside short.json`);
    const file = custom ? (0, node_path_1.resolve)(dir, name) : (0, node_path_1.join)(STYLES_DIR, `${name}.css`);
    if (!(0, node_fs_1.existsSync)(file) || !(0, node_fs_1.statSync)(file).isFile())
        fail("theme.htmlStyle", `file not found: ${file} (paths are relative to short.json)`);
    const css = (0, node_fs_1.readFileSync)(file, "utf8");
    checkCss(css, "theme.htmlStyle");
    return css;
}
function checkHtmlScene(sc, at) {
    str(sc.kicker, `${at}.kicker`);
    str(sc.title, `${at}.title`);
    str(sc.html, `${at}.html`);
    checkMarkup(sc, at);
}
/** The markup, css, cues and points an html beat or a clip's html overlay carries. */
function checkMarkup(sc, at) {
    optStrList(sc.points, `${at}.points`);
    if (sc.cues != null && !isObj(sc.cues))
        fail(`${at}.cues`, "must be an object of named cues");
    const tokens = htmlBeatTokens(sc.html, at);
    if (sc.css !== undefined) {
        if (typeof sc.css !== "string")
            fail(`${at}.css`, "must be a string");
        checkCss(sc.css, `${at}.css`);
    }
    const cues = sc.cues ?? {};
    for (const t of tokens) {
        if (t.type !== "start")
            continue;
        for (const { name, value } of t.attrs) {
            if (name === "data-fx" && !FX_NAMES.has(value))
                fail(`${at}.html`, `data-fx "${value}" must be one of ${[...FX_NAMES].join(", ")}`);
            if ((name === "data-delay" || name === "data-dur") && (value.trim() === "" || !Number.isFinite(Number(value)) || Number(value) < 0)) {
                fail(`${at}.html`, `${name} "${value}" must be a number of seconds, zero or more`);
            }
            if (name === "data-cue" && value !== "start" && value !== "line" && !Object.hasOwn(cues, value))
                fail(`${at}.html`, `data-cue "${value}" has no entry in cues`);
        }
    }
    for (const k of Object.keys(cues))
        if (k === "start" || k === "line")
            fail(`${at}.cues.${k}`, "is a reserved cue name");
}
/** A clip beat's own rules; its file is checked by checkClips. */
function checkClip(sc, at) {
    if (sc.shade !== undefined && typeof sc.shade !== "boolean")
        fail(`${at}.shade`, "must be true or false");
    if ((sc.cards?.length ?? 0) > exports.MAX_CLIP_CARDS)
        fail(`${at}.cards`, `takes at most ${exports.MAX_CLIP_CARDS} cards`);
    if (sc.html === undefined) {
        if (sc.css !== undefined || sc.cues !== undefined)
            fail(`${at}.html`, "is required when css or cues is set");
        return;
    }
    str(sc.html, `${at}.html`);
    if (sc.cards !== undefined)
        fail(`${at}.cards`, "replaces html; set one or the other, not both");
    for (const k of Object.keys(sc.cues ?? {}))
        if (/^(clip|title|caption|card\d+)$/.test(k))
            fail(`${at}.cues.${k}`, "is a reserved cue name");
    checkMarkup(sc, at);
}
const NEEDS = {
    hook: { text: ["headline"], opt: ["sub"] },
    list: { text: ["kicker", "title"], list: { at: "items", text: ["icon", "title"], opt: ["desc"] } },
    card: { text: ["kicker", "title", "card.title"], opt: ["card.meta"], list: { at: "card.rows", text: ["label", "value"] } },
    chat: { text: ["kicker", "title"], list: { at: "turns", text: ["text"] } },
    steps: { text: ["kicker", "title"], list: { at: "steps", text: ["title"], opt: ["desc"], nonEmpty: true }, part: ["result", ["text"]] },
    grid: { text: ["kicker", "title"], list: { at: "tiles", text: ["icon", "label"] } },
    media: { text: ["kicker", "title"], list: { at: "moments", text: ["time", "label"] } },
    clip: { text: [], opt: ["kicker", "title", "caption"], list: { at: "cards", text: ["title"], opt: ["icon", "desc"] } },
    cta: { text: ["headline"], opt: ["sub", "follow"], part: ["pill", ["icon", "text"]] },
    image: { text: ["kicker", "title"], opt: ["caption"] },
    picture: { text: [], opt: ["kicker", "title", "caption"] },
    screen: { text: ["kicker", "title"], opt: ["caption"] },
    code: { text: ["kicker", "title", "file"], opt: ["lang", "caption"], list: { at: "code", text: [], nonEmpty: true }, part: ["review", ["initials", "text"]] },
};
/** A plain object, not null or an array. */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** The value at a dotted path such as "card.rows", or undefined when a step is missing. */
const at = (o, path) => path.split(".").reduce((v, k) => (isObj(v) ? v[k] : undefined), o);
/** Checks one scene's required fields (by NEEDS) and every cue in it; path is "lines[i].scene". */
function checkScene(sc, kind, path) {
    const needs = NEEDS[kind];
    if (needs) {
        for (const f of needs.text) {
            const parent = f.includes(".") ? f.slice(0, f.lastIndexOf(".")) : undefined;
            if (parent && !isObj(at(sc, parent)))
                fail(`${path}.${parent}`, "is required");
            str(at(sc, f), `${path}.${f}`);
        }
        for (const f of needs.opt ?? [])
            optStr(at(sc, f), `${path}.${f}`);
        if (needs.list) {
            const { at: f, text, opt = [], nonEmpty } = needs.list;
            const items = at(sc, f);
            if (items === undefined && kind === "clip")
                return checkCues(sc, path);
            if (!Array.isArray(items))
                fail(`${path}.${f}`, "must be a list");
            if (nonEmpty && items.length === 0)
                fail(`${path}.${f}`, "needs at least one entry");
            items.forEach((it, i) => {
                if (!isObj(it))
                    fail(`${path}.${f}[${i}]`, "must be an object");
                for (const k of text)
                    str(it[k], `${path}.${f}[${i}].${k}`);
                for (const k of opt)
                    optStr(it[k], `${path}.${f}[${i}].${k}`);
                if (kind === "chat" && it.from !== "you" && it.from !== "app")
                    fail(`${path}.${f}[${i}].from`, 'must be "you" or "app"');
            });
        }
        if (needs.part && sc[needs.part[0]] != null) {
            const [f, fields] = needs.part;
            const part = sc[f];
            if (!isObj(part))
                fail(`${path}.${f}`, "must be an object");
            for (const k of fields)
                str(part[k], `${path}.${f}.${k}`);
        }
    }
    if (kind === "card")
        optStrList(at(sc, "card.tags"), `${path}.card.tags`);
    checkCues(sc, path);
}
/** A picture beat's camera: absent, or an object whose move and amount are known names (its cue is checked with the rest). */
function checkCamera(c, path) {
    if (c == null)
        return;
    if (!isObj(c))
        fail(path, 'must be an object such as { "move": "in" }');
    for (const k of Object.keys(c))
        if (k !== "move" && k !== "amount" && k !== "cue")
            fail(`${path}.${k}`, "is not a camera setting; use move, amount and cue");
    if (c.move !== undefined && !exports.CAMERA_MOVES.includes(c.move))
        fail(`${path}.move`, `must be one of ${exports.CAMERA_MOVES.join(", ")}`);
    if (c.amount !== undefined && !Object.keys(exports.CAMERA_AMOUNTS).includes(String(c.amount)))
        fail(`${path}.amount`, `must be one of ${Object.keys(exports.CAMERA_AMOUNTS).join(", ")}`);
}
/** A screen box: four finite numbers, x and y zero or more, width and height above zero. Its fit inside the picture is checkPictures' job. */
function checkBox(b, path) {
    if (!Array.isArray(b) || b.length !== 4 || b.some((v) => typeof v !== "number" || !Number.isFinite(v)))
        fail(path, "must be [x, y, width, height] in the screenshot's pixels");
    const [x, y, w, h] = b;
    if (x < 0 || y < 0)
        fail(path, `starts outside the picture (x ${x}, y ${y}); x and y count from its top-left corner`);
    if (w <= 0 || h <= 0)
        fail(path, `has no size (width ${w}, height ${h}); both must be above zero`);
}
/**
 * A screen beat's focus list and blur boxes. Unlike other cues, a focus cue word must be in the beat's narration:
 * spacing a missed one evenly would send the camera to a control the narrator has not named yet.
 */
function checkScreen(sc, vo, path) {
    if (!Array.isArray(sc.focus) || sc.focus.length < 1 || sc.focus.length > exports.MAX_SCREEN_FOCUS)
        fail(`${path}.focus`, `needs 1 to ${exports.MAX_SCREEN_FOCUS} entries; split a longer flow across beats`);
    const said = (0, timeline_1.unspaced)(vo).split(/\s+/).map(timeline_1.norm).filter(Boolean);
    let prevWord = -1;
    sc.focus.forEach((f, i) => {
        const at = `${path}.focus[${i}]`;
        if (!isObj(f))
            fail(at, "must be an object such as { \"box\": [40, 20, 120, 48], \"cue\": { \"word\": \"back\" } }");
        for (const k of Object.keys(f))
            if (!["box", "cue", "mark", "move", "zoom", "label"].includes(k))
                fail(`${at}.${k}`, "is not a focus field; use box, cue, mark, move, zoom and label");
        checkBox(f.box, `${at}.box`);
        checkCue(f.cue, `${at}.cue`);
        // Matched as the timeline matches it, in any script; checkCue has already refused a word with no letter or digit.
        const want = (0, timeline_1.norm)(f.cue.word);
        const idx = said.flatMap((w, k) => (w.startsWith(want) ? [k] : []))[(f.cue.nth ?? 1) - 1];
        if (idx === undefined)
            fail(`${at}.cue.word`, `"${f.cue.word}"${f.cue.nth ? ` (occurrence ${f.cue.nth})` : ""} is not in this beat's vo; the camera moves on a word the narrator says`);
        // The camera folds the moves in list order, so a stop cued before the previous one would be skipped.
        if (idx < prevWord)
            fail(`${at}.cue.word`, `"${f.cue.word}" is said before the previous focus's cue word; list focus entries in the order the narrator says them`);
        prevWord = idx;
        if (f.mark !== undefined && !["ring", "tap", "none"].includes(f.mark))
            fail(`${at}.mark`, "must be ring, tap or none");
        if (f.move !== undefined && f.move !== "zoom" && f.move !== "scroll")
            fail(`${at}.move`, "must be zoom or scroll");
        if (f.zoom !== undefined && f.zoom !== "fit" && (typeof f.zoom !== "number" || !Number.isFinite(f.zoom) || f.zoom < 1 || f.zoom > 20))
            fail(`${at}.zoom`, 'must be "fit" or a number from 1 to 20 (times the starting size)');
        if (f.zoom !== undefined && f.move === "scroll")
            fail(`${at}.zoom`, "has no effect on a scroll, which keeps the current size; remove it");
        optStr(f.label, `${at}.label`);
    });
    if (sc.blur !== undefined) {
        if (!Array.isArray(sc.blur))
            fail(`${path}.blur`, "must be a list of [x, y, width, height] boxes");
        sc.blur.forEach((b, i) => checkBox(b, `${path}.blur[${i}]`));
    }
}
/** A code beat's lines and review, beyond the fields NEEDS checks: ops, line numbers, focus, size and the review's line. */
function checkCode(sc, path) {
    if (sc.code.length > exports.MAX_CODE_LINES)
        fail(`${path}.code`, `has ${sc.code.length} lines; keep a code beat to ${exports.MAX_CODE_LINES} or fewer and split a bigger change across beats`);
    sc.code.forEach((l, i) => {
        const at = `${path}.code[${i}]`;
        if (typeof l.text !== "string")
            fail(`${at}.text`, "must be a string (an empty one is a blank line)");
        if (/[\r\n]/.test(l.text))
            fail(`${at}.text`, "must be one line; give each line its own entry");
        for (const k of Object.keys(l))
            if (!["text", "op", "n", "focus"].includes(k))
                fail(`${at}.${k}`, "is not a code line field; use text, op, n and focus");
        if (l.op !== undefined && l.op !== "add" && l.op !== "del")
            fail(`${at}.op`, 'must be "add" or "del" (leave it out for an unchanged line)');
        if (l.n !== undefined && (typeof l.n !== "number" || !Number.isInteger(l.n) || l.n < 1))
            fail(`${at}.n`, "must be a whole line number, 1 or more");
        if (l.focus !== undefined && typeof l.focus !== "boolean")
            fail(`${at}.focus`, "must be true or false");
    });
    if (sc.focusCue != null && !sc.code.some((l) => l.focus))
        fail(`${path}.focusCue`, "needs at least one line with focus: true");
    const r = sc.review;
    if (r != null) {
        if (!/^[A-Za-z0-9]{1,3}$/.test(r.initials))
            fail(`${path}.review.initials`, 'must be 1 to 3 letters or digits, such as "JD"; reviewers show as initials only');
        if (r.line !== undefined) {
            const numbered = sc.code.some((l) => l.n !== undefined);
            const found = numbered ? sc.code.some((l) => l.n === r.line) : Number.isInteger(r.line) && r.line >= 1 && r.line <= sc.code.length;
            if (!found)
                fail(`${path}.review.line`, numbered ? `${r.line} is not the n of any line in code` : `must be a position from 1 to ${sc.code.length}`);
            const target = numbered ? sc.code.find((l) => l.n === r.line) : sc.code[r.line - 1];
            if (target?.op === "del")
                fail(`${path}.review.line`, "points at a removed line, which folds away; pin the comment to a line that stays");
        }
    }
}
/** Optional text: absent or null, or a string (an empty one renders as nothing). */
function optStr(v, path) { if (v != null && typeof v !== "string")
    fail(path, "must be a string"); }
/** An optional list of strings (card tags, html points): the renderers call .map and .length on it. null counts as unset. */
function optStrList(v, path) {
    if (v == null)
        return;
    if (!Array.isArray(v))
        fail(path, "must be a list of strings");
    v.forEach((x, i) => { if (typeof x !== "string")
        fail(`${path}[${i}]`, "must be a string"); });
}
/** Every `cue`, `…Cue` and html `cues` entry, at any depth: a word, and nth and offset when given. */
function checkCues(v, path) {
    if (Array.isArray(v)) {
        v.forEach((x, i) => checkCues(x, `${path}[${i}]`));
        return;
    }
    if (!isObj(v))
        return;
    for (const [k, x] of Object.entries(v)) {
        const p = `${path}.${k}`;
        if (k === "cues" && isObj(x)) {
            for (const [n, c] of Object.entries(x))
                checkCue(c, `${p}.${n}`);
            continue;
        }
        if (k === "cue" || k.endsWith("Cue")) {
            if (x != null)
                checkCue(x, p);
            continue;
        }
        checkCues(x, p);
    }
}
/** One cue: an object with a non-empty word, nth a whole number from 1, offset a finite number of seconds. */
function checkCue(c, path) {
    if (!isObj(c))
        fail(path, 'must be an object such as { "word": "save" }');
    str(c.word, `${path}.word`);
    if (!(0, timeline_1.norm)(c.word))
        fail(`${path}.word`, "needs a letter or digit to match a spoken word");
    if (c.nth !== undefined && (typeof c.nth !== "number" || !Number.isInteger(c.nth) || c.nth < 1))
        fail(`${path}.nth`, "must be a whole number, 1 or more");
    if (c.offset !== undefined && (typeof c.offset !== "number" || !Number.isFinite(c.offset)))
        fail(`${path}.offset`, "must be a number of seconds");
}
/** theme is optional; each key it has must be a known key with one of its listed values. */
function checkTheme(theme) {
    if (theme === undefined)
        return;
    if (!theme || typeof theme !== "object" || Array.isArray(theme))
        fail("theme", "must be an object such as { \"radius\": \"soft\" }");
    const choices = { ...Object.fromEntries(Object.entries(exports.SCALES).map(([k, v]) => [k, Object.keys(v)])), header: exports.HEADERS, backdrop: exports.BACKDROPS, transition: exports.TRANSITIONS, htmlStyle: exports.HTML_STYLES };
    for (const [k, v] of Object.entries(theme)) {
        if (k === "htmlStyle")
            continue; // a name or a file path; htmlStyleCss checks it once the spec's folder is known
        const allowed = Object.hasOwn(choices, k) ? choices[k] : undefined;
        if (!allowed)
            fail(`theme.${k}`, `is not a theme key; use ${Object.keys(choices).join(", ")}`);
        if (!allowed.includes(v))
            fail(`theme.${k}`, `must be one of ${allowed.join(", ")}`);
    }
}
/** voice is optional: a listed voice, and spellings that are all non-empty text. */
function checkVoice(voice) {
    if (voice === undefined)
        return;
    if (!isObj(voice))
        fail("voice", 'must be an object such as { "use": "kokoro" }');
    for (const k of Object.keys(voice))
        if (k !== "use" && k !== "say")
            fail(`voice.${k}`, "is not a voice key; use use, say");
    if (voice.use !== undefined && !exports.VOICES.includes(voice.use))
        fail("voice.use", `must be one of ${exports.VOICES.join(", ")}`);
    if (voice.say === undefined)
        return;
    if (!isObj(voice.say))
        fail("voice.say", 'must be an object such as { "Nguyen": "win" }');
    for (const [k, v] of Object.entries(voice.say)) {
        if (!k.trim() || /\s/.test(k))
            fail("voice.say", `"${k}" must be one written word`);
        str(v, `voice.say.${k}`);
    }
}
/** WCAG 2 contrast ratio of two #rrggbb colours, from 1 (same) to 21 (black on white). */
function contrast(a, b) {
    const lum = (hex) => {
        const [r, g, bl] = [1, 3, 5].map((i) => {
            const c = parseInt(hex.slice(i, i + 2), 16) / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}
/** Every text colour drawn on every fill, in the video or the deck: [text, fill]. */
const TEXT_PAIRS = [
    ["ink", "ground"], ["ink", "card"], ["muted", "ground"], ["muted", "card"], ["accent", "ground"], ["accent", "card"],
    ["highlight", "ground"], ["accent", "chip"], ["you", "card"], ["panelInk", "panel"], ["panelMuted", "panel"],
    // {accent} and `code` (ink, in the video) inside a card row's value.
    ["accent", "panel"], ["ink", "panel"],
    ["panelInk", "panelRule"], ["ground", "highlight"], ["ground", "accent"],
];
/** One warning per drawn pair under WCAG's 4.5:1 for text, naming both keys. */
function contrastWarnings(c) {
    return TEXT_PAIRS.flatMap(([text, fill]) => {
        const r = contrast(c[text], c[fill]);
        // Rounded down, so a failing 4.498 never prints as a passing-looking 4.50.
        return r < 4.5 ? [`brand.colors.${text} on brand.colors.${fill} is ${(Math.floor(r * 100) / 100).toFixed(2)}:1; text needs 4.5:1 or more.`] : [];
    });
}
/** A hook's cover: every key optional, each from its fixed set. */
function checkCover(c, at) {
    if (!c || typeof c !== "object" || Array.isArray(c))
        fail(at, 'must be an object such as { "style": "split" }');
    const { style, fill, flip, ...rest } = c;
    for (const k of Object.keys(rest))
        fail(`${at}.${k}`, "is not a cover key; use style, fill, flip");
    if (style !== undefined && !exports.COVER_STYLES.includes(style))
        fail(`${at}.style`, `must be one of ${exports.COVER_STYLES.join(", ")}`);
    if (fill !== undefined && fill !== "accent" && fill !== "ink")
        fail(`${at}.fill`, "must be accent or ink");
    if (flip !== undefined && typeof flip !== "boolean")
        fail(`${at}.flip`, "must be true or false");
}
/** Reads and checks short.json; every error names the field to fix. Pictures' contents are checked by checkPictures. */
function loadSpec(file) {
    const spec = JSON.parse((0, node_fs_1.readFileSync)(file, "utf8"));
    str(spec.title, "title");
    checkFormat(spec.format);
    const b = spec.brand;
    if (!b)
        fail("brand", "is required");
    str(b.name, "brand.name");
    str(b.logo, "brand.logo");
    for (const [k, v] of Object.entries(b.colors ?? {}))
        if (!HEX.test(String(v)))
            fail(`brand.colors.${k}`, "must be #rrggbb");
    const needed = ["ground", "card", "chip", "rule", "ink", "muted", "accent", "highlight", "you", "panel", "panelInk", "panelMuted", "panelRule"];
    for (const k of needed)
        if (!b.colors?.[k])
            fail(`brand.colors.${k}`, "is required");
    str(b.fonts?.sans, "brand.fonts.sans");
    str(b.fonts?.mono, "brand.fonts.mono");
    str(b.deckFonts?.head, "brand.deckFonts.head");
    str(b.deckFonts?.body, "brand.deckFonts.body");
    if (b.deckFonts.mono !== undefined)
        str(b.deckFonts.mono, "brand.deckFonts.mono");
    if (b.art !== undefined)
        (0, art_1.checkArt)(b.art, "brand.art", fail);
    checkTheme(spec.theme);
    checkVoice(spec.voice);
    if (!Array.isArray(spec.lines) || spec.lines.length === 0)
        fail("lines", "needs at least one line");
    const dir = (0, node_path_1.dirname)((0, node_path_1.resolve)(file));
    spec.lines.forEach((l, i) => {
        str(l.vo, `lines[${i}].vo`);
        if (!l.scene || !KINDS.has(l.scene.kind))
            fail(`lines[${i}].scene.kind`, `must be one of ${[...KINDS].join(", ")}`);
        if (l.scene.kind === "html")
            checkHtmlScene(l.scene, `lines[${i}].scene`);
        if (l.scene.kind === "hook" && l.scene.cover !== undefined)
            checkCover(l.scene.cover, `lines[${i}].scene.cover`);
        if (l.scene.kind === "hook" && l.scene.storyCover !== undefined) {
            const at = `lines[${i}].scene.storyCover`, sc = l.scene.storyCover;
            if (l.scene.cover !== undefined)
                fail(at, "replaces cover; set one or the other, not both");
            str(sc, at);
            if (!/\.json$/i.test(sc))
                fail(at, `must name a cover.json file, got "${sc}"`);
            const f = (0, node_path_1.resolve)(dir, sc);
            if (!(0, node_fs_1.existsSync)(f) || !(0, node_fs_1.statSync)(f).isFile())
                fail(at, `file not found: ${f} (paths are relative to short.json)`);
        }
        if (l.scene.kind === "clip") {
            const at = `lines[${i}].scene`;
            str(l.scene.src, `${at}.src`);
            if (!/\.mp4$/i.test(l.scene.src))
                fail(`${at}.src`, `must be an MP4 file, got "${l.scene.src}"`);
            const clip = (0, node_path_1.resolve)(dir, l.scene.src);
            if (!(0, node_fs_1.existsSync)(clip) || !(0, node_fs_1.statSync)(clip).isFile())
                fail(`${at}.src`, `file not found: ${clip} (paths are relative to short.json)`);
            str(l.scene.alt, `${at}.alt`);
            checkClip(l.scene, at);
        }
        if (l.scene.kind === "picture")
            checkCamera(l.scene.camera, `lines[${i}].scene.camera`);
        if (l.scene.kind === "image" || l.scene.kind === "picture" || l.scene.kind === "screen") {
            const at = `lines[${i}].scene`;
            str(l.scene.src, `${at}.src`);
            // Chromium and PowerPoint both render these; SVG and WebP behave inconsistently in PowerPoint.
            if (!/\.(png|jpe?g)$/i.test(l.scene.src))
                fail(`${at}.src`, `must be a PNG or JPEG file (.png, .jpg or .jpeg), got "${l.scene.src}"`);
            const picture = (0, node_path_1.resolve)(dir, l.scene.src);
            if (!(0, node_fs_1.existsSync)(picture) || !(0, node_fs_1.statSync)(picture).isFile())
                fail(`${at}.src`, `file not found: ${picture} (paths are relative to short.json)`);
            str(l.scene.alt, `${at}.alt`);
        }
        checkScene(l.scene, l.scene.kind, `lines[${i}].scene`);
        if (l.scene.kind === "code")
            checkCode(l.scene, `lines[${i}].scene`);
        if (l.scene.kind === "screen")
            checkScreen(l.scene, l.vo, `lines[${i}].scene`);
    });
    // The wash is the story cover's art, so it needs a hook that opens on one.
    if ((spec.theme?.wash ?? "none") !== "none" && !spec.lines.some((l) => l.scene.kind === "hook" && l.scene.storyCover !== undefined))
        fail("theme.wash", "needs a hook beat with storyCover: the wash is the story cover's art");
    const htmlCss = htmlStyleCss(spec, dir);
    return { spec, dir, logoPath: (0, node_path_1.resolve)(dir, b.logo), ...(htmlCss === undefined ? {} : { htmlCss }) };
}
/**
 * Decodes each image, picture and screen beat's picture in full, and checks a screen beat's boxes sit inside it, after loadSpec: a truncated download fails `check` naming its field
 * instead of failing mid-render, and a renamed WebP fails because the rule is a real PNG or JPEG, not the name.
 * Separate because decoding is async and loadSpec is not.
 */
async function checkPictures({ spec, dir }) {
    for (const [i, l] of spec.lines.entries()) {
        if (l.scene.kind !== "image" && l.scene.kind !== "picture" && l.scene.kind !== "screen")
            continue;
        const file = (0, node_path_1.resolve)(dir, l.scene.src), at = `lines[${i}].scene.src`;
        const unreadable = (e) => fail(at, `cannot be read as a picture (${e instanceof Error ? e.message.split("\n")[0] : e}); export it again as a PNG or JPEG, smaller if it is very large: ${file}`);
        const { format } = await (0, sharp_1.default)(file).metadata().catch(unreadable);
        if (format !== "png" && format !== "jpeg")
            fail(at, `is a ${format} picture named like a PNG or JPEG; convert it, renaming is not enough: ${file}`);
        // metadata() reads only the header; stats() decodes every pixel, as the renderers will.
        await (0, sharp_1.default)(file).stats().catch(unreadable);
        if (l.scene.kind !== "screen")
            continue;
        // Boxes are read off the file in an image viewer, so they are checked against the picture as that shows it: upright.
        const { width, height } = (await (0, sharp_1.default)(file).metadata()).autoOrient;
        const boxes = [...l.scene.focus.map((f, j) => [`focus[${j}].box`, f.box]), ...(l.scene.blur ?? []).map((b, j) => [`blur[${j}]`, b])];
        for (const [name, [x, y, w, h]] of boxes)
            if (x + w > width || y + h > height)
                fail(`lines[${i}].scene.${name}`, `[${x}, ${y}, ${w}, ${h}] runs outside the picture, which is ${width}×${height}; measure boxes in the screenshot's own pixels`);
    }
}
function runs(rich) {
    const out = [];
    const re = /\{([^}]*)\}|`([^`]*)`|([^{`]+)/g;
    for (const m of rich.matchAll(re)) {
        if (m[1] !== undefined)
            out.push({ text: m[1], accent: true, code: false });
        else if (m[2] !== undefined)
            out.push({ text: m[2], accent: false, code: true });
        else if (m[3] !== undefined)
            out.push({ text: m[3], accent: false, code: false });
    }
    return out;
}
const plain = (rich) => runs(rich).map((r) => r.text).join("");
exports.plain = plain;
