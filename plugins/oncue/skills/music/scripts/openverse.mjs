// @ts-check
/**
 * Finds ready-made background music for an OnCue video on Openverse (api.openverse.org), the openly licensed media
 * search, and fetches the track the person picks. Only CC0 and CC BY music is searched: both allow commercial use and
 * changes, and putting music under a video counts as an adaptation, so no-derivatives tracks are never offered, and
 * share-alike tracks are left out because they would put the whole video under the track's license. No key needed.
 *
 *   node <skills>/music/scripts/openverse.mjs search --query "upbeat electronic" [--seconds 75] [--folder <project>] [--count 3]
 *   node <skills>/music/scripts/openverse.mjs fetch <id> --folder <project>
 *
 * search prints the best `count` tracks at least as long as the video, as JSON: id, title, creator, seconds, license,
 * source, page (the track's page, to listen to) and audio (the file). The video length comes from --seconds, or from
 * <project>/build/timeline.json when a render or stills run wrote one.
 * fetch downloads one track to <project>/music.<ext> and writes <project>/music.json with its credit line; it refuses
 * to overwrite either file. It never runs without the person having picked the track.
 */
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const API = "https://api.openverse.org/v1/audio/";
/** Licenses offered: both allow commercial use and changes without share-alike. */
export const LICENSES = ["cc0", "by"];

/**
 * @typedef {{ id: string; title?: string | null; creator?: string | null; creator_url?: string | null; url?: string | null;
 *   foreign_landing_url?: string | null; license: string; license_version?: string | null; license_url?: string | null;
 *   duration?: number | null; filetype?: string | null; filesize?: number | null; source?: string | null; mature?: boolean;
 *   attribution?: string | null }} Hit
 * @typedef {{ id: string; title: string; creator: string; seconds: number; license: string; licenseUrl: string;
 *   source: string; page: string; audio: string; filetype: string; credit: string }} Track
 */

/** The search URL: music only, the allowed licenses, safe results, a full page to choose from. */
export function searchUrl(/** @type {string} */ query) {
  const q = new URLSearchParams({ q: query, category: "music", license: LICENSES.join(","), mature: "false", page_size: "20" });
  return `${API}?${q}`;
}

/** The credit line for a video description. CC0 needs none; it is still kind, and it records where the track came from. */
export function creditLine(/** @type {Hit} */ h) {
  const name = (h.license === "cc0" ? "CC0" : `CC ${h.license.toUpperCase()}`) + (h.license_version ? ` ${h.license_version}` : "");
  const by = h.creator ? ` by ${h.creator}` : "";
  return `Music: "${h.title ?? "Untitled"}"${by}, ${name}${h.license_url ? ` (${h.license_url})` : ""}, via ${h.foreign_landing_url ?? "Openverse"}`;
}

/** Openverse reports duration in milliseconds; a missing one is unknown, not zero. */
const secondsOf = (/** @type {Hit} */ h) => (typeof h.duration === "number" && h.duration > 0 ? h.duration / 1000 : NaN);

/**
 * Keep only usable tracks, longest-fitting first: an allowed license, a downloadable file, not mature, and at least
 * `minSeconds` long so the engine never has to loop it. Order otherwise follows Openverse's relevance.
 */
export function pickTracks(/** @type {Hit[]} */ hits, /** @type {number} */ minSeconds, count = 3) {
  /** @type {Track[]} */
  const out = [];
  for (const h of hits) {
    const seconds = secondsOf(h);
    if (!LICENSES.includes(h.license) || h.mature || !h.url || !(seconds >= minSeconds)) continue;
    out.push({
      id: h.id, title: h.title ?? "Untitled", creator: h.creator ?? "unknown", seconds: Math.round(seconds),
      license: h.license === "cc0" ? "CC0" : `CC BY${h.license_version ? ` ${h.license_version}` : ""}`,
      licenseUrl: h.license_url ?? "", source: h.source ?? "", page: h.foreign_landing_url ?? "", audio: h.url,
      filetype: h.filetype ?? "mp3", credit: creditLine(h),
    });
    if (out.length === count) break;
  }
  return out;
}

