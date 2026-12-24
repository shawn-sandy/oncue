/**
 * short.json — the single source of truth for one explainer.
 * The storyboard, the deck, the voiceover script and the animated video all read it.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import sharp from "sharp";
import { checkArt, type Art } from "./art";
import { checkFragment, FragmentError, type Token } from "./html-fragment";
import { norm, unspaced } from "./timeline";

/** Word in the voiceover that triggers an element. Matched as a prefix, case- and punctuation-insensitive. */
export interface Cue {
  word: string;
  /** Which occurrence inside the line, 1-based (default 1). */
  nth?: number;
  /** Seconds after the word starts (default 0). */
  offset?: number;
}

export interface Colors {
  ground: string; card: string; chip: string; rule: string;
  ink: string; muted: string;
  /** Headline accent and kickers. */
  accent: string;
  /** Strings, numbers, spotlight glow. */
  highlight: string;
  /** The "you" speaker label. */
  you: string;
  /** Saved-result card. */
  panel: string; panelInk: string; panelMuted: string; panelRule: string;
}

export interface Brand {
  name: string;
  /** Path to a square PNG, relative to short.json. */
  logo: string;
  colors: Colors;
  /** @fontsource package names used by the video, e.g. "plus-jakarta-sans". */
  fonts: { sans: string; mono: string };
  /** Fonts written into the .pptx (rendered by the viewer's PowerPoint). mono defaults to Courier New. */
  deckFonts: { head: string; body: string; mono?: string };
  /** The project's art direction for generated pictures (art.ts); read by the skills through the `art` command, never drawn. */
  art?: Art;
}

/**
 * Each theme value and what it sets. radius, type, density and background are multipliers on the design px: radius
 * on card corners, type on font sizes, density on gaps and paddings, background on the glow's opacity. wash is the
 * opacity of the story cover's art laid into the ground behind every beat (it needs a hook with storyCover). stroke is the
 * card border and panel rule width in px, and weight the heading font weight. DEFAULTS is the look of a spec that
 * leaves a key out: flat, hairline, soft corners and semibold headings.
 */
export const SCALES = {
  radius: { sharp: 0.2, soft: 0.55, round: 1 },
  type: { small: 0.9, regular: 1, large: 1.1 },
  density: { compact: 0.75, regular: 1, airy: 1.3 },
  background: { glow: 1, subtle: 0.4, flat: 0 },
  stroke: { bold: { border: 2, rule: 3 }, hairline: { border: 1, rule: 2 } },
  weight: { heavy: 800, semibold: 600 },
  /** The story cover's art, washed into the ground behind every card: its opacity over the ground colour. */
  wash: { none: 0, faint: 0.07, light: 0.12 },
} as const;
/** The value each unset theme key takes. */
export const DEFAULTS = {
  radius: "soft", type: "regular", density: "regular", background: "flat", stroke: "hairline", weight: "semibold", wash: "none", header: "brand", backdrop: "none", transition: "fade",
} as const;
/** What content scenes show above the kicker: logo and name, logo only, or nothing. */
export const HEADERS = ["brand", "logo", "none"] as const;
export type Header = (typeof HEADERS)[number];
/** The video's backdrop layer: none, a Three.js particle space the camera moves through on each scene start and that pulses on each cue, calm: the same with fewer particles and a slower camera for long landscape videos, or drift: a sparse field of soft points turning slowly behind fixed cards, with no camera travel, pulse or tilt. Video only. */
export const BACKDROPS = ["none", "space", "calm", "drift"] as const;
export type Backdrop = (typeof BACKDROPS)[number];
/** How one scene hands over to the next: fade (lift and cross-fade), or blur: the outgoing scene pushes through the lens and the next one pulls into focus, with the backdrop defocusing in step, or 3d: each scene swings in on a hinge in depth and its cards tip up into place. Video only. */
export const TRANSITIONS = ["fade", "blur", "3d"] as const;
export type Transition = (typeof TRANSITIONS)[number];
/**
 * Built-in style kits for html beats, in engine/styles/<name>.css. A kit styles the shared st-* classes (st-frame,
 * st-head, st-kicker, st-title, st-hi, st-list, st-item, st-num, st-icon, st-label, st-desc) in both layouts.
 * theme.htmlStyle picks one by name, or names a .css file beside short.json that styles the same classes.
 */
export const HTML_STYLES = ["basic", "organic", "indie", "neon", "corporate"] as const;
const STYLES_DIR = resolve(__dirname, "..", "styles");

/** Optional look for the whole short; every unset key takes its value from DEFAULTS. */
export type Theme = { [K in keyof typeof SCALES]?: keyof (typeof SCALES)[K] } & { header?: Header; backdrop?: Backdrop; transition?: Transition; htmlStyle?: string };

/** A spec's theme as the renderers use it: multipliers, border and rule widths, heading weight, and the header. */
export interface Look {
  radius: number; type: number; density: number; background: number; wash: number;
  stroke: { border: number; rule: number }; weight: number; header: Header; backdrop: Backdrop; transition: Transition;
}
export function look(spec: Spec): Look {
  const t = spec.theme ?? {};
  return {
    radius: SCALES.radius[t.radius ?? DEFAULTS.radius], type: SCALES.type[t.type ?? DEFAULTS.type],
    density: SCALES.density[t.density ?? DEFAULTS.density], background: SCALES.background[t.background ?? DEFAULTS.background],
    wash: SCALES.wash[t.wash ?? DEFAULTS.wash],
    stroke: SCALES.stroke[t.stroke ?? DEFAULTS.stroke], weight: SCALES.weight[t.weight ?? DEFAULTS.weight],
    header: t.header ?? DEFAULTS.header, backdrop: t.backdrop ?? DEFAULTS.backdrop, transition: t.transition ?? DEFAULTS.transition,
  };
}

/** Text may mark an accent span with {braces} and inline code with `backticks`. */
export type Rich = string;

