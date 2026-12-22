/**
 * Deterministic animation engine for an OnCue Short.
 * Every frame is a pure function of time: `renderAt(t)` positions every element,
 * so the capture can step frame by frame with no real-time playback.
 *
 * Markup contract (scenes.html, written by scenes.ts):
 *   <section class="scene">                one per voiceover line, in order
 *   data-cue="name"                        timeline cue that triggers the element ("line" = first word)
 *   data-delay="0.2"                       seconds after the cue (default 0)
 *   data-fx="up|pop|left|right|fade|drawY|drawX|type|draw|write|pulse|key|grow|collapse|dim"
 *                                          draw: strokes an SVG shape (or every shape inside an <svg>) end to end
 *                                          write: reveals a handwritten label left to right, like a pen
 *                                          pulse: already shown; swells and settles back on its cue (emphasis, not an entrance)
 *                                          key: types a code line out character by character without touching its markup, so
 *                                            its highlighting stays; data-len is its length in characters, data-from the
 *                                            indent shown at once; a block caret (.caret) rides at --n characters
 *                                          grow / collapse: a code row opens to its full height, or folds shut and fades
 *                                          dim: fades to 40% (the lines a code beat's spotlight is not on)
 *   data-dur="0.5"                         entrance length in seconds
 *   data-spot                              glow for ~1.4s after entering, then settle
 *   data-spin="-0.6"                       turns slowly with time, the value scaling speed and direction (1 when empty)
 *   data-pan                               slides its background sideways with time (the hook poster's stripes)
 *   data-ripple="1.2"                      spreads out and fades every RIPPLE seconds, starting that many seconds in (unseen before)
 *   data-cam="in|out|left|right|up|down"   a picture beat's camera: zooms or pans the img across the scene, eased, from
 *     data-cam-amt="0.12"                    the scene's start (or its data-cam-cue cue) to its end; amt is the zoom added
 *     data-cam-cue="camera"
 *   data-screen='{"pw":…,"ph":…,"focus":[…]}' a screen beat's area: its .shot (the screenshot and its marks) is sized and placed each
 *                                            frame by window.screenAt over window.screenViews (screen.ts, written into the page),
 *                                            going to focus N on cue "focusN"; a circle[data-tap="N"] ripples once that ring draws
 *   #stage[data-transition="blur"]         scenes hand over by pushing through the lens instead of lifting away
 *   #stage[data-transition="3d"]           scenes swing in on a hinge in depth; up, left, right and pop tip in from a 3D angle
 *   .content / .center / .free                     the box a scene's content must fit (the fit guard shrinks it otherwise)
 *   .free --safe-t / --safe-b               the safe area an html beat's fill is measured against
 */

interface SceneTimingB { start: number; end: number; cues: Record<string, number>; clip?: { count: number; fps: number } }
interface TimelineB { lead: number; duration: number; scenes: SceneTimingB[] }

type Fx = "up" | "pop" | "left" | "right" | "fade" | "drawY" | "drawX" | "type" | "draw" | "write" | "pulse" | "key" | "grow" | "collapse" | "dim";

interface Anim {
  el: HTMLElement;
  at: number;
  fx: Fx;
  dur: number;
  spot: boolean;
  text: string;
  /** draw only: the shapes whose stroke is revealed, each normalised to pathLength 1. */
  strokes: SVGGeometryElement[];
  /** pulse only: how far it swells past 1 at its peak. */
  swell: number;
}

/**
 * A word swells from its own centre, so a long one grows into the space beside it ("Hand it" read "Handit"). Cap its
 * growth at 0.05 em a side: two neighbours then take 0.1 em of a headline's 0.18 em space. Anything else swells 12%.
 */
function swellOf(el: HTMLElement): number {
  if (!el.matches(".w > .p") || el.offsetWidth === 0) return 0.12;
  return Math.min(0.12, (0.1 * parseFloat(getComputedStyle(el).fontSize)) / el.offsetWidth);
}

