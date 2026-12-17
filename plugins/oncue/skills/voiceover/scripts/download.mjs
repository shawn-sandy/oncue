// @ts-check
/**
 * Saves one signed ElevenLabs URL (a take's MP3, a transcript's words file) to a path. Node's fetch carries its own
 * certificate list, so it works where curl is not allowed and where a python.org install has no certificates.
 *
 *   node <skills>/voiceover/scripts/download.mjs <url> <out-file>
 */
import { mkdirSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Downloads `url` to `out`; the file appears only when the whole body arrived. Returns the byte count. */
export async function download(/** @type {string} */ url, /** @type {string} */ out) {
  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout(60000) }); } catch (e) {
    const cause = e instanceof Error && e.name === "TimeoutError" ? ": no answer within 60 seconds" : e instanceof Error && e.cause instanceof Error ? `: ${e.cause.message}` : "";
    throw new Error(`Could not reach ${new URL(url).host}${cause}. This session's network may not allow it; ask the person to allow the host.`);
  }
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}${r.status === 403 ? "; signed links expire after about two hours, so fetch a fresh one" : ""}.`);
  if (/text\/html/i.test(r.headers.get("content-type") ?? "")) throw new Error("The link answered with a web page, not a file; it may have expired or been blocked.");
  const body = Buffer.from(await r.arrayBuffer());
  if (body.length === 0) throw new Error("The download was empty.");
  const file = resolve(out);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.part`, body);
  renameSync(`${file}.part`, file);
  return body.length;
}

// realpath: Node resolves import.meta.url through symlinks, argv[1] keeps the path as launched.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [url, out] = process.argv.slice(2);
  if (!url || !out) { console.error("usage: download.mjs <url> <out-file>"); process.exit(1); }
  download(url, out).then((n) => console.log(`saved ${n} bytes to ${out}`),
    (/** @type {unknown} */ e) => { console.error(`download: ${e instanceof Error ? e.message : e}`); process.exit(1); });
}
