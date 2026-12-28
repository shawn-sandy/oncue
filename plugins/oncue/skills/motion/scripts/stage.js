// @ts-check
/**
 * Injected into every motion scene before its own scripts. window.SCENE holds the beat's facts; window.M holds pure
 * helpers for the four movements. Nothing here reads a clock: every helper is a function of its arguments.
 */
(() => {
  const S = /** @type {any} */ (window).SCENE;
  const clamp = (/** @type {number} */ x) => Math.max(0, Math.min(1, x));
  const ease = (/** @type {number} */ x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

  // Clocks, randomness and timers would make a frame depend on more than its time.
  const banned = (/** @type {string} */ what) => () => { throw new Error(`motion scenes are a function of time only: ${what} is not allowed`); };
  Math.random = banned("Math.random");
  Date.now = banned("Date.now");
  performance.now = banned("performance.now");
  for (const name of ["requestAnimationFrame", "setTimeout", "setInterval"]) /** @type {any} */ (window)[name] = banned(name);

  const M = {
    clamp, ease,
    lerp: (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ p) => a + (b - a) * p,
    /**
     * Eased progress 0..1 of a movement that starts at a cue (its name, or seconds) and takes dur seconds. A movement
     * is shortened if need be, so it always finishes by SCENE.settle and the last frame is a finished picture.
     */
    p(/** @type {number} */ t, /** @type {string | number} */ cue, dur = 0.8) {
      const start = typeof cue === "number" ? cue : S.cues[cue];
      if (start === undefined) throw new Error(`no cue named "${cue}" in scene.json`);
      return ease(clamp((t - start) / Math.max(0.001, Math.min(dur, S.settle - start))));
    },
    /** Flow along a path: the point p of the way along an SVG path, for a dot or packet travelling it. */
    along(/** @type {SVGPathElement} */ path, /** @type {number} */ p) {
      return path.getPointAtLength(path.getTotalLength() * clamp(p));
    },
    /** Flow along a path: draws the first p of it. */
    draw(/** @type {SVGPathElement} */ path, /** @type {number} */ p) {
      const len = path.getTotalLength();
      path.style.strokeDasharray = `${len} ${len}`;
      path.style.strokeDashoffset = String(len * (1 - clamp(p)));
      path.style.visibility = p > 0 ? "visible" : "hidden";
    },
    /** Camera: moves an svg's view from box a to box b ([x, y, width, height]). */
    camera(/** @type {SVGSVGElement} */ svg, /** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ p) {
      svg.setAttribute("viewBox", a.map((v, i) => M.lerp(v, /** @type {number} */ (b[i]), p).toFixed(2)).join(" "));
    },
    /** Count-up: the number p of the way from a to b, as text. */
    count(/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ p, /** @type {Intl.NumberFormatOptions} */ format = { maximumFractionDigits: 0 }) {
      return M.lerp(a, b, p).toLocaleString("en-US", format);
    },
    /** Morph: path data p of the way from one closed shape to another, both sampled at n points around their outline. */
    morph(/** @type {string} */ from, /** @type {string} */ to, /** @type {number} */ p, n = 120) {
      const sample = (/** @type {string} */ d) => {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", d);
        const len = path.getTotalLength();
        return Array.from({ length: n }, (_, i) => path.getPointAtLength((len * i) / n));
      };
      const a = sample(from), b = sample(to);
      return "M" + a.map((q, i) => `${M.lerp(q.x, /** @type {DOMPoint} */ (b[i]).x, p).toFixed(2)} ${M.lerp(q.y, /** @type {DOMPoint} */ (b[i]).y, p).toFixed(2)}`).join("L") + "Z";
    },
  };
  /** @type {any} */ (window).M = M;
})();