/** The video's length: --seconds, else the timeline a stills or video run wrote. */
export function videoSeconds(/** @type {string | undefined} */ seconds, /** @type {string | undefined} */ folder) {
  if (seconds !== undefined) {
    const n = Number(seconds);
    if (!seconds.trim() || !Number.isFinite(n) || n <= 0) throw new Error(`--seconds must be a positive number, got "${seconds}"`);
    return n;
  }
  const tl = folder ? join(resolve(folder), "build", "timeline.json") : "";
  if (tl && existsSync(tl)) {
    const d = /** @type {{ duration?: unknown }} */ (JSON.parse(readFileSync(tl, "utf8"))).duration;
    if (typeof d === "number" && d > 0) return d;
  }
  throw new Error("Pass --seconds, or --folder with a build/timeline.json (run stills first), so tracks shorter than the video are left out.");
}

/** fetch, with a network failure named by host: sandboxes often allow only package registries. */
async function reach(/** @type {string} */ url, /** @type {RequestInit} */ init = {}) {
  try { return await fetch(url, init); } catch (e) {
    const cause = e instanceof Error && e.cause instanceof Error ? `: ${e.cause.message}` : "";
    throw new Error(`Could not reach ${new URL(url).host}${cause}. This session's network may not allow it; ask the person to allow the host, or run this where it is reachable.`);
  }
}

/** GET as JSON with one clear error per failure; a 429 means Openverse's anonymous rate limit. */
async function getJson(/** @type {string} */ url) {
  const r = await reach(url, { headers: { "User-Agent": "OnCue music skill (https://github.com/shawn-sandy/oncue)" } });
  if (r.status === 429) throw new Error("Openverse's rate limit was reached; wait a minute and search again.");
  if (!r.ok) throw new Error(`Openverse answered ${r.status} for ${url}`);
  return /** @type {unknown} */ (await r.json());
}

async function main(/** @type {string[]} */ argv) {
  const [cmd, ...rest] = argv;
  /** @param {string} name */
  const opt = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] ?? "" : undefined; };
  const folder = opt("--folder");
  if (cmd === "search") {
    const query = opt("--query");
    if (!query?.trim()) throw new Error('search needs --query, such as --query "calm piano"');
    const min = videoSeconds(opt("--seconds"), folder);
    const count = Number(opt("--count") ?? 3);
    if (!Number.isInteger(count) || count < 1 || count > 10) throw new Error("--count must be a whole number from 1 to 10");
    const body = /** @type {{ results?: Hit[] }} */ (await getJson(searchUrl(query)));
    const tracks = pickTracks(body.results ?? [], min, count);
    console.log(JSON.stringify({ query, minSeconds: Math.ceil(min), tracks }, null, 2));
    if (tracks.length < count) console.error(`note: ${tracks.length} of ${count} tracks were long enough (${Math.ceil(min)}s) under CC0 or CC BY; try a broader query.`);
    return;
  }
  if (cmd === "fetch") {
    const id = rest[0];
    if (!id || id.startsWith("--") || !folder) throw new Error("usage: openverse.mjs fetch <id> --folder <project>");
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error(`"${id}" is not an Openverse id`);
    const h = /** @type {Hit} */ (await getJson(`${API}${id}/`));
    if (!LICENSES.includes(h.license)) throw new Error(`That track is ${h.license}, not CC0 or CC BY; it is not offered for videos.`);
    if (!h.url) throw new Error("Openverse lists no file for that track.");
    const ext = (h.filetype ?? "mp3").replace(/[^a-z0-9]/gi, "") || "mp3";
    const file = join(resolve(folder), `music.${ext}`), meta = join(resolve(folder), "music.json");
    for (const f of [file, meta]) if (existsSync(f)) throw new Error(`${f} already exists; move it aside to pick a different track.`);
    const r = await reach(h.url);
    if (!r.ok) throw new Error(`The track's host answered ${r.status} for ${h.url}`);
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    const seconds = secondsOf(h);
    writeFileSync(meta, JSON.stringify({ id: h.id, title: h.title, creator: h.creator, creatorUrl: h.creator_url, license: h.license,
      licenseVersion: h.license_version, licenseUrl: h.license_url, page: h.foreign_landing_url, source: h.source, audio: h.url,
      seconds: Number.isFinite(seconds) ? Math.round(seconds) : null, file: `music.${ext}`, credit: creditLine(h) }, null, 2) + "\n");
    console.log(JSON.stringify({ file, meta, credit: creditLine(h) }, null, 2));
    return;
  }
  throw new Error('usage: openverse.mjs search --query "<words>" [--seconds N | --folder <project>] [--count 3]\n       openverse.mjs fetch <id> --folder <project>');
}

// realpath: Node resolves import.meta.url through symlinks, argv[1] keeps the path as launched.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((/** @type {unknown} */ e) => { console.error(`music: ${e instanceof Error ? e.message : e}`); process.exit(1); });
}
