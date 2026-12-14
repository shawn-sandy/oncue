// @ts-check
/** The voiceover skill's downloader (skills/voiceover/scripts/download.mjs), against a local server. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { download } from "../../skills/voiceover/scripts/download.mjs";

/** @param {(base: string, dir: string) => Promise<void>} fn */
async function withServer(fn) {
  const server = createServer((req, res) => {
    if (req.url === "/page") { res.setHeader("content-type", "text/html"); res.end("<html>blocked</html>"); } else if (req.url === "/ok") { res.end("ID3-audio"); } else if (req.url === "/empty") { res.end(); } else { res.statusCode = 403; res.end("expired"); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  const dir = mkdtempSync(join(tmpdir(), "oncue-dl-"));
  try { await fn(`http://127.0.0.1:${/** @type {import("node:net").AddressInfo} */ (server.address()).port}`, dir); }
  finally { server.close(); rmSync(dir, { recursive: true, force: true }); }
}

test("saves the body, creating the folder", () => withServer(async (base, dir) => {
  const out = join(dir, "a", "voiceover.mp3");
  assert.equal(await download(`${base}/ok`, out), 9);
  assert.equal(readFileSync(out, "utf8"), "ID3-audio");
}));

test("an expired link fails, names the cause and leaves no file", () => withServer(async (base, dir) => {
  const out = join(dir, "voiceover.mp3");
  await assert.rejects(download(`${base}/gone`, out), /403.*expire/);
  assert.equal(existsSync(out), false);
}));

test("an empty body is refused", () => withServer(async (base, dir) => {
  const out = join(dir, "voiceover.mp3");
  await assert.rejects(download(`${base}/empty`, out), /empty/);
  assert.equal(existsSync(out), false);
}));

test("an HTML page answering 200 is refused", () => withServer(async (base, dir) => {
  const out = join(dir, "voiceover.mp3");
  await assert.rejects(download(`${base}/page`, out), /web page/);
  assert.equal(existsSync(out), false);
}));

test("an unreachable host is named in the error", async () => {
  const dir = mkdtempSync(join(tmpdir(), "oncue-dl-"));
  try { await assert.rejects(download("http://127.0.0.1:1/x", join(dir, "a.mp3")), /Could not reach 127\.0\.0\.1:1/); }
  finally { rmSync(dir, { recursive: true, force: true }); }
});
