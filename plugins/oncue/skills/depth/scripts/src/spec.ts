/** The shape of depth.json, checked at run time so a typo fails before a browser starts. */
export type Vec3 = readonly [number, number, number];
export interface Part { stl: string; color: string; roughness?: number; metalness?: number; at: Vec3; explode: Vec3 }
export interface Camera { azimuth: readonly [number, number]; elevation: number; zoom: number; lift: number }
export interface Spec {
  width: number; height: number; background: string; duration: number; fps: number;
  explodeAt: number; explodeFor: number; camera: Camera; parts: readonly Part[]; stills: readonly number[];
}

const fail = (path: string, want: string): never => { throw new Error(`depth.json: ${path} must be ${want}`); };
const obj = (v: unknown, p: string): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : fail(p, "an object");
const num = (v: unknown, p: string): number => (typeof v === "number" && Number.isFinite(v) ? v : fail(p, "a number"));
const pos = (v: unknown, p: string): number => (num(v, p) > 0 ? (v as number) : fail(p, "above 0"));
const str = (v: unknown, p: string): string => (typeof v === "string" && v !== "" ? v : fail(p, "a non-empty string"));
const arr = (v: unknown, p: string): unknown[] => (Array.isArray(v) ? v : fail(p, "a list"));
const vec = (v: unknown, p: string): Vec3 => {
  const a = arr(v, p);
  return a.length === 3 ? [num(a[0], p), num(a[1], p), num(a[2], p)] : fail(p, "three numbers");
};

export function parseSpec(input: unknown): Spec {
  const s = obj(input, "the file"), c = obj(s["camera"], "camera"), az = arr(c["azimuth"], "camera.azimuth");
  const parts = arr(s["parts"], "parts").map((raw, i): Part => {
    const o = obj(raw, `parts[${i}]`);
    return {
      stl: str(o["stl"], `parts[${i}].stl`), color: str(o["color"], `parts[${i}].color`),
      at: vec(o["at"], `parts[${i}].at`), explode: vec(o["explode"], `parts[${i}].explode`),
      roughness: o["roughness"] === undefined ? 0.55 : num(o["roughness"], `parts[${i}].roughness`),
      metalness: o["metalness"] === undefined ? 0 : num(o["metalness"], `parts[${i}].metalness`),
    };
  });
  if (parts.length === 0) fail("parts", "at least one part");
  return {
    width: pos(s["width"], "width"), height: pos(s["height"], "height"), background: str(s["background"], "background"),
    duration: pos(s["duration"], "duration"), fps: pos(s["fps"], "fps"),
    explodeAt: num(s["explodeAt"], "explodeAt"), explodeFor: pos(s["explodeFor"], "explodeFor"),
    camera: { azimuth: [num(az[0], "camera.azimuth"), num(az[1], "camera.azimuth")], elevation: num(c["elevation"], "camera.elevation"), zoom: pos(c["zoom"], "camera.zoom"), lift: c["lift"] === undefined ? 0 : num(c["lift"], "camera.lift") },
    parts, stills: arr(s["stills"], "stills").map((t) => num(t, "stills")),
  };
}
