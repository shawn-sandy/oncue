// @ts-check
/**
 * theme.backdrop "space" (and its quieter variants "calm" and "drift", below): a Three.js particle field behind the scenes, driven by the timeline.
 * - each scene owns a point in space, and the camera travels to it as the scene starts
 * - every cue word fires a pulse: the particles swell and brighten
 * - the visible scene tilts with the camera, so the cards and the field move as one
 * - with theme.transition "blur", the field defocuses during each move (larger, dimmer points) as the cards blur
 *
 * It adds no 3D objects of its own: the cards are the subject, the field is only depth and motion.
 * "calm" is for long landscape videos: a fifth of the particles, and half the camera sway and card tilt.
 * "drift" is the quietest: a sparse field of soft points around a fixed camera, turning slowly. No camera travel,
 * no cue pulse and no card tilt, so nothing in it competes with the cards.
 *
 * Contract with render.ts: on success this sets window.drawBackdrop(t), which renderAt calls last; on any failure
 * it sets window.bootError. Either way it then dispatches "oncue-backdrop". Every frame is a pure function of t and
 * window.TIMELINE: no timers, no requestAnimationFrame, and a seeded RNG for the particles.
 */

/** @typedef {{ start: number; end: number; cues: Record<string, number> }} SceneTiming */
/** @typedef {Window & { TIMELINE?: { scenes: SceneTiming[] }; drawBackdrop?: (t: number) => void; bootError?: string }} Win */

const w = /** @type {Win} */ (window);

/** Distance between scene anchors along -z. */
const STEP = 40;

/** Per-value look: particle count and a multiplier on sway and card tilt. */
const LOOKS = { space: { particles: 5000, speed: 1, drift: false }, calm: { particles: 1000, speed: 0.5, drift: false }, drift: { particles: 700, speed: 1, drift: true } };

/** Builds the layer. Imports are dynamic so a missing or blocked file becomes a bootError, not a silent hang. */
async function start() {
  const THREE = await import("./three.module.js");
  const { sceneAt, move, cueTimes, pulse, defocus, LEAVE } = await import("./beat.mjs");
  const tl = w.TIMELINE;
  if (!tl) throw new Error("TIMELINE missing");
  const N = tl.scenes.length;

  const css = getComputedStyle(document.documentElement);
  const col = (/** @type {string} */ v) => new THREE.Color(css.getPropertyValue(v).trim());
  const accent = col("--accent"), hl = col("--hl");

  // #stage is laid out at design size and scaled to the output: the canvas box is the design size, its buffer
  // the output pixels, so it is never scaled twice.
  const stage = /** @type {HTMLElement} */ (document.getElementById("stage"));
  const mode = LOOKS[/** @type {keyof typeof LOOKS} */ (stage.dataset.backdrop)] ?? LOOKS.space, speed = mode.speed;
  const blur = stage.dataset.transition === "blur";
  const SW = stage.offsetWidth, SH = stage.offsetHeight, k = stage.getBoundingClientRect().width / SW;
  const canvas = document.createElement("canvas");
  canvas.id = "backdrop";
  canvas.style.cssText = `position:absolute;left:0;top:0;width:${SW}px;height:${SH}px`;
  stage.insertBefore(canvas, document.getElementById("progress"));

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  if (!renderer.getContext()) throw new Error("no WebGL context");
  renderer.setPixelRatio(1);
  renderer.setSize(Math.round(SW * k), Math.round(SH * k), false);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(col("--ground"), 0.035);
  const camera = new THREE.PerspectiveCamera(55, SW / SH, 0.1, 300);

  // mulberry32: the same particles on every run.
  let seed = 7;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const anchor = (/** @type {number} */ i) => new THREE.Vector3(Math.sin(i * 1.7) * 6, Math.cos(i * 1.3) * 4, -i * STEP);

  // A loose tunnel of points along the whole path (drift: a shell around the fixed camera's view), mostly accent
  // with a few highlight sparks.
  const P = mode.particles, pos = new Float32Array(P * 3), pc = new Float32Array(P * 3);
  for (let j = 0; j < P; j++) {
    const a = rnd() * Math.PI * 2, r = 6 + rnd() * 22;
    pos.set(mode.drift ? [(rnd() - 0.5) * 50, (rnd() - 0.5) * 60, -rnd() * 40] : [Math.cos(a) * r, Math.sin(a) * r * 1.4, 20 - rnd() * (N * STEP + 40)], j * 3);
    const c = rnd() < 0.18 ? hl : accent;
    pc.set([c.r, c.g, c.b], j * 3);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pg.setAttribute("color", new THREE.BufferAttribute(pc, 3));
  // Round, soft-edged points: square ones read as blocks once the blur transition enlarges them.
  const dot = document.createElement("canvas");
  dot.width = dot.height = 64;
  const g = /** @type {CanvasRenderingContext2D} */ (dot.getContext("2d")), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "#fff"); grad.addColorStop(0.45, "rgba(255,255,255,0.85)"); grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const pm = new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  const field = new THREE.Points(pg, pm);
  scene.add(field);

  const cues = cueTimes(tl);
  const sceneEls = /** @type {HTMLElement[]} */ (Array.from(document.querySelectorAll("section.scene")));
  const v = new THREE.Vector3(), look = new THREE.Vector3();

  if (mode.drift) {
    camera.position.set(0, 0, 14);
    camera.lookAt(0, 0, -10);
    w.drawBackdrop = (t) => {
      // A slow turn and sway: about 2 degrees a second, so the field reads as depth, never as motion to follow.
      field.rotation.set(Math.sin(t * 0.07) * 0.08, t * 0.035, 0);
      const f = blur ? defocus(tl, t) : 0;
      pm.size = 0.14 + 0.45 * f;
      pm.opacity = 0.32 * (1 - 0.6 * f);
      renderer.render(scene, camera);
    };
    return;
  }

  w.drawBackdrop = (t) => {
    const i = sceneAt(tl, t + LEAVE); // the scene the camera is heading to
    const m = move(tl, t);
    const from = anchor(Math.max(0, i - 1)), to = anchor(i);
    const swayX = Math.sin(t * 0.31 * speed) * 0.9 * speed, swayY = Math.cos(t * 0.23 * speed) * 0.6 * speed;
    look.lerpVectors(from, to, m);
    camera.position.copy(look).add(v.set(swayX, swayY, 14));
    camera.lookAt(look.add(v.set(0, -2, 0)));
    camera.rotation.z += Math.sin(m * Math.PI) * 0.12; // bank through the turn

    const p = pulse(cues, t), f = blur ? defocus(tl, t) : 0;
    pm.size = 0.16 + 0.1 * p + 0.45 * f;
    pm.opacity = (0.45 + 0.35 * p) * (1 - 0.6 * f);
    renderer.render(scene, camera);

    // Cards follow the camera. render.ts set each scene's transform earlier in this frame; this appends to it.
    for (const el of sceneEls) {
      if (el.style.visibility === "hidden") continue;
      el.style.transform += ` perspective(1800px) rotateY(${(-swayX * 2.2 - (1 - m) * 14 * speed).toFixed(3)}deg) rotateX(${(swayY * 1.8).toFixed(3)}deg)`;
    }
  };
}

start().catch((e) => { w.bootError = `backdrop failed to start: ${e instanceof Error ? e.message : String(e)}`; })
  .finally(() => window.dispatchEvent(new Event("oncue-backdrop")));
