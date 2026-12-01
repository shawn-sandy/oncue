// @ts-check
/**
 * theme.backdrop "space" (and its quieter variant "calm"): a Three.js layer behind the scenes, driven by the timeline.
 * - each scene owns a point in space, and the camera travels to it as the scene starts
 * - every cue word fires a pulse: the scene's crystal swells and spins, a ring expands, the field brightens
 * - the visible scene tilts with the camera, so the cards and the 3D world move as one
 *
 * "calm" is for long landscape videos: a fifth of the particles, no rings, and half the camera sway, crystal spin and card tilt.
 *
 * Contract with render.ts: on success this sets window.drawBackdrop(t), which renderAt calls last; on any failure
 * it sets window.bootError. Either way it then dispatches "oncue-backdrop". Every frame is a pure function of t and
 * window.TIMELINE: no timers, no requestAnimationFrame, and a seeded RNG for the particles.
 */

/** @typedef {{ start: number; end: number; cues: Record<string, number> }} SceneTiming */
/** @typedef {Window & { TIMELINE?: { scenes: SceneTiming[] }; drawBackdrop?: (t: number) => void; bootError?: string }} Win */

const w = /** @type {Win} */ (window);

/** Distance between scene anchors along -z: far enough that the camera never flies through a crystal. */
const STEP = 40;

/** Per-value look: particle count, whether cues send out rings, and a multiplier on sway, spin and card tilt. */
const LOOKS = { space: { particles: 5000, rings: true, speed: 1 }, calm: { particles: 1000, rings: false, speed: 0.5 } };

/** Builds the layer. Imports are dynamic so a missing or blocked file becomes a bootError, not a silent hang. */
async function start() {
  const THREE = await import("./three.module.js");
  const { sceneAt, move, cueTimes, pulse, LEAVE } = await import("./beat.mjs");
  const tl = w.TIMELINE;
  if (!tl) throw new Error("TIMELINE missing");
  const N = tl.scenes.length;

  const css = getComputedStyle(document.documentElement);
  const col = (/** @type {string} */ v) => new THREE.Color(css.getPropertyValue(v).trim());
  const accent = col("--accent"), hl = col("--hl"), panel = col("--panel");

  // #stage is laid out at design size and scaled to the output: the canvas box is the design size, its buffer
  // the output pixels, so it is never scaled twice.
  const stage = /** @type {HTMLElement} */ (document.getElementById("stage"));
  const mode = LOOKS[/** @type {keyof typeof LOOKS} */ (stage.dataset.backdrop)] ?? LOOKS.space, speed = mode.speed;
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

  // A loose tunnel of points along the whole path, mostly accent with a few highlight sparks.
  const P = mode.particles, pos = new Float32Array(P * 3), pc = new Float32Array(P * 3);
  for (let j = 0; j < P; j++) {
    const a = rnd() * Math.PI * 2, r = 6 + rnd() * 22;
    pos.set([Math.cos(a) * r, Math.sin(a) * r * 1.4, 20 - rnd() * (N * STEP + 40)], j * 3);
    const c = rnd() < 0.18 ? hl : accent;
    pc.set([c.r, c.g, c.b], j * 3);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pg.setAttribute("color", new THREE.BufferAttribute(pc, 3));
  const pm = new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  scene.add(new THREE.Points(pg, pm));

  // One crystal per scene, off-centre below its anchor: solid facets plus a glowing wireframe.
  const crystals = Array.from({ length: N }, (_, i) => {
    const g = new THREE.Group();
    const geo = i % 3 === 0 ? new THREE.IcosahedronGeometry(3, 0) : i % 3 === 1 ? new THREE.OctahedronGeometry(3.2, 0) : new THREE.TorusKnotGeometry(2, 0.55, 90, 12);
    g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: panel, emissive: panel, emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.6, flatShading: true, transparent: true, opacity: 0.9 })));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.8 })));
    g.position.copy(anchor(i)).add(new THREE.Vector3(i % 2 ? -5 : 5, -6, -12));
    scene.add(g);
    return g;
  });

  // Rings for the three latest cues, expanding from the current crystal.
  const rings = Array.from({ length: mode.rings ? 3 : 0 }, () => {
    const m = new THREE.Mesh(new THREE.RingGeometry(2.9, 3.05, 96), new THREE.MeshBasicMaterial({ color: hl, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(m);
    return m;
  });

  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const key = new THREE.PointLight(hl, 400, 60);
  scene.add(key);
  const rim = new THREE.DirectionalLight(accent, 1.6);
  rim.position.set(-5, 8, 4);
  scene.add(rim);

  const cues = cueTimes(tl);
  const sceneEls = /** @type {HTMLElement[]} */ (Array.from(document.querySelectorAll("section.scene")));
  const v = new THREE.Vector3(), look = new THREE.Vector3();

  w.drawBackdrop = (t) => {
    const i = sceneAt(tl, t + LEAVE); // the scene the camera is heading to
    const m = move(tl, t);
    const from = anchor(Math.max(0, i - 1)), to = anchor(i);
    const swayX = Math.sin(t * 0.31 * speed) * 0.9 * speed, swayY = Math.cos(t * 0.23 * speed) * 0.6 * speed;
    look.lerpVectors(from, to, m);
    camera.position.copy(look).add(v.set(swayX, swayY, 14));
    camera.lookAt(look.add(v.set(0, -2, 0)));
    camera.rotation.z += Math.sin(m * Math.PI) * 0.12; // bank through the turn

    const p = pulse(cues, t);
    pm.size = 0.16 + 0.1 * p;
    pm.opacity = 0.45 + 0.35 * p;
    key.intensity = 300 + 900 * p;
    crystals.forEach((g, j) => {
      g.rotation.set(t * 0.21 * speed + j, t * 0.33 * speed + j * 2 + (j === i ? p * 0.6 * speed : 0), 0);
      g.scale.setScalar(1 + (j === i ? 0.18 * p : 0));
    });
    const here = /** @type {import("three").Group} */ (crystals[i]).position;
    key.position.copy(here).add(v.set(3, 4, 6));

    const past = cues.filter((c) => c <= t);
    rings.forEach((r, j) => {
      const c = past[past.length - 1 - j];
      const age = c === undefined ? Infinity : t - c;
      const mat = /** @type {import("three").MeshBasicMaterial} */ (r.material);
      mat.opacity = Math.max(0, 1 - age / 1.3) * 0.8;
      r.visible = mat.opacity > 0;
      r.position.copy(here);
      r.lookAt(camera.position);
      r.scale.setScalar(1 + Math.min(age, 2) * 4);
    });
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
