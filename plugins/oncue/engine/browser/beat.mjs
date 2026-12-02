// @ts-check
/**
 * Beat math for the backdrop: which scene is on, how far the camera has travelled into it, and how hard the
 * cue words are pulsing. Pure functions of the timeline and t, with no imports, so node --test can check them.
 */

/** @typedef {{ start: number; end: number; cues: Record<string, number> }} SceneTiming */
/** @typedef {{ scenes: SceneTiming[] }} Timeline */

/** The camera leaves this long before a scene starts... */
export const LEAVE = 0.35;
/** ...and arrives this long after. */
export const ARRIVE = 0.55;

const clamp01 = (/** @type {number} */ x) => Math.max(0, Math.min(1, x));
const easeInOut = (/** @type {number} */ x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Index of the last scene whose start is at or before t (0 before the first). @param {Timeline} tl @param {number} t */
export function sceneAt(tl, t) {
  let i = 0;
  while (i < tl.scenes.length - 1 && t >= (tl.scenes[i + 1]?.start ?? Infinity)) i++;
  return i;
}

/**
 * How far the camera is from the previous scene's anchor (0) to the current one's (1). The move into the next scene
 * starts LEAVE seconds before it does, so it is reported against that next scene. Scene 0 never moves.
 * @param {Timeline} tl @param {number} t
 */
export function move(tl, t) {
  const i = sceneAt(tl, t + LEAVE);
  if (i === 0) return 1;
  const start = tl.scenes[i]?.start ?? 0;
  return easeInOut(clamp01((t - start + LEAVE) / (LEAVE + ARRIVE)));
}

/** Every cue time except each line's first word, sorted: the moments the backdrop pulses on. @param {Timeline} tl */
export function cueTimes(tl) {
  return tl.scenes.flatMap((s) => Object.entries(s.cues).filter(([k]) => k !== "line").map(([, v]) => v)).sort((a, b) => a - b);
}

/** Sum of decaying kicks from the cues already spoken, capped so stacked cues stay readable. @param {number[]} cues @param {number} t */
export function pulse(cues, t) {
  let p = 0;
  for (const c of cues) if (t >= c && t - c < 1.5) p += Math.exp(-(t - c) * 3.5);
  return Math.min(1.4, p);
}

/**
 * How out of focus the backdrop is for theme.transition "blur": 0 while a scene holds, rising to 1 halfway through
 * the camera's move and back to 0 as it arrives, so the particles defocus in step with the cards.
 * @param {Timeline} tl @param {number} t
 */
export function defocus(tl, t) {
  const m = move(tl, t);
  return m <= 0 || m >= 1 ? 0 : Math.sin(m * Math.PI);
}