/** The hook poster's look, picked per video so no two videos share a cover: its composition (style), its fill, and flip to mirror it. */
export const COVER_STYLES = ["poster", "blueprint", "burst", "split", "orbit"] as const;
export type CoverStyle = (typeof COVER_STYLES)[number];
export interface Cover { style?: CoverStyle; fill?: "accent" | "ink"; flip?: boolean }
/**
 * The first beat. `cover` restyles the built-in poster; `storyCover` names a cover.json (relative to short.json) whose
 * art, subject, kicker and motion take the poster's place, so the video opens on the story's own cover. Not both.
 */
export interface HookScene { kind: "hook"; headline: Rich; headlineCue?: Cue; sub?: Rich; subCue?: Cue; cover?: Cover; storyCover?: string }
export interface ListScene { kind: "list"; kicker: string; title: Rich; items: { icon: string; title: string; desc?: Rich; cue?: Cue }[] }
export interface CardScene {
  kind: "card"; kicker: string; title: Rich;
  card: { title: string; cue?: Cue; meta?: string; metaCue?: Cue; rows: { label: string; value: Rich; cue?: Cue }[]; tags?: string[]; tagsCue?: Cue };
}
export interface ChatScene { kind: "chat"; kicker: string; title: Rich; turns: { from: "you" | "app"; text: string; cue?: Cue }[] }
export interface StepsScene { kind: "steps"; kicker: string; title: Rich; steps: { title: string; desc?: Rich; cue?: Cue }[]; result?: { text: string; cue?: Cue } }
export interface GridScene { kind: "grid"; kicker: string; title: Rich; tiles: { icon: string; label: string; cue?: Cue }[] }
export interface MediaScene { kind: "media"; kicker: string; title: Rich; mediaCue?: Cue; moments: { time: string; label: string; cue?: Cue }[] }
/** A picture (PNG or JPEG, path relative to short.json) framed under the title (beside it in the landscape layout), letterboxed on the card colour. */
export interface ImageScene { kind: "image"; kicker: string; title: Rich; src: string; alt: string; imageCue?: Cue; caption?: Rich; captionCue?: Cue }
/** A rectangle on a screenshot, in the picture's own pixels: [x, y, width, height] from its top-left corner. */
export type ScreenBox = [number, number, number, number];
/**
 * One stop of a screen beat's camera. On cue's word the camera goes to box: move "zoom" (the default) pushes in until
 * the box spans half the area (zoom "fit", the default) or to zoom times the starting size; "scroll" keeps the
 * size and slides the picture up or down, like a page scrolling. mark draws a ring round the box once the camera
 * settles (the default), a ring and a tap ripple, or nothing. label is the control's name, for the deck's notes.
 */
export interface ScreenFocus { box: ScreenBox; cue: Cue; mark?: "ring" | "tap" | "none"; move?: "zoom" | "scroll"; zoom?: "fit" | number; label?: string }
/**
 * A real screenshot of an app (PNG or JPEG, path relative to short.json) under the title. It starts whole, at the
 * area's width, then goes to each focus on its cue word. blur boxes are blurred when the engine copies the picture,
 * so no output ever holds the pixels under them. The frame around the picture is clear, so theme.wash shows.
 */
export interface ScreenScene { kind: "screen"; kicker: string; title: Rich; src: string; alt: string; screenCue?: Cue; focus: ScreenFocus[]; blur?: ScreenBox[]; caption?: Rich; captionCue?: Cue }
export const MAX_SCREEN_FOCUS = 6;
/** How the camera moves across a picture beat: push in, pull out, pan left or right, tilt up or down, or hold still. */
export const CAMERA_MOVES = ["in", "out", "left", "right", "up", "down", "still"] as const;
export type CameraMove = (typeof CAMERA_MOVES)[number];
/** How far the camera travels: subtle (6% zoom), medium (12%, the default) or strong (20%). */
export const CAMERA_AMOUNTS = { subtle: 0.06, medium: 0.12, strong: 0.2 } as const;
export type CameraAmount = keyof typeof CAMERA_AMOUNTS;
/** The camera on a picture beat: the move runs from the beat's start (or from cue's word) to its end. */
export interface Camera { move?: CameraMove; amount?: CameraAmount; cue?: Cue }
/**
 * An illustrated beat: one picture (PNG or JPEG, path relative to short.json) fills the frame edge to edge and the
 * camera moves across it. An optional title and caption sit low on the picture over a dark scrim, each on its cue.
 * kicker and title also head the deck slide.
 */
export interface PictureScene { kind: "picture"; src: string; alt: string; camera?: Camera; kicker?: string; title?: Rich; titleCue?: Cue; caption?: Rich; captionCue?: Cue }
/**
 * One line of a code beat. op "add" types itself in on the code cue, "del" is struck through and folds away, and a
 * line with no op is context that stays put. n is its line number in the file, shown in the gutter. focus puts the
 * spotlight on it at focusCue and dims the other lines.
 */
export interface CodeLine { text: string; op?: "add" | "del"; n?: number; focus?: boolean }
/** A review comment pinned to a code line: the reviewer as initials only (never a name or a face), the comment paraphrased. line is a gutter number (n) or, when no line has one, a 1-based position. */
export interface CodeReview { initials: string; text: string; line?: number; cue?: Cue }
/**
 * Code in an editor card that types itself out: a diff when lines carry ops (removed lines fold away, added ones type in
 * over them), or the whole snippet typed in when none do. file names the editor tab and picks the highlighting, unless
 * lang does. Keep it short: at most MAX_CODE_LINES lines; a bigger change is several beats.
 */
export interface CodeScene { kind: "code"; kicker: string; title: Rich; file: string; lang?: string; code: CodeLine[]; codeCue?: Cue; focusCue?: Cue; review?: CodeReview; caption?: Rich; captionCue?: Cue }
export const MAX_CODE_LINES = 16;
/** A card shown over a clip. */
export interface ClipCard { icon?: string; title: string; desc?: Rich; cue?: Cue }
/**
 * A local MP4 that fills the frame, cropped, from the beat's start (or startCue's word) and then holds its last frame;
 * its sound is ignored. A title, caption, and either cards or custom html sit on top, over a shade unless shade is false.
 */
