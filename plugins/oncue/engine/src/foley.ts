/**
 * Foley: short sound effects placed on a video's cue words and scene changes, read from a `foley.json` beside
 * short.json and mixed over the voiceover (and any background music) by `video --foley`.
 *
 * The effects themselves are rendered once, by the foley skill with earshot, into files the kit names. The engine
 * never renders a sound: it places each file so its sync point (its first sample, or its loudest moment for a whoosh
 * or a hit) lands on the moment, at the kit's level. Placement is worked out from the timeline on every render, so a
 * new voiceover or a changed cue moves the sounds with it.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { Scene, SceneKind } from "./spec";
import type { Timeline } from "./timeline";

/** How a take lines up with its moment: its first sample, or its loudest one. */
export type Align = "onset" | "peak";

export interface KitSound {
  /** The audio file, relative to foley.json. */
  file: string;
  /** dB applied to the file as it is (earshot renders at about -14 LUFS). */
  gain: number;
  align: Align;
  /** Seconds from the file's start to its loudest sample, measured when it was rendered. Needed for `peak`. */
  peak: number;
  /** Optional low-pass in Hz, to take the hiss out of a noisy whoosh. */
  lowpass?: number;
  /** Optional cut-off in seconds for a long tail. */
  maxSeconds?: number;
}

/** A role name from the kit, or null for silence. */
export type RoleRef = string | null;

export interface Foley {
  foley: 1;
  kit: Record<string, KitSound>;
  /** The role played on every scene change after the first, or null for none. */
  transition: RoleRef;
  /** Role per slot, by slot id or its prefix without the number (`item`, `tile`, `turn`): overrides the defaults. */
  slots: Record<string, RoleRef>;
  /** Per beat, 1-based as `check` prints them: slot id (or `transition`) to role or null; `"*": null` mutes the beat. */
  beats: Record<string, Record<string, RoleRef>>;
  /** The same role is not played again within this many seconds: a busy grid gets one tick, not six in a burst. */
  minGap: number;
}

/** A take on the timeline. */
export interface Placement {
  role: string;
  /** Beat number, 1-based. */
  beat: number;
  /** The slot id, or `transition`. */
  slot: string;
  /** The moment, seconds from the start of the video. */
  at: number;
  /** Where the file starts so its sync point lands on `at`, never before 0. */
  start: number;
  /** Seconds cut from the front of the file when its sync point comes later than `at` (an early hit), so it still lands on `at`. */
  trim: number;
  gain: number;
}

/** The scene change lands about 0.1 s in: the outgoing scene fades from 0.12 s before the change, the next in over 0.4 s. */
export const TRANSITION_OFFSET = 0.1;
export const DEFAULT_MIN_GAP = 0.25;

/**
 * The default role for a slot, by its id prefix. Kept sparse on purpose: a headline hit to open, a tick when a card,
 * row, step or tile lands, a pop when a chat message appears, and a success sound on the call to action. Subtitles,
 * kickers, captions, html cues and the beat's first word (`line`) get nothing.
 */
export function defaultRole(slot: string, kind: SceneKind): string | null {
  if (kind === "html") return null;
  const base = slotBase(slot);
  if (kind === "hook" && slot === "headline") return "title";
  if (kind === "cta" && slot === "pill") return "success";
  if (base === "turn" || (kind === "code" && slot === "review")) return "pop";
  if (["item", "tile", "step", "row", "moment"].includes(base) || ["card", "result", "media", "image"].includes(slot) || (kind === "code" && slot === "code")) return "tick";
  return null;
}

/**
 * Whether the element behind a slot is on screen. `cues.ts` lists optional slots (a CTA's pill, a steps scene's
 * result, a hook's sub) whether or not the scene has them, and the timeline still gives each a time, so a sound
 * there would play over nothing.
 */
export function slotShown(scene: Scene, slot: string): boolean {
  switch (scene.kind) {
    case "hook": return slot !== "sub" || scene.sub !== undefined;
    case "card": return (slot !== "meta" || scene.card.meta !== undefined) && (slot !== "tags" || (scene.card.tags?.length ?? 0) > 0);
    case "steps": return slot !== "result" || scene.result !== undefined;
    case "image": case "screen": return slot !== "caption" || scene.caption !== undefined;
    case "picture": return (slot !== "title" || scene.title !== undefined) && (slot !== "caption" || scene.caption !== undefined) && (slot !== "camera" || scene.camera !== undefined);
    case "code": return (slot !== "focus" || scene.code.some((l) => l.focus)) && (slot !== "review" || scene.review != null) && (slot !== "caption" || scene.caption != null);
    case "clip": return slot !== "caption" || scene.caption !== undefined;
    case "cta": return (slot !== "pill" || scene.pill !== undefined) && (slot !== "sub" || scene.sub !== undefined) && (slot !== "follow" || scene.follow !== undefined);
    default: return true;
  }
}