/**
 * The fit guard's result for one scene, 1-based. scale < 1 means the scene was shrunk to fit. fill (portrait html
 * beats only) is the share of the safe area's height its content spans, 0 to 1: a low value is dead space below it.
 */
interface Fit { scene: number; scale: number; fits: boolean; fill?: number; covers?: boolean }

/** A screen beat's view, as screen.ts defines it: k design px per picture px and the picture's top-left in its area. */
interface ViewB { k: number; x: number; y: number }
/** What scenes.ts writes into data-screen: the picture's size, each focus's box and move, each move's length and the pause before its ring. */
interface ScreenData { pw: number; ph: number; durs: number[]; pause: number; focus: { box: [number, number, number, number]; move?: string; zoom?: string | number }[] }

interface Win extends Window {
  TIMELINE?: TimelineB;
  renderAt?: (t: number) => unknown;
  ready?: boolean;
  FIT?: Fit[];
  /** Written into the page by scenes.ts when it has a screen beat (screen.ts). */
  screenViews?: (pw: number, ph: number, aw: number, ah: number, focus: ScreenData["focus"]) => ViewB[];
  screenAt?: (views: ViewB[], at: number[], durs: number[], t: number) => ViewB;
  /** Set by backdrop.mjs (any theme.backdrop but "none"): draws the 3D layer and, except for drift, tilts the visible scene. Called last. */
  drawBackdrop?: (t: number) => void;
  /** Set by backdrop.mjs when it cannot start, so capture fails at once with this message. */
  bootError?: string;
}

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
const easeOut = (x: number): number => 1 - Math.pow(1 - x, 3);
const easeInOut = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const backOut = (x: number): number => { const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

const FX_SET: ReadonlySet<string> = new Set(["up", "pop", "left", "right", "fade", "drawY", "drawX", "type", "draw", "write", "pulse", "key", "grow", "collapse", "dim"]);
/** A code row's height in its own em, as scenes.ts lays it out. */
const ROW = 1.6;
/** Shapes a draw element strokes: itself when it is one, else every one inside it. */
const SHAPES = "path,line,polyline,polygon,circle,ellipse,rect";
/** Peak blur in design px for theme.transition "blur", at the very end of the outgoing scene and start of the incoming one. */
const BLUR = 16;
/** theme.transition "3d": how far a scene swings on its hinge and how far it sits back in depth as it enters or leaves. */
const SWING = 26, DEPTH = 240;
/** Seconds between the hook poster's ripples. */
const RIPPLE = 2.4;
/** theme.transition "3d": the angle a card tips in from, and the perspective it is seen through. */
const TIP = 55, LENS = 1000;

/**
 * A card's entrance transform for theme.transition "3d": the same move as the flat effect, seen through a lens and
 * tipped in from an angle that eases to zero. Once settled it is the flat transform, so a held frame is unchanged.
 */
function tip(fx: Fx, e: number, flat: string): string {
  if (e >= 1) return flat;
  const k = (1 - e) * TIP;
  const turn = fx === "left" ? `rotateY(${(-k).toFixed(2)}deg)` : fx === "right" ? `rotateY(${k.toFixed(2)}deg)` : `rotateX(${(-k).toFixed(2)}deg)`;
  return `perspective(${LENS}px) ${flat} ${turn}`;
}

function setup(tl: TimelineB): (t: number) => Promise<unknown> {
  const scenes = Array.from(document.querySelectorAll<HTMLElement>("#stage > section.scene"));
  if (scenes.length !== tl.scenes.length) throw new Error(`scenes: ${scenes.length} in markup, ${tl.scenes.length} in timeline`);

  const transition = document.getElementById("stage")?.dataset["transition"];
  const blurMode = transition === "blur", depthMode = transition === "3d";
  const anims: Anim[][] = scenes.map((sc, i) => {
    const timing = tl.scenes[i]!;
    return Array.from(sc.querySelectorAll<HTMLElement>("[data-fx]")).map((el) => {
      const cueName = el.dataset["cue"] ?? "start";
      const base = cueName === "start" ? timing.start : timing.cues[cueName];
      if (base === undefined) throw new Error(`scene ${i + 1}: no cue "${cueName}"`);
      const fxName = el.dataset["fx"] ?? "up";
      if (!FX_SET.has(fxName)) throw new Error(`unknown fx "${fxName}"`);
      const fx = fxName as Fx;
      return {
        el,
        // Frame 0 is the cover a player shows before play: the first beat's uncued elements start already built.
        at: i === 0 && cueName === "start" ? -Infinity : base + Number(el.dataset["delay"] ?? 0),
        fx,
        dur: Number(el.dataset["dur"] ?? (fx === "type" ? 0 : 0.55)),
        spot: el.hasAttribute("data-spot"),
        text: fx === "type" ? (el.textContent ?? "") : "",
        strokes: fx === "draw" ? strokesOf(el) : [],
        swell: fx === "pulse" ? swellOf(el) : 0,
      };
    });
  });

  // Picture beats' cameras: each knows its scene, so its move is a function of time alone.
  const cams = scenes.flatMap((sc, i) => Array.from(sc.querySelectorAll<HTMLElement>("[data-cam]"), (el) => {
    const timing = tl.scenes[i]!, cue = el.dataset["camCue"];
    const from = cue ? (timing.cues[cue] ?? timing.start) : timing.start;
    return { el, scene: i, from, move: el.dataset["cam"] ?? "in", amt: Number(el.dataset["camAmt"] ?? 0.12) };
  }));
  // Clip beats: the frame to show depends only on the time, so any capture page gets the same picture.
  const clips = scenes.flatMap((sc, i) => Array.from(sc.querySelectorAll<HTMLImageElement>("img[data-clip]"), (el) => {
    const timing = tl.scenes[i]!;
    if (!timing.clip) throw new Error(`scene ${i + 1}: its clip was not unpacked`);
    return { el, dir: `clips/beat-${el.dataset["clip"]}`, from: timing.cues["clip"] ?? timing.start, ...timing.clip };
  }));
  // Screen beats' cameras: the views are worked out once from the area's laid-out size, so each frame only looks one up.
  const w = window as Win;
  const screens = scenes.flatMap((sc, i) => Array.from(sc.querySelectorAll<HTMLElement>("[data-screen]"), (el) => {
    const d = JSON.parse(el.dataset["screen"] ?? "{}") as ScreenData, timing = tl.scenes[i]!;
    if (!w.screenViews || !w.screenAt) throw new Error(`scene ${i + 1}: the screen camera is missing from the page`);
    const at = d.focus.map((_, j) => { const c = timing.cues[`focus${j}`]; if (c === undefined) throw new Error(`scene ${i + 1}: no cue "focus${j}"`); return c; });
    const taps = Array.from(el.querySelectorAll<SVGCircleElement>("circle[data-tap]"), (c) => {
      const j = Number(c.dataset["tap"]), box = d.focus[j]!.box;
      return { el: c, from: at[j]! + d.durs[j]! + d.pause, size: Math.min(box[2], box[3]) };
    });
    // A mark leaves as the camera sets off for the next focus, so only the control being named is ringed.
    const marks = Array.from(el.querySelectorAll<SVGGElement>("g[data-mark]"), (g) => ({ el: g, until: at[Number(g.dataset["mark"]) + 1] ?? Infinity }));
    return { shot: el.querySelector<HTMLElement>(".shot")!, svg: el.querySelector<SVGSVGElement>("svg")!, d, at, taps, marks, views: w.screenViews(d.pw, d.ph, el.clientWidth, el.clientHeight, d.focus) };
  }));
  const blobs = Array.from(document.querySelectorAll<HTMLElement>(".oc-blob"));
  const floaters = Array.from(document.querySelectorAll<HTMLElement>("[data-float]"));
  const spinners = Array.from(document.querySelectorAll<HTMLElement>("[data-spin]"));
  const pans = Array.from(document.querySelectorAll<HTMLElement>("[data-pan]"));
  const ripples = Array.from(document.querySelectorAll<HTMLElement>("[data-ripple]"), (el) => ({ el, from: Number(el.dataset["ripple"] ?? 0) }));
  const progress = document.getElementById("progress");
  // Spotlight colour comes from the brand: --hl-rgb is "r, g, b".
  const hl = getComputedStyle(document.documentElement).getPropertyValue("--hl-rgb").trim() || "217, 138, 98";

  return (t: number): Promise<unknown> => {
    const loading: Promise<void>[] = [];
    for (const c of clips) {
      const n = Math.min(c.count - 1, Math.max(0, Math.floor((t - c.from) * c.fps + 1e-6))) + 1;
      const src = `${c.dir}/${String(n).padStart(5, "0")}.jpg`;
      // Capture waits for this, so a frame is never shot while its picture is still loading.
      if (c.el.getAttribute("src") !== src) { c.el.setAttribute("src", src); loading.push(c.el.decode()); }
    }
    // Ambient motion: drifting background light so no frame is ever static.
    blobs.forEach((b, i) => {
      const k = i + 1;
      b.style.transform = `translate(${Math.sin(t * 0.21 * k + k) * 90}px, ${Math.cos(t * 0.17 * k + 2 * k) * 120}px) scale(${1 + 0.08 * Math.sin(t * 0.3 + k)})`;
    });
    floaters.forEach((f, i) => { f.style.translate = `0 ${Math.sin(t * 1.4 + i) * 10}px`; });
    spinners.forEach((s) => { s.style.rotate = `${(t * 9 * (Number(s.dataset["spin"]) || 1)).toFixed(2)}deg`; });
    // Every one of these is at rest at t = 0, so the first frame (the cover) is unchanged.
    pans.forEach((p) => { p.style.backgroundPosition = `${(t * 28).toFixed(1)}px 0px`; });
    ripples.forEach(({ el, from }) => {
      const ph = t < from ? 0 : ((t - from) % RIPPLE) / RIPPLE;
      el.style.opacity = (0.45 * (1 - ph) * clamp01(ph * 6)).toFixed(3);
      el.style.transform = `scale(${(1 + 1.2 * easeOut(ph)).toFixed(4)})`;
    });
    if (progress) progress.style.transform = `scaleX(${clamp01(t / tl.duration)})`;
    for (const c of cams) {
      // Runs to the scene's end plus its hand-over, so the picture is still moving as it fades out.
      const end = tl.scenes[c.scene]!.end + 0.3;
      const p = easeInOut(clamp01((t - c.from) / Math.max(0.5, end - c.from)));
      c.el.style.transform = camera(c.move, c.amt, p);
    }
    for (const s of screens) {
      const v = w.screenAt!(s.views, s.at, s.d.durs, t);
      // Sized, not scaled: the picture is laid out at its zoomed size, so the browser resamples it once and the marks keep their weight.
      s.shot.style.left = `${v.x.toFixed(3)}px`; s.shot.style.top = `${v.y.toFixed(3)}px`;
      s.shot.style.width = `${(s.d.pw * v.k).toFixed(3)}px`; s.shot.style.height = `${(s.d.ph * v.k).toFixed(3)}px`;
      s.svg.style.setProperty("--sw", (7 / v.k).toFixed(4));
      for (const m of s.marks) m.el.style.opacity = (1 - clamp01((t - m.until) / 0.3)).toFixed(3);
      for (const tap of s.taps) {
        // One ripple from the box's centre as its ring draws: it spreads to about the control's height past it and fades.
        const p = clamp01((t - tap.from) / 0.7);
        tap.el.setAttribute("r", (tap.size * (0.3 + easeOut(p))).toFixed(2));
        tap.el.style.opacity = t < tap.from ? "0" : (0.7 * (1 - p)).toFixed(3);
      }
    }

    scenes.forEach((sc, i) => {
      const { start, end } = tl.scenes[i]!;
      const fadeIn = i === 0 ? 1 : easeOut(clamp01((t - start) / 0.4));
      const fadeOut = i === scenes.length - 1 ? 1 : 1 - easeInOut(clamp01((t - (end - 0.12)) / 0.3));
      const vis = Math.min(fadeIn, fadeOut);
      sc.style.opacity = String(vis);
      sc.style.visibility = vis <= 0.001 || t < start - 0.01 ? "hidden" : "visible";
      // Push in on entry, drift slowly while held, lift away on exit. A picture beat holds still: its camera
      // (data-cam) is the only motion while it is held, so a "still" picture stays still and a cued move waits.
      const drift = sc.classList.contains("is-picture") ? 0 : 0.018;
      const hold = clamp01((t - start) / Math.max(1, end - start));
      if (blurMode) {
        // Push-through: the outgoing scene grows past the camera and blurs; the incoming one starts small and soft.
        const out = 1 - fadeOut, inn = 1 - fadeIn, b = BLUR * Math.max(out, inn);
        sc.style.filter = b > 0.05 ? `blur(${b.toFixed(2)}px)` : "none";
        sc.style.transform = `scale(${1 + drift * hold - 0.08 * inn + 0.18 * out})`;
      } else if (depthMode) {
        // Hinge: the incoming scene swings in from the right and back in depth; the outgoing one swings away left.
        const out = 1 - fadeOut, inn = 1 - fadeIn;
        sc.style.transform = `perspective(1800px) translateZ(${(-DEPTH * Math.max(out, inn)).toFixed(1)}px) rotateY(${(SWING * (inn - out)).toFixed(2)}deg) scale(${1 + drift * hold})`;
      } else {
        const scale = 1.05 - 0.05 * fadeIn + drift * hold - 0.02 * (1 - fadeOut);
        sc.style.transform = `translateY(${(1 - fadeIn) * 50 - (1 - fadeOut) * 60}px) scale(${scale})`;
      }
      if (sc.style.visibility === "hidden") return;

      for (const a of anims[i]!) {
        const raw = a.dur > 0 ? (t - a.at) / a.dur : t >= a.at ? 1 : 0;
        const p = clamp01(raw);
        const e = easeOut(p);
        const s = a.el.style;
        switch (a.fx) {
          case "up": { s.opacity = String(e); const f = `translateY(${(1 - e) * 70}px)`; s.transform = depthMode ? tip(a.fx, e, f) : f; break; }
          case "fade": s.opacity = String(e); break;
          case "left": { s.opacity = String(e); const f = `translateX(${(1 - e) * -120}px)`; s.transform = depthMode ? tip(a.fx, e, f) : f; break; }
          case "right": { s.opacity = String(e); const f = `translateX(${(1 - e) * 120}px)`; s.transform = depthMode ? tip(a.fx, e, f) : f; break; }
          case "pop": { const b = p >= 1 ? 1 : backOut(p); s.opacity = String(clamp01(p * 2)); const f = `scale(${0.55 + 0.45 * b})`; s.transform = depthMode ? tip(a.fx, e, f) : f; break; }
          // A bump: 1 before the cue and once settled, up to 1 + swell halfway through.
          case "pulse": s.transform = `scale(${(1 + a.swell * Math.sin(Math.PI * p)).toFixed(4)})`; break;
          case "drawY": s.transform = `scaleY(${easeInOut(p)})`; break;
          case "drawX": s.transform = `scaleX(${easeInOut(p)})`; break;
          case "draw": {
            // Hidden until the cue, or a round line cap would show as a dot.
            s.opacity = t >= a.at ? "1" : "0";
            const off = String(1 - easeInOut(p));
            for (const g of a.strokes) g.style.strokeDashoffset = off;
            break;
          }
          case "write":
            // Constant pen speed; the vertical and left overhang keep script ascenders, descenders and loops unclipped.
            s.opacity = t >= a.at ? "1" : "0";
            s.clipPath = p >= 1 ? "none" : `inset(-40% ${((1 - p) * 100).toFixed(2)}% -40% -10%)`;
            break;
          case "key": {
            // Monospace, so n characters are n ch wide: the clip reveals them and the caret covers the next cell.
            const len = Number(a.el.dataset["len"] ?? 0), from = Math.min(len, Number(a.el.dataset["from"] ?? 0));
            const n = t < a.at ? 0 : Math.min(len, from + Math.floor((len - from) * p));
            const typing = t >= a.at && n < len;
            s.opacity = t >= a.at ? "1" : "0";
            s.clipPath = n >= len ? "none" : `inset(-0.4em calc(100% - ${n + 1}ch) -0.4em -0.3em)`;
            s.setProperty("--n", String(n));
            s.setProperty("--caret", typing ? "1" : "0");
            break;
          }
          case "grow": s.height = `${(ROW * e).toFixed(4)}em`; s.opacity = String(clamp01(p * 3)); break;
          case "collapse": { const k = easeInOut(p); s.height = `${(ROW * (1 - k)).toFixed(4)}em`; s.opacity = String(1 - k); break; }
          case "dim": s.opacity = String(1 - 0.6 * e); break;
          case "type": {
            const n = Math.max(0, Math.floor((t - a.at) / 0.045));
            const shown = a.text.slice(0, n);
            const typing = n < a.text.length && t >= a.at;
            const caret = typing || (t >= a.at && Math.floor(t * 2.2) % 2 === 0 && t - a.at < a.text.length * 0.045 + 1.2);
            a.el.textContent = shown + (caret ? "▍" : "");
            a.el.style.opacity = t >= a.at ? "1" : "0";
            break;
          }
        }
        if (a.spot) {
          // Brief glow when an item is named, so the eye follows the voice.
          const g = t < a.at ? 0 : Math.max(0, 1 - Math.max(0, t - a.at - 0.9) / 0.6) * clamp01((t - a.at) / 0.25);
          a.el.style.boxShadow = g > 0 ? `0 0 0 ${3 * g}px rgba(${hl},${0.9 * g}), 0 18px 60px rgba(${hl},${0.28 * g})` : "none";
        }
      }
    });
    w.drawBackdrop?.(t);
    return Promise.all(loading);
  };
}

/**
 * A picture's camera at progress p (0 to 1): a zoom from 1 to 1 + amt (in) or back (out), or a pan or tilt across
 * the overflow a constant 1 + amt zoom leaves, so the picture's edges never come into view.
 */
function camera(move: string, amt: number, p: number): string {
  if (move === "in") return `scale(${(1 + amt * p).toFixed(5)})`;
  if (move === "out") return `scale(${(1 + amt * (1 - p)).toFixed(5)})`;
  const s = 1 + amt, room = (amt / (2 * s)) * 100 * 0.95; // percent of the img's own size, inside its overflow
  const d = ((2 * p - 1) * room).toFixed(4);
  // The camera moves; the picture goes the other way: panning left brings the picture's left side into view.
  const shift = move === "left" ? `translateX(${d}%)` : move === "right" ? `translateX(${-Number(d)}%)` : move === "up" ? `translateY(${d}%)` : `translateY(${-Number(d)}%)`;
  return `scale(${s}) ${shift}`;
}

/** A draw element's shapes, each set to pathLength 1 and dashed once so the dash offset alone reveals the stroke. */
function strokesOf(el: HTMLElement): SVGGeometryElement[] {
  const all = [...(el.matches(SHAPES) ? [el] : []), ...Array.from(el.querySelectorAll(SHAPES))] as unknown as SVGGeometryElement[];
  for (const g of all) { g.setAttribute("pathLength", "1"); g.style.strokeDasharray = "1 1"; g.style.strokeDashoffset = "1"; }
  return all;
}

/** Waits for backdrop.mjs to report in, when the page loads it. A module that never runs becomes a bootError. */
function backdropReady(w: Win): Promise<void> {
  // #stage's marker is parsed before render.js runs; the module's own script tag, after it, may not be yet.
  if (!document.getElementById("stage")?.hasAttribute("data-backdrop") || w.drawBackdrop || w.bootError) return Promise.resolve();
  return new Promise((res) => {
    // Boot only: frames never use timers. 10 s is far past a working load, and inside capture's 15 s wait.
    const timer = setTimeout(() => { w.bootError ??= "backdrop failed to start: backdrop.mjs did not run"; res(); }, 10000);
    addEventListener("oncue-backdrop", () => { clearTimeout(timer); res(); }, { once: true });
  });
}

/** Viewport rect of everything inside el: a Range for text at any depth, plus every element's own box. */
function extent(el: Element): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = [...Array.from(range.getClientRects()), ...Array.from(el.querySelectorAll("*"), (e) => e.getBoundingClientRect())]
    .filter((r) => r.width > 0 || r.height > 0);
  const left = Math.min(...rects.map((r) => r.left)), top = Math.min(...rects.map((r) => r.top));
  return new DOMRect(left, top, Math.max(...rects.map((r) => r.right)) - left, Math.max(...rects.map((r) => r.bottom)) - top);
}