export interface ClipScene { kind: "clip"; src: string; alt: string; startCue?: Cue; shade?: boolean; kicker?: string; title?: Rich; titleCue?: Cue; caption?: Rich; captionCue?: Cue; cards?: ClipCard[]; html?: string; css?: string; cues?: Record<string, Cue>; points?: string[] }
/** The most cards that fit over a clip. */
export const MAX_CLIP_CARDS = 4;
export interface CtaScene { kind: "cta"; headline: Rich; sub?: Rich; subCue?: Cue; pill?: { icon: string; text: string; cue?: Cue }; follow?: Rich; followCue?: Cue }

/**
 * A hand-designed beat: `html` is a fragment (and `css` its styles) drawn full-bleed on the stage, so the model can lay
 * the beat out freely. Elements animate with data-fx / data-cue / data-delay / data-dur / data-spot, each data-cue naming
 * an entry of `cues`. `{{icon:FiName}}` expands to an inline Feather icon. `kicker`, `title` and `points` are for the deck.
 */
export interface HtmlScene { kind: "html"; kicker: string; title: Rich; html: string; css?: string; cues?: Record<string, Cue>; points?: string[] }

export type Scene = HookScene | ListScene | CardScene | ChatScene | StepsScene | GridScene | MediaScene | ImageScene | PictureScene | ScreenScene | CodeScene | HtmlScene | ClipScene | CtaScene;
export type SceneKind = Scene["kind"];

export interface Line {
  /** Exactly what the narrator says for this beat. */
  vo: string;
  /** What the viewer sees and how it moves (a production note, not rendered). */
  motion?: string;
  scene: Scene;
}

export interface Format { width: number; height: number }

/** Who reads the script: the free voice on this computer, the paid ElevenLabs voices, or the person's own recording. */
export const VOICES = ["kokoro", "elevenlabs", "recording"] as const;
export interface Voice {
  /** The person's saved answer to "which voice?". Unset means nobody has chosen yet, so the voiceover skill asks. */
  use?: (typeof VOICES)[number];
  /** Spellings only the free voice reads, by the written word: { "Nguyen": "win" }. Never drawn, so viewers never see them. */
  say?: Record<string, string>;
}

export interface Spec {
  title: string;
  /**
   * Output size in px: 1080×1920 for Shorts, Reels and TikTok, 1920×1080 for YouTube, or any custom size.
   * Wider than tall uses the landscape layout; anything else the portrait one. See checkFormat for limits.
   */
  format: Format;
  brand: Brand;
  /** Corners, type size, spacing, background and header, for the video and the deck alike. */
  theme?: Theme;
  /** The saved voice choice; read by the voiceover skill, not drawn by either renderer. */
  voice?: Voice;
  lines: Line[];
}

/** htmlCss is the html beats' style kit, read and checked by loadSpec; absent when the spec has no html beat and sets no htmlStyle. */
export interface LoadedSpec { spec: Spec; dir: string; logoPath: string; htmlCss?: string }

const KINDS: ReadonlySet<string> = new Set<SceneKind>(["hook", "list", "card", "chat", "steps", "grid", "media", "image", "picture", "screen", "code", "html", "clip", "cta"]);
const HEX = /^#[0-9a-fA-F]{6}$/;

function fail(path: string, msg: string): never { throw new Error(`short.json ${path}: ${msg}`); }
function str(v: unknown, path: string): asserts v is string { if (typeof v !== "string" || !v.trim()) fail(path, "must be a non-empty string"); }

/** Sizes the H.264 encoder (yuv420p needs even sides) and both layouts can handle. */
export function checkFormat(format: unknown): asserts format is Format {
  const f = format as Partial<Record<keyof Format, unknown>> | null | undefined;
  if (!f || typeof f !== "object") fail("format", "needs width and height");
  for (const k of ["width", "height"] as const) {
    const v = f[k];
    if (typeof v !== "number" || !Number.isInteger(v)) fail(`format.${k}`, "must be a whole number of pixels");
    if (v < 320 || v > 4096) fail(`format.${k}`, `must be between 320 and 4096 (got ${v})`);
    if (v % 2) fail(`format.${k}`, `must be even, which H.264 video needs (got ${v})`);
  }
  const { width, height } = f as Format;
  if (Math.max(width, height) / Math.min(width, height) > 2.4) fail("format", `the long side may be at most 2.4× the short side (got ${width}×${height})`);
}

/** Which layout a format uses and its design canvas: the short side is always 1080 design px, scaled to the frame. */
export interface Stage { wide: boolean; width: number; height: number; scale: number }
export function stageFor(format: Format): Stage {
  const wide = format.width > format.height;
  const scale = Math.min(format.width, format.height) / 1080;
  return { wide, width: format.width / scale, height: format.height / scale, scale };
}

/**
 * How each scene kind is arranged in the landscape layout. Content scenes: "side" puts the kicker and
 * title in a column beside the body, "top" puts them above a body laid out across the width.
 * hook and cta: "stack" puts the logo above the headline, "side" beside it. The video and the deck both read this.
 */
export type Arrangement = "side" | "top" | "stack";
export const WIDE: { [K in SceneKind]: K extends "hook" | "cta" ? "stack" | "side" : "side" | "top" } = {
  hook: "stack", list: "side", card: "side", chat: "side", steps: "side", grid: "top", media: "top", image: "side", picture: "top", screen: "top", code: "side", html: "side", clip: "top", cta: "stack",
};