/** `item3` → `item`; ids without a number are their own base. */
export const slotBase = (slot: string): string => slot.replace(/\d+$/, "");

/** Reads and validates foley.json. Every message names the field, so a hand edit is easy to fix. */
export function loadFoley(path: string): { foley: Foley; dir: string } {
  const file = resolve(path);
  if (!existsSync(file)) throw new Error(`No such foley file: ${file}`);
  let raw: unknown;
  try { raw = JSON.parse(readFileSync(file, "utf8")); } catch (e) { throw new Error(`foley.json: not valid JSON (${(e as Error).message})`); }
  const dir = dirname(file);
  const o = obj(raw, "foley.json");
  if (o["foley"] !== 1) throw new Error("foley.json foley: must be 1 (the schema version)");
  const kitRaw = obj(o["kit"], "foley.json kit");
  const kit: Record<string, KitSound> = {};
  for (const [role, v] of Object.entries(kitRaw)) {
    const p = `foley.json kit.${role}`;
    const s = obj(v, p);
    const f = str(s["file"], `${p}.file`);
    if (!existsSync(resolve(dir, f))) throw new Error(`${p}.file: no such file ${resolve(dir, f)}`);
    const align = s["align"] ?? "onset";
    if (align !== "onset" && align !== "peak") throw new Error(`${p}.align: must be onset or peak`);
    const sound: KitSound = { file: f, gain: num(s["gain"] ?? 0, `${p}.gain`, -60, 12), align, peak: num(s["peak"] ?? 0, `${p}.peak`, 0, 30) };
    if (s["lowpass"] !== undefined) sound.lowpass = num(s["lowpass"], `${p}.lowpass`, 200, 20000);
    if (s["maxSeconds"] !== undefined) sound.maxSeconds = num(s["maxSeconds"], `${p}.maxSeconds`, 0.05, 30);
    if (sound.align === "peak" && sound.maxSeconds !== undefined && sound.maxSeconds <= sound.peak) {
      throw new Error(`${p}.maxSeconds: must be longer than its peak (${sound.peak} s), or the cut-off removes the moment it is placed by`);
    }
    kit[role] = sound;
  }
  const role = (v: unknown, p: string): RoleRef => {
    if (v === null) return null;
    const r = str(v, p);
    if (!(r in kit)) throw new Error(`${p}: "${r}" is not in the kit; use one of ${Object.keys(kit).join(", ") || "(empty kit)"} or null`);
    return r;
  };
  const roles = (v: unknown, p: string): Record<string, RoleRef> =>
    Object.fromEntries(Object.entries(obj(v ?? {}, p)).map(([k, r]) => [k, role(r, `${p}.${k}`)]));
  const beatsRaw = obj(o["beats"] ?? {}, "foley.json beats");
  const beats: Record<string, Record<string, RoleRef>> = {};
  for (const [n, v] of Object.entries(beatsRaw)) {
    if (!/^[1-9]\d*$/.test(n)) throw new Error(`foley.json beats.${n}: beats are numbered from 1, as check prints them`);
    beats[n] = roles(v, `foley.json beats.${n}`);
  }
  const foley: Foley = {
    foley: 1,
    kit,
    transition: "transition" in o ? role(o["transition"], "foley.json transition") : ("whoosh" in kit ? "whoosh" : null),
    slots: roles(o["slots"], "foley.json slots"),
    beats,
    minGap: num(o["minGap"] ?? DEFAULT_MIN_GAP, "foley.json minGap", 0, 5),
  };
  return { foley, dir };
}

/**
 * Every take, in time order. A beat override wins over `slots`, which wins over the defaults; a role the kit lacks
 * is skipped, so a kit without a pop simply leaves chat turns quiet. Beats past the end of the spec are reported.
 */