/**
 * How much of a portrait html beat's safe area its content spans top to bottom, 0 to 1, in whole hundredths.
 * Counts text, pictures and every element that paints a fill or border, but not one covering nearly the whole
 * box: that is the beat's background, and counting it would hide the empty space it sits behind. Layout
 * wrappers that paint nothing don't count either, however far they stretch: only text nodes' own line boxes
 * are taken, never an element's box through the Range.
 */
function fillOf(box: HTMLElement, b: DOMRect, k: number): number {
  // A probe resolves each inset as a length, so calc() and other units work; a missing one gives 0. It reads them
  // as widths because the kit lays them out as padding, and a percentage padding resolves against the box's width.
  // Every box property is set !important so no beat or kit rule can restyle it.
  const probe = document.createElement("div");
  const inset = (v: string): number => {
    probe.style.cssText = ["position:absolute", "display:block", "visibility:hidden", "margin:0", "padding:0", "border:0",
      "box-sizing:content-box", "min-width:0", "max-width:none", "height:0", `width:var(${v},0px)`].join(" !important;") + " !important";
    return probe.offsetWidth * k;
  };
  box.append(probe);
  const top = b.top + inset("--safe-t"), bottom = b.bottom - inset("--safe-b");
  probe.remove();
  const clear = (c: string): boolean => /^rgba\(.*, 0\)$|\/\s*0\)$|^transparent$/.test(c);
  const paints = (e: Element): boolean => {
    if (e instanceof HTMLImageElement || e instanceof SVGSVGElement || e instanceof HTMLCanvasElement) return true;
    const s = getComputedStyle(e);
    return s.backgroundImage !== "none" || !clear(s.backgroundColor) ||
      ["top", "right", "bottom", "left"].some((side) => parseFloat(s.getPropertyValue(`border-${side}-width`)) > 0 && !clear(s.getPropertyValue(`border-${side}-color`)));
  };
  const text: DOMRect[] = [];
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.textContent?.trim()) continue;
    range.selectNodeContents(n);
    text.push(...Array.from(range.getClientRects()));
  }
  const rects = [...text, ...Array.from(box.querySelectorAll("*")).filter(paints).map((e) => e.getBoundingClientRect())]
    .filter((r) => (r.width > 0 || r.height > 0) && !(r.width >= b.width * 0.9 && r.height >= b.height * 0.9));
  if (!rects.length || bottom <= top) return 0;
  const from = Math.max(top, Math.min(...rects.map((r) => r.top))), to = Math.min(bottom, Math.max(...rects.map((r) => r.bottom)));
  return Math.max(0, Math.floor(((to - from) / (bottom - top)) * 100) / 100);
}

