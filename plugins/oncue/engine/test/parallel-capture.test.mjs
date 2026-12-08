// @ts-check
/** Parallel capture: frames drawn on several pages must still reach ffmpeg in frame order. */
import { test } from "node:test";
import assert from "node:assert/strict";
import capture from "../dist/capture.js";

/** Fake pages that finish out of order and record overlap, so a page drawing two frames at once fails. */
function fakePages(n) {
  const busy = new Array(n).fill(false);
  const used = new Array(n).fill(0);
  const shoot = async (/** @type {number} */ page, /** @type {number} */ frame) => {
    assert.equal(busy[page], false, `page ${page} asked for frame ${frame} while still drawing`);
    busy[page] = true;
    used[page]++;
    await new Promise((r) => setTimeout(r, (frame * 7) % 5)); // later frames often finish first
    busy[page] = false;
    return frame;
  };
  return { shoot, used };
}

for (const pages of [1, 3, 4]) {
  test(`captureInOrder writes 10 frames in order across ${pages} page(s)`, async () => {
    const { shoot, used } = fakePages(pages);
    /** @type {number[]} */
    const written = [];
    await capture.captureInOrder(10, pages, shoot, async (frame) => { written.push(frame); });
    assert.deepEqual(written, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.ok(used.every((u) => u > 0), `every page should draw: ${used}`);
  });
}

test("capturePages reads ONCUE_CAPTURE_PAGES and rejects bad values", () => {
  assert.equal(capture.capturePages({ ONCUE_CAPTURE_PAGES: "3" }), 3);
  assert.equal(capture.capturePages({ ONCUE_CAPTURE_PAGES: "1" }), 1);
  for (const bad of ["0", "-2", "2.5", "abc", "99", "0x3", "0b11", "1e1", " 3 ", "+3"]) {
    assert.throws(() => capture.capturePages({ ONCUE_CAPTURE_PAGES: bad }), /ONCUE_CAPTURE_PAGES/, bad);
  }
  const fallback = capture.capturePages({});
  assert.ok(Number.isInteger(fallback) && fallback >= 1 && fallback <= 16, String(fallback));
});

// A capture that fails partway must end ffmpeg and close the browser, or a caller that catches the error never exits.
test("renderVideo cleans up ffmpeg and the browser when a frame fails", async (t) => {
  const { spawn, spawnSync } = await import("node:child_process");
  const { mkdtempSync, readFileSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const { launchBrowser } = await import("./helpers/browser.mjs");
  try { await (await launchBrowser()).close(); } catch (e) { t.skip(`Browser prerequisite: ${String(e).split("\n")[0]}`); return; }
  if (spawnSync("ffmpeg", ["-version"]).status !== 0) { t.skip("ffmpeg is not installed"); return; }
  const dir = mkdtempSync(join(tmpdir(), "oncue-capture-fail-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const html = join(dir, "scenes.html");
  const result = join(dir, "result.txt");
  writeFileSync(html, "<!doctype html><body><script>window.renderAt = (t) => { if (t > 0.2) throw new Error('boom at ' + t); }; window.ready = true;</script></body>");
  // A fixed script: the paths arrive as arguments, so no code is built from them.
  const script = `const [engine, html, out, result] = process.argv.slice(1);
const fs = require("node:fs");
require(engine).renderVideo(html, { lead: 0, tail: 0, duration: 1, scenes: [], warnings: [] }, { width: 64, height: 64 }, out, null)
  .then(() => fs.writeFileSync(result, "RESOLVED"), (e) => fs.writeFileSync(result, "REJECTED " + e.message));`;
  const args = [fileURLToPath(new URL("../dist/capture.js", import.meta.url)), html, join(dir, "out.mp4"), result];
  // Detached in its own process group, so a leaked ffmpeg or Chromium can be killed with it on timeout.
  const child = spawn(process.execPath, ["-e", script, ...args], { stdio: "ignore", detached: process.platform !== "win32", env: { ...process.env, ONCUE_CAPTURE_PAGES: "2" } });
  const exited = await new Promise((resolve) => {
    const timer = setTimeout(() => {
      try { process.platform === "win32" ? child.kill("SIGKILL") : process.kill(-(/** @type {number} */ (child.pid)), "SIGKILL"); } catch { /* already gone */ }
      resolve(false);
    }, 20000);
    child.on("exit", () => { clearTimeout(timer); resolve(true); });
  });
  assert.equal(exited, true, "renderVideo left ffmpeg or the browser running, so the process never exited");
  assert.match(readFileSync(result, "utf8"), /REJECTED .*boom/);
});
