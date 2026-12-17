/**
 * A screen beat's camera: where the screenshot sits in its area after each focus, and at any time between.
 * scenes.ts writes these functions into the page (their source, by toString), so the video, the deck and the
 * tests run one copy of the maths. Each must stay self-contained: no imports and no helpers outside its own body.
 */

/** The screenshot in its area: k design px per picture px, and its top-left corner in the area. */
export interface View { k: number; x: number; y: number }
/** What the camera needs from one focus: its box in picture px, and how it gets there. */
export interface FocusMove { box: [number, number, number, number]; move?: "zoom" | "scroll"; zoom?: "fit" | number }

/** Seconds a zoom and a scroll take, and the pause before the ring draws once the move has settled. */
export const ZOOM_SECONDS = 0.6, SCROLL_SECONDS = 0.8, RING_PAUSE = 0.2;
/** Share of the area a "fit" box spans, on its tighter side: half, so the control is large and its surroundings still show. */
export const FIT = 0.5;

/**
 * The view before any focus (index 0) and after each one (index i + 1), for a pw×ph picture in an aw×ah area.
 * The picture starts at the area's width: one shorter than the area is centred, a taller one starts at its top.
 * zoom: the box spans `fit` of the area on its tighter side (at least the starting size, at most 20 times it), or
 * the start size times a number; either way the box never passes 92% of the area, even where that is below the start. scroll: the scale and the horizontal offset stay; only the vertical offset moves to the box.
 * Every view is clamped so no edge of a picture larger than the area comes into view.
 */
export function screenViews(pw: number, ph: number, aw: number, ah: number, focus: FocusMove[], fit = 0.5): View[] {
  const k0 = aw / pw;
  /** A picture's offset along one axis: centred on c (picture px) when it overflows the area, else centred in it. */
  const place = (size: number, area: number, k: number, c: number): number =>
    size * k <= area ? (area - size * k) / 2 : Math.min(0, Math.max(area - size * k, area / 2 - c * k));
  const views: View[] = [{ k: k0, x: place(pw, aw, k0, pw / 2), y: place(ph, ah, k0, 0) }];
  for (const f of focus) {
    const [bx, by, bw, bh] = f.box, prev = views[views.length - 1]!;
    if (f.move === "scroll") { views.push({ k: prev.k, x: prev.x, y: place(ph, ah, prev.k, by + bh / 2) }); continue; }
    const want = typeof f.zoom === "number" ? k0 * f.zoom : Math.min(20 * k0, Math.max(k0, Math.min((fit * aw) / bw, (fit * ah) / bh)));
    // Capped a little inside the area, so a box as wide as the picture still has room for its ring.
    const k = Math.min(want, (0.92 * aw) / bw, (0.92 * ah) / bh);
    views.push({ k, x: place(pw, aw, k, bx + bw / 2), y: place(ph, ah, k, by + bh / 2) });
  }
  return views;
}

/**
 * The view at time t: each focus eases from the view before it to its own, starting at its cue time (at[i]) and
 * taking durs[i] seconds. Folded in order, so a cue that lands before the last move ends carries on from where the
 * camera was at that cue, and the interrupted move goes no further. A pure function of t.
 */
export function screenAt(views: View[], at: number[], durs: number[], t: number): View {
  let v = views[0]!;
  for (let i = 0; i < at.length; i++) {
    // A move the next cue interrupts stops where it was at that cue, so the next move starts from a still camera.
    const until = i + 1 < at.length ? Math.min(t, at[i + 1]!) : t;
    const x = Math.max(0, Math.min(1, (until - at[i]!) / durs[i]!));
    const p = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, to = views[i + 1]!;
    v = { k: v.k + (to.k - v.k) * p, x: v.x + (to.x - v.x) * p, y: v.y + (to.y - v.y) * p };
  }
  return v;
}

/**
 * The scale the engine copies a pw×ph screenshot at: 2880 px wide, so a control the camera enlarges stays crisp,
 * but never shrunk below its own size unless it is wider than 2880 px, so a tall full page keeps its detail.
 * Enlargement stops at 40 megapixels. Not written into the page.
 */
export function screenScale(pw: number, ph: number): number {
  return Math.min(2880 / pw, Math.max(1, Math.sqrt(4e7 / (pw * ph))));
}
