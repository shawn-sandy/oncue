/** Steps the scenes page frame by frame in headless Chromium and encodes the frames with ffmpeg. */
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import type { Page } from "playwright";
import type { Timeline } from "./timeline";

interface RenderWindow { renderAt: (t: number) => void; ready?: boolean; FIT?: Fit[]; bootError?: string }
export interface Size { width: number; height: number }
/** The fit guard's result per scene (render.ts): scale < 1 means the scene was shrunk to fit its frame; fill (portrait html beats only) is the share of the safe area's height its content spans. */
export interface Fit { scene: number; scale: number; fits: boolean; fill?: number }

/**
 * Select a host-provided browser without changing Playwright's default when no override is set. webgl adds the two
 * flags a Three.js backdrop needs: three's ES modules load from file:// only with file access, and GPU-less hosts
 * need software WebGL. Pages without a backdrop launch exactly as before.
 */
export function launchOptions(env: NodeJS.ProcessEnv = process.env, webgl = false): { executablePath?: string; args?: string[] } {
  const executablePath = env.ONCUE_CHROMIUM_PATH;
  return { ...(executablePath ? { executablePath } : {}), ...(webgl ? { args: ["--allow-file-access-from-files", "--enable-unsafe-swiftshader"] } : {}) };
}

async function loadPlaywright(): Promise<typeof import("playwright")> {
  try { return await import("playwright"); } catch {
    throw new Error("Playwright is not installed. Run npm install --save-dev playwright in the engine folder, then use ONCUE_CHROMIUM_PATH for an installed Chromium or run npx playwright install chromium.");
  }
}

/**
 * How many browser pages draw video frames at once. renderAt(t) is a pure function of time, so any page can draw any
 * frame; Chromium's raster can still carry a trace of the frame drawn just before, at most a few brightness levels.
 * ONCUE_CAPTURE_PAGES overrides the default of half the CPU cores, capped at 4.
 */
export function capturePages(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.ONCUE_CAPTURE_PAGES;
  if (raw === undefined || raw === "") return Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)));
  const n = /^\d+$/.test(raw) ? Number(raw) : NaN; // digits only: Number() alone accepts "0x3", "1e1" and " 3 "
  if (!Number.isInteger(n) || n < 1 || n > 16) throw new Error(`ONCUE_CAPTURE_PAGES must be a whole number from 1 to 16, got "${raw}".`);
  return n;
}

/**
 * Draw frames 0..frames-1 on `pages` pages and hand them to `write` in frame order. Each round gives every page one
 * frame, so a page never draws two frames at once and at most `pages` frames wait in memory.
 */
// ponytail: each round waits for its slowest page; a per-page queue with an ordered writer is the upgrade if rounds stall.
export async function captureInOrder<T>(frames: number, pages: number, shoot: (page: number, frame: number) => Promise<T>, write: (buf: T, frame: number) => Promise<void>): Promise<void> {
  for (let start = 0; start < frames; start += pages) {
    const round = Array.from({ length: Math.min(pages, frames - start) }, (_, i) => shoot(i, start + i));
    const bufs = await Promise.all(round);
    for (const [i, buf] of bufs.entries()) await write(buf, start + i);
  }
}

async function open(scenesHtml: string, tl: Timeline, size: Size, count = 1): Promise<{ pages: Page[]; fit: Fit[]; close: () => Promise<void> }> {
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch(launchOptions(process.env, readFileSync(scenesHtml, "utf8").includes('<script type="module" src="backdrop.mjs">')));
  const boot = async (): Promise<Page> => {
    const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(`window.TIMELINE = ${JSON.stringify(tl)};`);
    await page.goto("file://" + scenesHtml);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => { const w = window as unknown as RenderWindow; return w.ready === true || w.bootError !== undefined; }, undefined, { timeout: 15000 })
      .catch(() => { throw new Error(`Scenes page failed to start: ${errors.join("; ") || "timed out"}`); });
    const bootError = await page.evaluate(() => (window as unknown as RenderWindow).bootError);
    if (bootError) throw new Error(`Scenes page failed to start: ${bootError}`);
    return page;
  };
  try {
    const pages = await Promise.all(Array.from({ length: count }, boot));
    const fit = await pages[0]!.evaluate(() => (window as unknown as RenderWindow).FIT ?? []);
    return { pages, fit, close: () => browser.close() };
  } catch (e) { await browser.close(); throw e; }
}

async function shot(page: Page, t: number, size: Size, type: "jpeg" | "png"): Promise<Buffer> {
  await page.evaluate((tt: number) => (window as unknown as RenderWindow).renderAt(tt), t);
  const clip = { x: 0, y: 0, ...size };
  return type === "jpeg" ? page.screenshot({ type: "jpeg", quality: 92, clip }) : page.screenshot({ type: "png", clip });
}

export async function renderVideo(scenesHtml: string, tl: Timeline, size: Size, out: string, audio: string | null, fps = 30): Promise<Fit[]> {
  const count = capturePages();
  const { pages, fit, close } = await open(scenesHtml, tl, size, count);
  const frames = Math.ceil(tl.duration * fps);
  const audioArgs = audio ? ["-i", audio] : ["-f", "lavfi", "-t", tl.duration.toFixed(3), "-i", "anullsrc=r=44100:cl=mono"];
  const filter = audio ? `[0:v]format=yuv420p[v];[1:a]adelay=${Math.round(tl.lead * 1000)}:all=1,apad[a]` : "[0:v]format=yuv420p[v];[1:a]anull[a]";
  const ff = spawn("ffmpeg", [
    "-y", "-hide_banner", "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
    ...audioArgs, "-filter_complex", filter, "-map", "[v]", "-map", "[a]", "-t", tl.duration.toFixed(3),
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-r", String(fps),
    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out,
  ], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise<void>((res, rej) => ff.on("close", (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}`)))));
  done.catch(() => {}); // awaited below on success; on a capture failure ffmpeg is killed and its exit code is moot
  ff.stdin.on("error", () => {}); // a killed ffmpeg closes the pipe under any write still in flight
  const t0 = Date.now();
  let captured = false;
  try {
    await captureInOrder(frames, count, (i, f) => shot(pages[i]!, f / fps, size, "jpeg"), async (buf, f) => {
      if (!ff.stdin.write(buf)) await new Promise<void>((r) => ff.stdin.once("drain", () => r()));
      if (f % 300 === 0) console.log(`frame ${f}/${frames} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    });
    captured = true;
    ff.stdin.end();
    await done;
  } finally {
    if (!captured) { ff.stdin.destroy(); ff.kill("SIGKILL"); } // ffmpeg blocked reading stdin ignores a plain SIGTERM
    await close();
  }
  console.log(`wrote ${out}: ${frames} frames, ${tl.duration.toFixed(1)}s, ${count} page(s), in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  return fit;
}

export async function renderStills(scenesHtml: string, tl: Timeline, size: Size, dir: string, times: number[]): Promise<{ files: string[]; fit: Fit[] }> {
  const { pages: [page], fit, close } = await open(scenesHtml, tl, size);
  const files: string[] = [];
  for (const t of times) {
    const f = join(dir, `frame-${t.toFixed(2)}s.png`);
    writeFileSync(f, await shot(page!, t, size, "png"));
    files.push(f);
  }
  await close();
  return { files, fit };
}
