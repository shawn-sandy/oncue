/**
 * The one way OnCue finds a browser, shared by the engine, the motion skill and the depth skill. Only Node built-ins,
 * so a skill script with its own dependencies can load dist/browser.js and pass in its own Playwright.
 */
import { accessSync, constants, statSync } from "node:fs";
import { delimiter, resolve } from "node:path";
import type { Browser, BrowserType } from "playwright";

export interface LaunchOptions { executablePath?: string; channel?: string; args?: string[] }

/** The flags a Three.js backdrop needs: three's ES modules load from file:// only with file access, and GPU-less hosts need software WebGL. */
const WEBGL = ["--allow-file-access-from-files", "--enable-unsafe-swiftshader"];

/** ONCUE_CHROMIUM_PATH when set, and the browser flags: true for the backdrop's WebGL flags, or a caller's own list. */
export function launchOptions(env: NodeJS.ProcessEnv = process.env, webgl: boolean | string[] = false): LaunchOptions {
  const executablePath = env.ONCUE_CHROMIUM_PATH;
  const args = Array.isArray(webgl) ? webgl : webgl ? WEBGL : undefined;
  return { ...(executablePath ? { executablePath } : {}), ...(args ? { args } : {}) };
}

/** Browser executables on the session PATH; never install or download a browser here. */
export function chromiumCandidates(env: NodeJS.ProcessEnv = process.env): string[] {
  const names = process.platform === "win32" ? ["chromium.exe", "chrome.exe", "msedge.exe"] : ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "microsoft-edge"];
  const paths = (env.PATH ?? env.Path ?? "").split(delimiter).filter(Boolean);
  const candidates = new Set<string>();
  for (const dir of paths) for (const name of names) {
    const file = resolve(dir, name);
    try {
      accessSync(file, constants.X_OK);
      if (statSync(file).isFile()) candidates.add(file);
    } catch { /* absent or not executable */ }
  }
  return [...candidates];
}

/**
 * ONCUE_CHROMIUM_PATH if set (and only that), then Playwright's own browser, then the Chrome or Edge already on the
 * computer (Playwright's channels find a normal install; PATH covers the rest). If none starts, the error says what
 * was tried and the one next step.
 */
export async function launchChromium(chromium: Pick<BrowserType, "launch">, env: NodeJS.ProcessEnv = process.env, webgl: boolean | string[] = false): Promise<Browser> {
  const opts = launchOptions(env, webgl);
  const first = (e: unknown): string => String(e).split("\n")[0]!;
  if (opts.executablePath) {
    try { return await chromium.launch(opts); } catch (error) {
      throw new Error(`ONCUE_CHROMIUM_PATH="${opts.executablePath}" could not launch. Next step: fix the path or unset the override. ${String(error)}`, { cause: error });
    }
  }
  const tries: [string, LaunchOptions][] = [
    ["Playwright's Chromium", opts],
    ["installed Chrome", { ...opts, channel: "chrome" }],
    ["installed Edge", { ...opts, channel: "msedge" }],
    ...chromiumCandidates(env).map((executablePath): [string, LaunchOptions] => [executablePath, { ...opts, executablePath }]),
  ];
  const failures: string[] = [];
  for (const [name, options] of tries) {
    try { return await chromium.launch(options); } catch (e) { failures.push(`${name}: ${first(e)}`); }
  }
  throw new Error(`No browser could start. Tried ${failures.join("; ")}. Next step: run "npx playwright install chromium" in the engine folder. Text planning and decks do not need a browser.`);
}