/**
 * True when the page has a cover wash (theme.wash) and an html beat hides it: the beat's box, or anything in it
 * spanning 90% or more of the box each way, paints a solid background. The wash is the series' look, so a beat that
 * covers it should say so.
 * ponytail: any background image counts as solid, and so does a colour the browser reports in a form other than
 * rgb()/rgba(); read the gradient's stops if a see-through one is ever flagged.
 */
function coversWash(box: HTMLElement, b: DOMRect): boolean {
  if (!document.querySelector(".oc-wash")) return false;
  return [box, ...Array.from(box.querySelectorAll("*"))].some((e) => {
    const r = e.getBoundingClientRect();
    if (r.width < b.width * 0.9 || r.height < b.height * 0.9) return false;
    const s = getComputedStyle(e);
    // Not visibility: the guard runs before the first frame, when every scene is still hidden.
    if (s.display === "none" || Number(s.opacity) < 0.9) return false;
    if (s.backgroundImage !== "none") return true;
    const m = /^rgba?\(([^)]+)\)$/.exec(s.backgroundColor);
    return !m || Number(m[1]!.split(/[,/]/)[3] ?? 1) >= 0.9;
  });
}

/**
 * Fit guard: custom sizes reach layouts that were never drawn for them, so any scene whose content
 * overflows its .content/.center box (clipped to the frame) is scaled down around its own centre and
 * centred in the box. Runs once, before the first frame, so every frame stays a pure function of time.
 */