export function placeFoley(tl: Pick<Timeline, "scenes">, scenes: readonly Scene[], foley: Foley): { placements: Placement[]; warnings: string[] } {
  const warnings: string[] = [];
  for (const n of Object.keys(foley.beats)) {
    if (Number(n) > tl.scenes.length) warnings.push(`foley.json beats.${n}: the video has ${tl.scenes.length} beats`);
  }
  const wanted: { role: string; beat: number; slot: string; at: number }[] = [];
  tl.scenes.forEach((scene, i) => {
    const beat = i + 1;
    const own = foley.beats[String(beat)] ?? {};
    if (own["*"] === null) return;
    const pick = (slot: string, fallback: string | null): string | null => {
      if (slot in own) return own[slot] ?? null;
      const base = slotBase(slot);
      if (slot in foley.slots) return foley.slots[slot] ?? null;
      if (base in foley.slots) return foley.slots[base] ?? null;
      return fallback;
    };
    if (i > 0) {
      const r = "transition" in own ? own["transition"] ?? null : foley.transition;
      if (r) wanted.push({ role: r, beat, slot: "transition", at: scene.start + TRANSITION_OFFSET });
    }
    const sc = scenes[i];
    const kind: SceneKind = sc?.kind ?? "html";
    for (const [slot, at] of Object.entries(scene.cues)) {
      if (slot === "line" || (sc && !slotShown(sc, slot))) continue;
      const r = pick(slot, defaultRole(slot, kind));
      if (r) wanted.push({ role: r, beat, slot, at });
    }
  });
  wanted.sort((a, b) => a.at - b.at);
  const last = new Map<string, number>();
  const placements: Placement[] = [];
  for (const w of wanted) {
    const sound = foley.kit[w.role];
    if (!sound) continue;
    const prev = last.get(w.role);
    if (prev !== undefined && w.at - prev < foley.minGap) continue;
    last.set(w.role, w.at);
    const sync = sound.align === "peak" ? sound.peak : 0;
    placements.push({ ...w, at: round3(w.at), start: round3(Math.max(0, w.at - sync)), trim: round3(Math.max(0, sync - w.at)), gain: sound.gain });
  }
  return { placements, warnings };
}

/**
 * The ffmpeg inputs and filter that turn placements into one stereo stream labelled `[fx]`. Each kit file is one
 * input, numbered from `first`; it is cleaned once (a 5 ms fade in and 60 ms fade out so no take clicks, the
 * optional low-pass and cut-off) and split for its takes, each delayed to its start and set to its level.
 */
export function foleyGraph(foley: Foley, dir: string, placements: readonly Placement[], first: number): { inputs: string[]; filter: string } | null {
  const roles = [...new Set(placements.map((p) => p.role))];
  if (!roles.length) return null;
  const inputs: string[] = [];
  const chains: string[] = [];
  const takes: string[] = [];
  roles.forEach((role, r) => {
    const s = foley.kit[role]!;
    const mine = placements.filter((p) => p.role === role);
    inputs.push("-i", resolve(dir, s.file));
    const clean = [
      "aresample=44100", "aformat=sample_fmts=fltp:channel_layouts=stereo",
      ...(s.maxSeconds ? [`atrim=0:${s.maxSeconds}`] : []),
      ...(s.lowpass ? [`lowpass=f=${s.lowpass}`] : []),
      "afade=t=in:d=0.005", "areverse", "afade=t=in:d=0.06", "areverse",
    ].join(",");
    const labels = mine.map((_, k) => `[f${r}_${k}]`);
    chains.push(`[${first + r}:a]${clean},asplit=${mine.length}${labels.join("")}`);
    mine.forEach((p, k) => {
      const out = `[t${r}_${k}]`;
      // A front trim cuts off the take's 5 ms fade in, so it gets a new one at the cut.
      const cut = p.trim > 0 ? `atrim=start=${p.trim},asetpts=PTS-STARTPTS,afade=t=in:d=0.005,` : "";
      chains.push(`${labels[k]}${cut}adelay=${Math.round(p.start * 1000)}:all=1,volume=${p.gain}dB${out}`);
      takes.push(out);
    });
  });
  chains.push(takes.length === 1 ? `${takes[0]}anull[fx]` : `${takes.join("")}amix=inputs=${takes.length}:duration=longest:normalize=0[fx]`);
  return { inputs, filter: chains.join(";") };
}

/**
 * Lays the effects over a finished base graph (voice, music, or the silent track) whose output is `[a]`. The base
 * is made stereo (a mono voice copied to both channels, as the music mix does, so it keeps its level), mixed with
 * `[fx]` without normalizing, and limited at the music mix's -1.5 dBFS ceiling.
 */
export function withFoley(base: { inputs: string[]; filter: string }, fx: { inputs: string[]; filter: string }, monoBase: boolean): { inputs: string[]; filter: string } {
  const stereo = monoBase ? "pan=stereo|c0=c0|c1=c0" : "aformat=channel_layouts=stereo";
  return {
    inputs: [...base.inputs, ...fx.inputs],
    filter: `${base.filter.replace(/\[a\]$/, "[base]")};${fx.filter};[base]aresample=44100,${stereo}[b];` +
      `[b][fx]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.841:level=false[a]`,
  };
}

/** How many inputs a graph's argument list opens. */
export const inputCount = (args: readonly string[]): number => args.filter((a) => a === "-i").length;

const round3 = (n: number): number => Math.round(n * 1000) / 1000;

function obj(v: unknown, path: string): Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Error(`${path}: must be an object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, path: string): string {
  if (typeof v !== "string" || !v.trim()) throw new Error(`${path}: must be a non-empty string`);
  return v;
}
function num(v: unknown, path: string, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new Error(`${path}: must be a number from ${min} to ${max}`);
  return v;
}