const CSS_BANNED = /@import|@keyframes|image-set|file:|\bsrc\s*\(|\b(?:animation|transition)(?:-[a-z]+)?\s*:|\b(?:https?:)?\/\/[\w-]+\.|expression\s*\(|url\(\s*(?!['"]?(?:data:|#))/i;

const FX_NAMES: ReadonlySet<string> = new Set(["up", "pop", "left", "right", "fade", "drawY", "drawX", "type", "draw", "write", "pulse"]);

/** True when css's braces balance and never close early, ignoring any inside strings and comments; so it cannot leave its wrapper. */
function cssBalanced(css: string): boolean {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/"[^"\n]*"|'[^'\n]*'/g, '""');
  if (/\/\*|["']/.test(bare.replace(/""/g, ""))) return false; // an unterminated comment or string would swallow what follows
  let depth = 0;
  for (const ch of bare) { if (ch === "{") depth++; else if (ch === "}" && --depth < 0) return false; }
  return depth === 0;
}

/** An inline style="…" is CSS too: no url(), transitions or animation. "&" and "\" are refused because the browser
 * decodes character references (&#117;rl( is url()) and CSS escapes (\75rl() before this check could see them. */
function inlineStyleProblem(v: string): string | undefined {
  return v.includes("\\") || v.includes("&") || CSS_BANNED.test(v)
    ? "an inline style may not use a backslash or &, url() other than data:, transition, animation or remote URLs"
    : undefined;
}

/** True for a scene that draws the spec's own html: an html beat, or a clip beat with html on top. */
export const hasMarkup = (s: Scene): boolean => s.kind === "html" || (s.kind === "clip" && s.html !== undefined);

/** Parses an html beat's markup against the allowlist (see html-fragment.ts); the renderer writes out these same tokens. */
export function htmlBeatTokens(html: string, at: string): Token[] {
  try {
    return checkFragment(html, { style: inlineStyleProblem });
  } catch (e) {
    if (e instanceof FragmentError) fail(`${at}.html`, `${e.message}. Use plain layout, text, table and SVG markup; put styles in css and animate with data-fx`);
    throw e;
  }
}

/** css goes into a <style> element nested under an html beat's wrapper; at names the field to fix. */
function checkCss(css: string, at: string): void {
  // No "<" at all: "</style>" would end the element and let the rest run as markup.
  // No backslash either: CSS decodes escapes (\75rl( is url(), so no pattern here could see through them.
  if (css.includes("\\")) fail(at, "may not contain a backslash (CSS escapes would hide banned rules from check)");
  if (!cssBalanced(css)) fail(at, "must have balanced braces and no unterminated comment or string, so it stays inside this beat");
  if (css.includes("<")) fail(at, 'may not contain "<" (it could close the style element)');
  if (CSS_BANNED.test(css)) fail(at, "may not use @import, @keyframes, animation, transition, image-set(), remote URLs or url() other than data: URIs; motion comes from data-fx");
}

/**
 * The html beats' style kit: theme.htmlStyle's built-in or a .css file relative to short.json, checked like a beat's
 * css. basic when unset. Undefined when nothing would use it: no html beat and no htmlStyle.
 */
function htmlStyleCss(spec: Spec, dir: string): string | undefined {
  const v = spec.theme?.htmlStyle;
  if (v === undefined && !spec.lines.some((l) => hasMarkup(l.scene))) return undefined;
  if (v !== undefined && (typeof v !== "string" || !v.trim())) fail("theme.htmlStyle", "must be a style name or a .css file path");
  const name = v ?? "basic";
  const custom = /\.css$/i.test(name);
  if (!custom && !(HTML_STYLES as readonly string[]).includes(name)) fail("theme.htmlStyle", `must be one of ${HTML_STYLES.join(", ")}, or a .css file beside short.json`);
  const file = custom ? resolve(dir, name) : join(STYLES_DIR, `${name}.css`);
  if (!existsSync(file) || !statSync(file).isFile()) fail("theme.htmlStyle", `file not found: ${file} (paths are relative to short.json)`);
  const css = readFileSync(file, "utf8");
  checkCss(css, "theme.htmlStyle");
  return css;
}

function checkHtmlScene(sc: HtmlScene, at: string): void {
  str(sc.kicker, `${at}.kicker`); str(sc.title, `${at}.title`); str(sc.html, `${at}.html`);
  checkMarkup(sc, at);
}

/** The markup, css, cues and points an html beat or a clip's html overlay carries. */
function checkMarkup(sc: { html: string; css?: string; cues?: Record<string, Cue>; points?: string[] }, at: string): void {
  optStrList(sc.points, `${at}.points`);
  if (sc.cues != null && !isObj(sc.cues)) fail(`${at}.cues`, "must be an object of named cues");
  const tokens = htmlBeatTokens(sc.html, at);
  if (sc.css !== undefined) {
    if (typeof sc.css !== "string") fail(`${at}.css`, "must be a string");
    checkCss(sc.css, `${at}.css`);
  }
  const cues = sc.cues ?? {};
  for (const t of tokens) {
    if (t.type !== "start") continue;
    for (const { name, value } of t.attrs) {
      if (name === "data-fx" && !FX_NAMES.has(value)) fail(`${at}.html`, `data-fx "${value}" must be one of ${[...FX_NAMES].join(", ")}`);
      if ((name === "data-delay" || name === "data-dur") && (value.trim() === "" || !Number.isFinite(Number(value)) || Number(value) < 0)) {
        fail(`${at}.html`, `${name} "${value}" must be a number of seconds, zero or more`);
      }
      if (name === "data-cue" && value !== "start" && value !== "line" && !Object.hasOwn(cues, value)) fail(`${at}.html`, `data-cue "${value}" has no entry in cues`);
    }
  }
  for (const k of Object.keys(cues)) if (k === "start" || k === "line") fail(`${at}.cues.${k}`, "is a reserved cue name");
}

/** A clip beat's own rules; its file is checked by checkClips. */
function checkClip(sc: ClipScene, at: string): void {
  if (sc.shade !== undefined && typeof sc.shade !== "boolean") fail(`${at}.shade`, "must be true or false");
  if ((sc.cards?.length ?? 0) > MAX_CLIP_CARDS) fail(`${at}.cards`, `takes at most ${MAX_CLIP_CARDS} cards`);
  if (sc.html === undefined) {
    if (sc.css !== undefined || sc.cues !== undefined) fail(`${at}.html`, "is required when css or cues is set");
    return;
  }
  str(sc.html, `${at}.html`);
  if (sc.cards !== undefined) fail(`${at}.cards`, "replaces html; set one or the other, not both");
  for (const k of Object.keys(sc.cues ?? {})) if (/^(clip|title|caption|card\d+)$/.test(k)) fail(`${at}.cues.${k}`, "is a reserved cue name");
  checkMarkup(sc as ClipScene & { html: string }, at);
}

/**
 * The fields each built-in kind draws, so `check` refuses what `deck`, `stills` and `video` would crash on.
 * text: required strings. opt: optional text, a string when set. list: the required array, the strings each entry
 * needs, its optional text, and whether it may be empty (2.15.1 rendered an empty list for every kind but steps).
 * part: an optional object and its strings. null counts as unset, as 2.15.1 rendered it. image's src and alt are
 * checked with its file in loadSpec.
 */
type Needs = { text: string[]; opt?: string[]; list?: { at: string; text: string[]; opt?: string[]; nonEmpty?: true }; part?: [string, string[]] };
const NEEDS: Partial<Record<SceneKind, Needs>> = {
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
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** The value at a dotted path such as "card.rows", or undefined when a step is missing. */
const at = (o: Record<string, unknown>, path: string): unknown => path.split(".").reduce<unknown>((v, k) => (isObj(v) ? v[k] : undefined), o);

/** Checks one scene's required fields (by NEEDS) and every cue in it; path is "lines[i].scene". */
function checkScene(sc: Record<string, unknown>, kind: SceneKind, path: string): void {
  const needs = NEEDS[kind];
  if (needs) {
    for (const f of needs.text) {
      const parent = f.includes(".") ? f.slice(0, f.lastIndexOf(".")) : undefined;
      if (parent && !isObj(at(sc, parent))) fail(`${path}.${parent}`, "is required");
      str(at(sc, f), `${path}.${f}`);
    }
    for (const f of needs.opt ?? []) optStr(at(sc, f), `${path}.${f}`);
    if (needs.list) {
      const { at: f, text, opt = [], nonEmpty } = needs.list;
      const items = at(sc, f);
      if (items === undefined && kind === "clip") return checkCues(sc, path);
      if (!Array.isArray(items)) fail(`${path}.${f}`, "must be a list");
      if (nonEmpty && items.length === 0) fail(`${path}.${f}`, "needs at least one entry");
      items.forEach((it: unknown, i) => {
        if (!isObj(it)) fail(`${path}.${f}[${i}]`, "must be an object");
        for (const k of text) str(it[k], `${path}.${f}[${i}].${k}`);
        for (const k of opt) optStr(it[k], `${path}.${f}[${i}].${k}`);
        if (kind === "chat" && it.from !== "you" && it.from !== "app") fail(`${path}.${f}[${i}].from`, 'must be "you" or "app"');
      });
    }
    if (needs.part && sc[needs.part[0]] != null) {
      const [f, fields] = needs.part;
      const part = sc[f];
      if (!isObj(part)) fail(`${path}.${f}`, "must be an object");
      for (const k of fields) str(part[k], `${path}.${f}.${k}`);
    }
  }
  if (kind === "card") optStrList(at(sc, "card.tags"), `${path}.card.tags`);
  checkCues(sc, path);
}

/** A picture beat's camera: absent, or an object whose move and amount are known names (its cue is checked with the rest). */
function checkCamera(c: unknown, path: string): void {
  if (c == null) return;
  if (!isObj(c)) fail(path, 'must be an object such as { "move": "in" }');
  for (const k of Object.keys(c)) if (k !== "move" && k !== "amount" && k !== "cue") fail(`${path}.${k}`, "is not a camera setting; use move, amount and cue");
  if (c.move !== undefined && !(CAMERA_MOVES as readonly unknown[]).includes(c.move)) fail(`${path}.move`, `must be one of ${CAMERA_MOVES.join(", ")}`);
  if (c.amount !== undefined && !Object.keys(CAMERA_AMOUNTS).includes(String(c.amount))) fail(`${path}.amount`, `must be one of ${Object.keys(CAMERA_AMOUNTS).join(", ")}`);
}

/** A screen box: four finite numbers, x and y zero or more, width and height above zero. Its fit inside the picture is checkPictures' job. */
function checkBox(b: unknown, path: string): void {
  if (!Array.isArray(b) || b.length !== 4 || b.some((v) => typeof v !== "number" || !Number.isFinite(v))) fail(path, "must be [x, y, width, height] in the screenshot's pixels");
  const [x, y, w, h] = b as ScreenBox;
  if (x < 0 || y < 0) fail(path, `starts outside the picture (x ${x}, y ${y}); x and y count from its top-left corner`);
  if (w <= 0 || h <= 0) fail(path, `has no size (width ${w}, height ${h}); both must be above zero`);
}

/**
 * A screen beat's focus list and blur boxes. Unlike other cues, a focus cue word must be in the beat's narration:
 * spacing a missed one evenly would send the camera to a control the narrator has not named yet.
 */
function checkScreen(sc: ScreenScene, vo: string, path: string): void {
  if (!Array.isArray(sc.focus) || sc.focus.length < 1 || sc.focus.length > MAX_SCREEN_FOCUS) fail(`${path}.focus`, `needs 1 to ${MAX_SCREEN_FOCUS} entries; split a longer flow across beats`);
  const said = unspaced(vo).split(/\s+/).map(norm).filter(Boolean);
  let prevWord = -1;
  sc.focus.forEach((f, i) => {
    const at = `${path}.focus[${i}]`;
    if (!isObj(f)) fail(at, "must be an object such as { \"box\": [40, 20, 120, 48], \"cue\": { \"word\": \"back\" } }");
    for (const k of Object.keys(f)) if (!["box", "cue", "mark", "move", "zoom", "label"].includes(k)) fail(`${at}.${k}`, "is not a focus field; use box, cue, mark, move, zoom and label");
    checkBox(f.box, `${at}.box`);
    checkCue(f.cue, `${at}.cue`);
    // Matched as the timeline matches it, in any script; checkCue has already refused a word with no letter or digit.
    const want = norm(f.cue.word);
    const idx = said.flatMap((w, k) => (w.startsWith(want) ? [k] : []))[(f.cue.nth ?? 1) - 1];
    if (idx === undefined) fail(`${at}.cue.word`, `"${f.cue.word}"${f.cue.nth ? ` (occurrence ${f.cue.nth})` : ""} is not in this beat's vo; the camera moves on a word the narrator says`);
    // The camera folds the moves in list order, so a stop cued before the previous one would be skipped.
    if (idx < prevWord) fail(`${at}.cue.word`, `"${f.cue.word}" is said before the previous focus's cue word; list focus entries in the order the narrator says them`);
    prevWord = idx;
    if (f.mark !== undefined && !["ring", "tap", "none"].includes(f.mark)) fail(`${at}.mark`, "must be ring, tap or none");
    if (f.move !== undefined && f.move !== "zoom" && f.move !== "scroll") fail(`${at}.move`, "must be zoom or scroll");
    if (f.zoom !== undefined && f.zoom !== "fit" && (typeof f.zoom !== "number" || !Number.isFinite(f.zoom) || f.zoom < 1 || f.zoom > 20)) fail(`${at}.zoom`, 'must be "fit" or a number from 1 to 20 (times the starting size)');
    if (f.zoom !== undefined && f.move === "scroll") fail(`${at}.zoom`, "has no effect on a scroll, which keeps the current size; remove it");
    optStr(f.label, `${at}.label`);
  });
  if (sc.blur !== undefined) {
    if (!Array.isArray(sc.blur)) fail(`${path}.blur`, "must be a list of [x, y, width, height] boxes");
    sc.blur.forEach((b, i) => checkBox(b, `${path}.blur[${i}]`));
  }
}

/** A code beat's lines and review, beyond the fields NEEDS checks: ops, line numbers, focus, size and the review's line. */
function checkCode(sc: CodeScene, path: string): void {
  if (sc.code.length > MAX_CODE_LINES) fail(`${path}.code`, `has ${sc.code.length} lines; keep a code beat to ${MAX_CODE_LINES} or fewer and split a bigger change across beats`);
  sc.code.forEach((l, i) => {
    const at = `${path}.code[${i}]`;
    if (typeof l.text !== "string") fail(`${at}.text`, "must be a string (an empty one is a blank line)");
    if (/[\r\n]/.test(l.text)) fail(`${at}.text`, "must be one line; give each line its own entry");
    for (const k of Object.keys(l)) if (!["text", "op", "n", "focus"].includes(k)) fail(`${at}.${k}`, "is not a code line field; use text, op, n and focus");
    if (l.op !== undefined && l.op !== "add" && l.op !== "del") fail(`${at}.op`, 'must be "add" or "del" (leave it out for an unchanged line)');
    if (l.n !== undefined && (typeof l.n !== "number" || !Number.isInteger(l.n) || l.n < 1)) fail(`${at}.n`, "must be a whole line number, 1 or more");
    if (l.focus !== undefined && typeof l.focus !== "boolean") fail(`${at}.focus`, "must be true or false");
  });
  if (sc.focusCue != null && !sc.code.some((l) => l.focus)) fail(`${path}.focusCue`, "needs at least one line with focus: true");
  const r = sc.review;
  if (r != null) {
    if (!/^[A-Za-z0-9]{1,3}$/.test(r.initials)) fail(`${path}.review.initials`, 'must be 1 to 3 letters or digits, such as "JD"; reviewers show as initials only');
    if (r.line !== undefined) {
      const numbered = sc.code.some((l) => l.n !== undefined);
      const found = numbered ? sc.code.some((l) => l.n === r.line) : Number.isInteger(r.line) && r.line >= 1 && r.line <= sc.code.length;
      if (!found) fail(`${path}.review.line`, numbered ? `${r.line} is not the n of any line in code` : `must be a position from 1 to ${sc.code.length}`);
      const target = numbered ? sc.code.find((l) => l.n === r.line) : sc.code[r.line - 1];
      if (target?.op === "del") fail(`${path}.review.line`, "points at a removed line, which folds away; pin the comment to a line that stays");
    }
  }
}

/** Optional text: absent or null, or a string (an empty one renders as nothing). */
function optStr(v: unknown, path: string): void { if (v != null && typeof v !== "string") fail(path, "must be a string"); }
/** An optional list of strings (card tags, html points): the renderers call .map and .length on it. null counts as unset. */
function optStrList(v: unknown, path: string): void {
  if (v == null) return;
  if (!Array.isArray(v)) fail(path, "must be a list of strings");
  v.forEach((x: unknown, i) => { if (typeof x !== "string") fail(`${path}[${i}]`, "must be a string"); });
}

/** Every `cue`, `…Cue` and html `cues` entry, at any depth: a word, and nth and offset when given. */
function checkCues(v: unknown, path: string): void {
  if (Array.isArray(v)) { v.forEach((x, i) => checkCues(x, `${path}[${i}]`)); return; }
  if (!isObj(v)) return;
  for (const [k, x] of Object.entries(v)) {
    const p = `${path}.${k}`;
    if (k === "cues" && isObj(x)) { for (const [n, c] of Object.entries(x)) checkCue(c, `${p}.${n}`); continue; }
    if (k === "cue" || k.endsWith("Cue")) { if (x != null) checkCue(x, p); continue; }
    checkCues(x, p);
  }
}
/** One cue: an object with a non-empty word, nth a whole number from 1, offset a finite number of seconds. */
function checkCue(c: unknown, path: string): void {
  if (!isObj(c)) fail(path, 'must be an object such as { "word": "save" }');
  str(c.word, `${path}.word`);
  if (!norm(c.word as string)) fail(`${path}.word`, "needs a letter or digit to match a spoken word");
  if (c.nth !== undefined && (typeof c.nth !== "number" || !Number.isInteger(c.nth) || c.nth < 1)) fail(`${path}.nth`, "must be a whole number, 1 or more");
  if (c.offset !== undefined && (typeof c.offset !== "number" || !Number.isFinite(c.offset))) fail(`${path}.offset`, "must be a number of seconds");
}

/** theme is optional; each key it has must be a known key with one of its listed values. */
function checkTheme(theme: unknown): void {
  if (theme === undefined) return;
  if (!theme || typeof theme !== "object" || Array.isArray(theme)) fail("theme", "must be an object such as { \"radius\": \"soft\" }");
  const choices: Record<string, readonly string[]> = { ...Object.fromEntries(Object.entries(SCALES).map(([k, v]) => [k, Object.keys(v)])), header: HEADERS, backdrop: BACKDROPS, transition: TRANSITIONS, htmlStyle: HTML_STYLES };
  for (const [k, v] of Object.entries(theme)) {
    if (k === "htmlStyle") continue; // a name or a file path; htmlStyleCss checks it once the spec's folder is known
    const allowed = Object.hasOwn(choices, k) ? choices[k] : undefined;
    if (!allowed) fail(`theme.${k}`, `is not a theme key; use ${Object.keys(choices).join(", ")}`);
    if (!allowed.includes(v as string)) fail(`theme.${k}`, `must be one of ${allowed.join(", ")}`);
  }
}

/** voice is optional: a listed voice, and spellings that are all non-empty text. */
function checkVoice(voice: unknown): void {
  if (voice === undefined) return;
  if (!isObj(voice)) fail("voice", 'must be an object such as { "use": "kokoro" }');
  for (const k of Object.keys(voice)) if (k !== "use" && k !== "say") fail(`voice.${k}`, "is not a voice key; use use, say");
  if (voice.use !== undefined && !(VOICES as readonly unknown[]).includes(voice.use)) fail("voice.use", `must be one of ${VOICES.join(", ")}`);
  if (voice.say === undefined) return;
  if (!isObj(voice.say)) fail("voice.say", 'must be an object such as { "Nguyen": "win" }');
  for (const [k, v] of Object.entries(voice.say)) {
    if (!k.trim() || /\s/.test(k)) fail("voice.say", `"${k}" must be one written word`);
    str(v, `voice.say.${k}`);
  }
}

/** WCAG 2 contrast ratio of two #rrggbb colours, from 1 (same) to 21 (black on white). */
export function contrast(a: string, b: string): number {
  const lum = (hex: string): number => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Every text colour drawn on every fill, in the video or the deck: [text, fill]. */
const TEXT_PAIRS: [keyof Colors, keyof Colors][] = [
  ["ink", "ground"], ["ink", "card"], ["muted", "ground"], ["muted", "card"], ["accent", "ground"], ["accent", "card"],
  ["highlight", "ground"], ["accent", "chip"], ["you", "card"], ["panelInk", "panel"], ["panelMuted", "panel"],
  // {accent} and `code` (ink, in the video) inside a card row's value.
  ["accent", "panel"], ["ink", "panel"],
  ["panelInk", "panelRule"], ["ground", "highlight"], ["ground", "accent"],
];
/** One warning per drawn pair under WCAG's 4.5:1 for text, naming both keys. */
export function contrastWarnings(c: Colors): string[] {
  return TEXT_PAIRS.flatMap(([text, fill]) => {
    const r = contrast(c[text], c[fill]);
    // Rounded down, so a failing 4.498 never prints as a passing-looking 4.50.
    return r < 4.5 ? [`brand.colors.${text} on brand.colors.${fill} is ${(Math.floor(r * 100) / 100).toFixed(2)}:1; text needs 4.5:1 or more.`] : [];
  });
}

/** A hook's cover: every key optional, each from its fixed set. */
function checkCover(c: unknown, at: string): void {
  if (!c || typeof c !== "object" || Array.isArray(c)) fail(at, 'must be an object such as { "style": "split" }');
  const { style, fill, flip, ...rest } = c as Record<string, unknown>;
  for (const k of Object.keys(rest)) fail(`${at}.${k}`, "is not a cover key; use style, fill, flip");
  if (style !== undefined && !(COVER_STYLES as readonly unknown[]).includes(style)) fail(`${at}.style`, `must be one of ${COVER_STYLES.join(", ")}`);
  if (fill !== undefined && fill !== "accent" && fill !== "ink") fail(`${at}.fill`, "must be accent or ink");
  if (flip !== undefined && typeof flip !== "boolean") fail(`${at}.flip`, "must be true or false");
}

/** Reads and checks short.json; every error names the field to fix. Pictures' contents are checked by checkPictures. */
export function loadSpec(file: string): LoadedSpec {
  const spec = JSON.parse(readFileSync(file, "utf8")) as Spec;
  str(spec.title, "title");
  checkFormat(spec.format);
  const b = spec.brand;
  if (!b) fail("brand", "is required");
  str(b.name, "brand.name"); str(b.logo, "brand.logo");
  for (const [k, v] of Object.entries(b.colors ?? {})) if (!HEX.test(String(v))) fail(`brand.colors.${k}`, "must be #rrggbb");
  const needed: (keyof Colors)[] = ["ground", "card", "chip", "rule", "ink", "muted", "accent", "highlight", "you", "panel", "panelInk", "panelMuted", "panelRule"];
  for (const k of needed) if (!b.colors?.[k]) fail(`brand.colors.${k}`, "is required");
  str(b.fonts?.sans, "brand.fonts.sans"); str(b.fonts?.mono, "brand.fonts.mono");
  str(b.deckFonts?.head, "brand.deckFonts.head"); str(b.deckFonts?.body, "brand.deckFonts.body");
  if (b.deckFonts.mono !== undefined) str(b.deckFonts.mono, "brand.deckFonts.mono");
  if (b.art !== undefined) checkArt(b.art, "brand.art", fail);
  checkTheme(spec.theme);
  checkVoice(spec.voice);
  if (!Array.isArray(spec.lines) || spec.lines.length === 0) fail("lines", "needs at least one line");
  const dir = dirname(resolve(file));
  spec.lines.forEach((l, i) => {
    str(l.vo, `lines[${i}].vo`);
    if (!l.scene || !KINDS.has(l.scene.kind)) fail(`lines[${i}].scene.kind`, `must be one of ${[...KINDS].join(", ")}`);
    if (l.scene.kind === "html") checkHtmlScene(l.scene, `lines[${i}].scene`);
    if (l.scene.kind === "hook" && l.scene.cover !== undefined) checkCover(l.scene.cover, `lines[${i}].scene.cover`);
    if (l.scene.kind === "hook" && l.scene.storyCover !== undefined) {
      const at = `lines[${i}].scene.storyCover`, sc = l.scene.storyCover;
      if (l.scene.cover !== undefined) fail(at, "replaces cover; set one or the other, not both");
      str(sc, at);
      if (!/\.json$/i.test(sc)) fail(at, `must name a cover.json file, got "${sc}"`);
      const f = resolve(dir, sc);
      if (!existsSync(f) || !statSync(f).isFile()) fail(at, `file not found: ${f} (paths are relative to short.json)`);
    }
    if (l.scene.kind === "clip") {
      const at = `lines[${i}].scene`;
      str(l.scene.src, `${at}.src`);
      if (!/\.mp4$/i.test(l.scene.src)) fail(`${at}.src`, `must be an MP4 file, got "${l.scene.src}"`);
      const clip = resolve(dir, l.scene.src);
      if (!existsSync(clip) || !statSync(clip).isFile()) fail(`${at}.src`, `file not found: ${clip} (paths are relative to short.json)`);
      str(l.scene.alt, `${at}.alt`);
      checkClip(l.scene, at);
    }
    if (l.scene.kind === "picture") checkCamera(l.scene.camera, `lines[${i}].scene.camera`);
    if (l.scene.kind === "image" || l.scene.kind === "picture" || l.scene.kind === "screen") {
      const at = `lines[${i}].scene`;
      str(l.scene.src, `${at}.src`);
      // Chromium and PowerPoint both render these; SVG and WebP behave inconsistently in PowerPoint.
      if (!/\.(png|jpe?g)$/i.test(l.scene.src)) fail(`${at}.src`, `must be a PNG or JPEG file (.png, .jpg or .jpeg), got "${l.scene.src}"`);
      const picture = resolve(dir, l.scene.src);
      if (!existsSync(picture) || !statSync(picture).isFile()) fail(`${at}.src`, `file not found: ${picture} (paths are relative to short.json)`);
      str(l.scene.alt, `${at}.alt`);
    }
    checkScene(l.scene as unknown as Record<string, unknown>, l.scene.kind, `lines[${i}].scene`);
    if (l.scene.kind === "code") checkCode(l.scene, `lines[${i}].scene`);
    if (l.scene.kind === "screen") checkScreen(l.scene, l.vo, `lines[${i}].scene`);
  });
  // The wash is the story cover's art, so it needs a hook that opens on one.
  if ((spec.theme?.wash ?? "none") !== "none" && !spec.lines.some((l) => l.scene.kind === "hook" && l.scene.storyCover !== undefined))
    fail("theme.wash", "needs a hook beat with storyCover: the wash is the story cover's art");
  const htmlCss = htmlStyleCss(spec, dir);
  return { spec, dir, logoPath: resolve(dir, b.logo), ...(htmlCss === undefined ? {} : { htmlCss }) };
}

/**
 * Decodes each image, picture and screen beat's picture in full, and checks a screen beat's boxes sit inside it, after loadSpec: a truncated download fails `check` naming its field
 * instead of failing mid-render, and a renamed WebP fails because the rule is a real PNG or JPEG, not the name.
 * Separate because decoding is async and loadSpec is not.
 */
export async function checkPictures({ spec, dir }: LoadedSpec): Promise<void> {
  for (const [i, l] of spec.lines.entries()) {
    if (l.scene.kind !== "image" && l.scene.kind !== "picture" && l.scene.kind !== "screen") continue;
    const file = resolve(dir, l.scene.src), at = `lines[${i}].scene.src`;
    const unreadable = (e: unknown): never => fail(at, `cannot be read as a picture (${e instanceof Error ? e.message.split("\n")[0] : e}); export it again as a PNG or JPEG, smaller if it is very large: ${file}`);
    const { format } = await sharp(file).metadata().catch(unreadable);
    if (format !== "png" && format !== "jpeg") fail(at, `is a ${format} picture named like a PNG or JPEG; convert it, renaming is not enough: ${file}`);
    // metadata() reads only the header; stats() decodes every pixel, as the renderers will.
    await sharp(file).stats().catch(unreadable);
    if (l.scene.kind !== "screen") continue;
    // Boxes are read off the file in an image viewer, so they are checked against the picture as that shows it: upright.
    const { width, height } = (await sharp(file).metadata()).autoOrient;
    const boxes: [string, ScreenBox][] = [...l.scene.focus.map((f, j): [string, ScreenBox] => [`focus[${j}].box`, f.box]), ...(l.scene.blur ?? []).map((b, j): [string, ScreenBox] => [`blur[${j}]`, b])];
    for (const [name, [x, y, w, h]] of boxes)
      if (x + w > width || y + h > height) fail(`lines[${i}].scene.${name}`, `[${x}, ${y}, ${w}, ${h}] runs outside the picture, which is ${width}×${height}; measure boxes in the screenshot's own pixels`);
  }
}

/** Splits rich text into plain, accent ({…}) and code (`…`) runs. */
export interface Run { text: string; accent: boolean; code: boolean }
export function runs(rich: Rich): Run[] {
  const out: Run[] = [];
  const re = /\{([^}]*)\}|`([^`]*)`|([^{`]+)/g;
  for (const m of rich.matchAll(re)) {
    if (m[1] !== undefined) out.push({ text: m[1], accent: true, code: false });
    else if (m[2] !== undefined) out.push({ text: m[2], accent: false, code: true });
    else if (m[3] !== undefined) out.push({ text: m[3], accent: false, code: false });
  }
  return out;
}
export const plain = (rich: Rich): string => runs(rich).map((r) => r.text).join("");