function fit(): Fit[] {
  return Array.from(document.querySelectorAll<HTMLElement>("#stage > section.scene"), (sc, i): Fit => {
    const box = sc.querySelector<HTMLElement>(".clip-text") ?? sc.querySelector<HTMLElement>(".content, .center, .free");
    if (!box) return { scene: i + 1, scale: 1, fits: true };
    const b = box.getBoundingClientRect();
    // Measured before any shrinking: a scene shrunk to fit is full, not empty.
    // Portrait only: a landscape kit sets its head beside its body, so a short vertical span there is not dead space.
    const portrait = !document.getElementById("stage")?.classList.contains("wide");
    const fill = { ...(portrait && box.classList.contains("free") && !box.classList.contains("clip-free") ? { fill: fillOf(box, b, b.height / box.offsetHeight) } : {}), ...(box.classList.contains("free") && coversWash(box, b) ? { covers: true } : {}) };
    const l = Math.max(0, b.left), t = Math.max(0, b.top), r = Math.min(innerWidth, b.right), btm = Math.min(innerHeight, b.bottom);
    const inside = (c: DOMRect): boolean => c.left >= l - 0.5 && c.top >= t - 0.5 && c.right <= r + 0.5 && c.bottom <= btm + 0.5;
    const c = extent(box);
    if (inside(c)) return { scene: i + 1, scale: 1, fits: true, ...fill };
    // Floor to 3 decimals so the reported scale is the applied one and never rounds up past the fit.
    const s = Math.floor(Math.min(1, (r - l) / c.width, (btm - t) / c.height) * 1000) / 1000;
    const k = b.width / box.offsetWidth; // viewport px per design px (the stage's scale)
    const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    box.style.transformOrigin = `${(cx - b.left) / k}px ${(cy - b.top) / k}px`;
    box.style.transform = `translate(${((l + r) / 2 - cx) / k}px, ${((t + btm) / 2 - cy) / k}px) scale(${s})`;
    return { scene: i + 1, scale: s, fits: inside(extent(box)), ...fill };
  });
}

(async function boot(): Promise<void> {
  const w = window as Win;
  const tl = w.TIMELINE;
  if (!tl) throw new Error("TIMELINE missing");
  // Measure with the real fonts, not the fallback: load every declared face first. A face that fails to load
  // falls back, as it always has, instead of stopping the page from starting.
  const faces: Promise<FontFace>[] = [];
  document.fonts.forEach((f) => { faces.push(f.load()); });
  await Promise.allSettled(faces);
  // Before the first renderAt, so entrance offsets (drops, 0.55 scale) don't inflate the measurement.
  w.FIT = fit();
  await backdropReady(w);
  if (w.bootError) return;
  w.renderAt = setup(tl);
  await w.renderAt(0);
  w.ready = true;
})();
