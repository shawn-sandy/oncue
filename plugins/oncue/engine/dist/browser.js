"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.launchOptions = launchOptions;
exports.chromiumCandidates = chromiumCandidates;
exports.launchChromium = launchChromium;
/**
 * The one way OnCue finds a browser, shared by the engine, the motion skill and the depth skill. Only Node built-ins,
 * so a skill script with its own dependencies can load dist/browser.js and pass in its own Playwright.
 */
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
/** The flags a Three.js backdrop needs: three's ES modules load from file:// only with file access, and GPU-less hosts need software WebGL. */
const WEBGL = ["--allow-file-access-from-files", "--enable-unsafe-swiftshader"];
/** ONCUE_CHROMIUM_PATH when set, and the browser flags: true for the backdrop's WebGL flags, or a caller's own list. */
function launchOptions(env = process.env, webgl = false) {
    const executablePath = env.ONCUE_CHROMIUM_PATH;
    const args = Array.isArray(webgl) ? webgl : webgl ? WEBGL : undefined;
    return { ...(executablePath ? { executablePath } : {}), ...(args ? { args } : {}) };
}
/** Browser executables on the session PATH; never install or download a browser here. */
function chromiumCandidates(env = process.env) {
    const names = process.platform === "win32" ? ["chromium.exe", "chrome.exe", "msedge.exe"] : ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "microsoft-edge"];
    const paths = (env.PATH ?? env.Path ?? "").split(node_path_1.delimiter).filter(Boolean);
    const candidates = new Set();
    for (const dir of paths)
        for (const name of names) {
            const file = (0, node_path_1.resolve)(dir, name);
            try {
                (0, node_fs_1.accessSync)(file, node_fs_1.constants.X_OK);
                if ((0, node_fs_1.statSync)(file).isFile())
                    candidates.add(file);
            }
            catch { /* absent or not executable */ }
        }
    return [...candidates];
}
/**
 * ONCUE_CHROMIUM_PATH if set (and only that), then Playwright's own browser, then the Chrome or Edge already on the
 * computer (Playwright's channels find a normal install; PATH covers the rest). If none starts, the error says what
 * was tried and the one next step.
 */
async function launchChromium(chromium, env = process.env, webgl = false) {
    const opts = launchOptions(env, webgl);
    const first = (e) => String(e).split("\n")[0];
    if (opts.executablePath) {
        try {
            return await chromium.launch(opts);
        }
        catch (error) {
            throw new Error(`ONCUE_CHROMIUM_PATH="${opts.executablePath}" could not launch. Next step: fix the path or unset the override. ${String(error)}`, { cause: error });
        }
    }
    const tries = [
        ["Playwright's Chromium", opts],
        ["installed Chrome", { ...opts, channel: "chrome" }],
        ["installed Edge", { ...opts, channel: "msedge" }],
        ...chromiumCandidates(env).map((executablePath) => [executablePath, { ...opts, executablePath }]),
    ];
    const failures = [];
    for (const [name, options] of tries) {
        try {
            return await chromium.launch(options);
        }
        catch (e) {
            failures.push(`${name}: ${first(e)}`);
        }
    }
    throw new Error(`No browser could start. Tried ${failures.join("; ")}. Next step: run "npx playwright install chromium" in the engine folder. Text planning and decks do not need a browser.`);
}
