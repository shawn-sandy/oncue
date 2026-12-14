/**
 * Art direction for a project's generated pictures: brand.art picks one style from a fixed set, adds the person's own
 * words and things to avoid, and artPrompt turns it, the brand colours and one shot into the prompt every generated
 * picture uses: picture beats, art beats and story covers alike. One style per project keeps every picture in a
 * project looking made by the same hand, and the fixed avoid list keeps out the tells of careless generated art.
 */

/** The art styles: what each asks a generator for, and what it rules out on top of the shared list. */
export const ART_STYLES = {
  "editorial-photo": {
    label: "Editorial photo",
    prompt: "editorial documentary photograph, natural available light, real materials and textures, shallow depth of field, 35mm lens, honest muted colour grade, candid unposed moment",
    avoid: ["stock-photo poses", "studio-perfect skin", "HDR look", "teal-and-orange grading"],
  },
  "flat-vector": {
    label: "Flat vector",
    prompt: "flat vector illustration, simple geometric shapes, crisp clean edges, limited flat colour palette, generous negative space, modern editorial layout",
    avoid: ["gradients", "drop shadows", "textures", "outlines around every shape", "clip-art look"],
  },
  "clean-3d": {
    label: "Clean 3D",
    prompt: "minimal 3D render, matte materials, soft diffuse studio light, simple rounded forms, restrained palette, calm composition with depth",
    avoid: ["glossy plastic", "toy-like proportions", "chrome", "busy backgrounds"],
  },
  "line-art": {
    label: "Line art",
    prompt: "fine single-weight line drawing with a few flat colour fills, editorial illustration, confident economical lines, plenty of white space",
    avoid: ["sketchy hatching", "heavy black fills", "comic-book inking"],
  },
  "print": {
    label: "Print",
    prompt: "risograph-style print, two or three spot inks, visible grain and slight misregistration, bold simple shapes, poster-like composition",
    avoid: ["photographic detail", "smooth digital gradients"],
  },
} as const;
export type ArtStyle = keyof typeof ART_STYLES;
export const ART_STYLE_NAMES = Object.keys(ART_STYLES) as ArtStyle[];

/**
 * Always ruled out, whatever the style: words and marks a generator misspells or invents, and the common tells of
 * careless generated art that make a picture read as cheap or cartoonish.
 */
export const ALWAYS_AVOID = [
  "text, letters, numbers or captions", "logos, watermarks or signatures", "app screens, web pages or interfaces",
  "cartoon or mascot characters", "plastic airbrushed skin", "warped hands or extra fingers", "oversaturated neon colours",
  "lens flares, glowing orbs or floating particles", "generic sci-fi glow", "symmetrical centred stock composition",
] as const;

/** A project's art direction (brand.art): the style, the person's own words, and their own things to avoid. */
export interface Art { style: ArtStyle; notes?: string; avoid?: string[] }

/** Checks brand.art; `fail` names the field to fix in the caller's file. */
export function checkArt(a: unknown, at: string, fail: (path: string, msg: string) => never): asserts a is Art {
  if (!a || typeof a !== "object" || Array.isArray(a)) fail(at, `must be an object such as { "style": "editorial-photo" }`);
  const { style, notes, avoid, ...rest } = a as Record<string, unknown>;
  for (const k of Object.keys(rest)) fail(`${at}.${k}`, "is not an art key; use style, notes, avoid");
  if (!(ART_STYLE_NAMES as unknown[]).includes(style)) fail(`${at}.style`, `must be one of ${ART_STYLE_NAMES.join(", ")}`);
  if (notes !== undefined && (typeof notes !== "string" || !notes.trim())) fail(`${at}.notes`, "must be a non-empty string");
  if (notes !== undefined && notes.length > 400) fail(`${at}.notes`, "must be at most 400 characters: a sentence or two of direction, not a prompt");
  if (avoid !== undefined && (!Array.isArray(avoid) || avoid.some((x) => typeof x !== "string" || !x.trim()))) fail(`${at}.avoid`, "must be a list of short phrases");
}

/** How the picture is framed: a story cover's square plate, or a picture beat's frame. */
export const ART_FRAMES = {
  cover: "square image; the main subject and the brightest light in the upper middle and right; calm, uncluttered space across the lower third and the left, where a title will sit",
  "9:16": "vertical 9:16 image; the subject in the upper two thirds; calm space at the bottom, where captions sit",
  "16:9": "horizontal 16:9 image; the subject right of centre; calm space on the left",
  "1:1": "square image; the subject centred with room around it",
} as const;
export type ArtFrame = keyof typeof ART_FRAMES;

export interface ArtColors { ground: string; ink: string; accent: string }

/**
 * The prompt for one generated picture: the shot, the project's style and words, its colours, the framing, and every
 * thing to avoid. `negative` repeats the avoid list for generators that take one separately. Without brand.art the
 * style line is left out, so the picture still follows the colours and the shared avoid list.
 */
export function artPrompt(o: { shot: string; art?: Art | undefined; colors: ArtColors; frame: ArtFrame }): { prompt: string; negative: string; avoid: string[] } {
  const shot = o.shot.trim().replace(/\.+$/, "");
  const style = o.art ? ART_STYLES[o.art.style] : undefined;
  const avoid = [...new Set([...(style?.avoid ?? []), ...(o.art?.avoid ?? []).map((s) => s.trim()), ...ALWAYS_AVOID])];
  const c = o.colors;
  const parts = [
    `${shot}.`,
    style ? `Style: ${style.prompt}.` : "",
    o.art?.notes ? `Direction: ${o.art.notes.trim().replace(/\.+$/, "")}.` : "",
    `Colour: a restrained palette built on ${c.ground} as the dominant tone, ${c.accent} for the focal light or object, and ${c.ink} for the deepest or lightest values; no other strong hues.`,
    `Framing: ${ART_FRAMES[o.frame]}.`,
    `Avoid: ${avoid.join("; ")}.`,
  ];
  return { prompt: parts.filter(Boolean).join(" "), negative: avoid.join(", "), avoid };
}
