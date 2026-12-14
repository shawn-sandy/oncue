// @ts-check
/**
 * Tracks whether a video's talking-head clip still matches its voiceover and its project's host.
 *
 *   node <skills>/host/scripts/host-clip.mjs check  <video folder>
 *   node <skills>/host/scripts/host-clip.mjs record <video folder> --model <model> [--flow <flow_id>]
 *
 * `check` prints `current`, `stale: <reason>` or `missing: <what>`, and exits 0 only when current.
 * `record` writes host-clip.json beside short.json from the files as they are now.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * @typedef {{ name: string, image: string, voiceId: string, style: "photoreal" | "illustrated", model?: string, source?: "generated" | "recorded", disclose?: boolean }} HostConfig
 * @typedef {{ voiceover: string, host: string, clip: string, model: string, flow?: string, recorded: string }} ClipRecord
 * @typedef {{ state: "current" } | { state: "stale", reason: string } | { state: "missing", what: string }} ClipState
 */

/** @param {string} file */
const sha = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

/**
 * The project's host folder for a video folder: `projects/<project>/videos/<video>/` → `projects/<project>/host/`.
 * A video folder outside that layout keeps its host in its own `host/` folder.
 * @param {string} video
 */
export function hostFolder(video) {
  const nested = resolve(video, "..", "..", "host");
  return existsSync(join(nested, "host.json")) ? nested : resolve(video, "host");
}

/** @param {string} dir @returns {HostConfig} */
export function loadHost(dir) {
  const host = /** @type {Partial<HostConfig>} */ (JSON.parse(readFileSync(join(dir, "host.json"), "utf8")));
  for (const key of /** @type {const} */ (["name", "image", "voiceId", "style"])) {
    if (typeof host[key] !== "string" || !host[key]) throw new Error(`host.json needs "${key}"`);
  }
  if (host.style !== "photoreal" && host.style !== "illustrated") throw new Error('host.json "style" is photoreal or illustrated');
  return /** @type {HostConfig} */ (host);
}

/** The host's identity for caching: its config and its portrait together. @param {string} dir */
function hostHash(dir) {
  const host = loadHost(dir);
  return createHash("sha256").update(readFileSync(join(dir, "host.json"))).update(readFileSync(join(dir, host.image))).digest("hex");
}

/** @param {string} video @returns {ClipState} */
export function clipState(video) {
  const dir = hostFolder(video);
  for (const [file, what] of /** @type {const} */ ([[join(dir, "host.json"), "host/host.json (design the host first)"], [join(video, "voiceover.mp3"), "voiceover.mp3 (record the voiceover first)"], [join(video, "host.mp4"), "host.mp4"], [join(video, "host-clip.json"), "host-clip.json"]])) {
    if (!existsSync(file)) return { state: "missing", what };
  }
  const record = /** @type {ClipRecord} */ (JSON.parse(readFileSync(join(video, "host-clip.json"), "utf8")));
  if (record.voiceover !== sha(join(video, "voiceover.mp3"))) return { state: "stale", reason: "the voiceover changed since the clip was made" };
  if (record.host !== hostHash(dir)) return { state: "stale", reason: "the host changed since the clip was made" };
  if (record.clip !== sha(join(video, "host.mp4"))) return { state: "stale", reason: "host.mp4 was replaced without being recorded" };
  return { state: "current" };
}

/** @param {string} video @param {{ model: string, flow?: string }} opts @returns {ClipRecord} */
export function recordClip(video, opts) {
  const dir = hostFolder(video);
  for (const file of [join(video, "voiceover.mp3"), join(video, "host.mp4")]) {
    if (!existsSync(file)) throw new Error(`${file} is missing`);
  }
  /** @type {ClipRecord} */
  const record = {
    voiceover: sha(join(video, "voiceover.mp3")),
    host: hostHash(dir),
    clip: sha(join(video, "host.mp4")),
    model: opts.model,
    ...(opts.flow ? { flow: opts.flow } : {}),
    recorded: new Date().toISOString(),
  };
  writeFileSync(join(video, "host-clip.json"), `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [command, folder, ...rest] = process.argv.slice(2);
  /** @param {string} name */
  const flag = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
  try {
    if (!folder || (command !== "check" && command !== "record")) throw new Error("usage: host-clip.mjs check|record <video folder> [--model <model>] [--flow <flow_id>]");
    const video = resolve(folder);
    if (command === "check") {
      const s = clipState(video);
      console.log(s.state === "current" ? "current" : s.state === "stale" ? `stale: ${s.reason}` : `missing: ${s.what}`);
      process.exitCode = s.state === "current" ? 0 : 1;
    } else {
      const model = flag("--model");
      if (!model) throw new Error("record needs --model <model>");
      const flow = flag("--flow");
      recordClip(video, flow ? { model, flow } : { model });
      console.log(`recorded ${join(video, "host-clip.json")}`);
    }
  } catch (e) {
    console.error(`host-clip: ${e instanceof Error ? e.message : e}`);
    process.exitCode = 2;
  }
}
