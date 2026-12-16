// @ts-check
/** Browser selection must be explicit, without changing Playwright's default launch. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import capture from "../dist/capture.js";

/** @type {Array<[string, NodeJS.ProcessEnv, { executablePath?: string }]>} */
const cases = [
  ["unset override", {}, {}],
  ["empty override", { ONCUE_CHROMIUM_PATH: "" }, {}],
  ["explicit executable", { ONCUE_CHROMIUM_PATH: "/opt/chromium/chrome" }, { executablePath: "/opt/chromium/chrome" }],
  ["path with spaces", { ONCUE_CHROMIUM_PATH: "/Applications/Browser App/chrome" }, { executablePath: "/Applications/Browser App/chrome" }],
];
for (const [label, env, expected] of cases) {
  test(`browser launch options: ${label}`, () => {
    assert.deepEqual(capture.launchOptions(env), expected);
  });
}

// A Three.js backdrop loads ES modules from file:// and needs software WebGL on GPU-less hosts.
const WEBGL = ["--allow-file-access-from-files", "--enable-unsafe-swiftshader"];
test("browser launch options add the WebGL flags only for a backdrop", () => {
  assert.deepEqual(capture.launchOptions({}, true), { args: WEBGL });
  assert.deepEqual(capture.launchOptions({ ONCUE_CHROMIUM_PATH: "/opt/chromium/chrome" }, true), { executablePath: "/opt/chromium/chrome", args: WEBGL });
  assert.deepEqual(capture.launchOptions({}, false), {});
});

test("browser launch options read the session environment by default", () => {
  const before = process.env.ONCUE_CHROMIUM_PATH;
  try {
    process.env.ONCUE_CHROMIUM_PATH = "/opt/session/chrome";
    assert.deepEqual(capture.launchOptions(), { executablePath: "/opt/session/chrome" });
  } finally {
    if (before === undefined) delete process.env.ONCUE_CHROMIUM_PATH;
    else process.env.ONCUE_CHROMIUM_PATH = before;
  }
});

// Launch doubles test selection and error handling without simulating rendered output.
const missing = new Error("Executable doesn't exist at /missing/playwright/chrome");
const browserName = process.platform === "win32" ? "chromium.exe" : "chromium";
function candidate(t, label) {
  const dir = mkdtempSync(join(tmpdir(), "oncue-browser-selection-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, browserName);
  writeFileSync(path, label);
  chmodSync(path, 0o755);
  return { dir, path };
}

test("default browser succeeds before probing PATH", async (t) => {
  const a = candidate(t, "default");
  const calls = [], browser = {};
  const actual = await capture.launchChromium({ launch: async (opts) => { calls.push(opts); return browser; } }, { PATH: a.dir });
  assert.equal(actual, browser);
  assert.deepEqual(calls, [{}]);
});

test("missing Playwright browser tries PATH candidates in order, preserving WebGL flags", async (t) => {
  const a = candidate(t, "broken"), b = candidate(t, "working");
  const calls = [], browser = {};
  const actual = await capture.launchChromium({ launch: async (opts) => {
    calls.push(opts);
    if (!opts.executablePath) throw missing;
    if (opts.executablePath === a.path) throw new Error("broken wrapper");
    return browser;
  } }, { PATH: [a.dir, a.dir, b.dir].join(delimiter) }, true);
  assert.equal(actual, browser);
  assert.deepEqual(calls, [{ args: WEBGL }, { args: WEBGL, executablePath: a.path }, { args: WEBGL, executablePath: b.path }]);
});

test("invalid explicit browser fails without fallback", async (t) => {
  const a = candidate(t, "available");
  const calls = [], explicit = join(a.dir, "invalid");
  await assert.rejects(capture.launchChromium({ launch: async (opts) => { calls.push(opts); throw missing; } }, { PATH: a.dir, ONCUE_CHROMIUM_PATH: explicit }), /ONCUE_CHROMIUM_PATH/);
  assert.deepEqual(calls, [{ executablePath: explicit }]);
});

test("non-missing default browser errors are not hidden by fallback", async (t) => {
  const a = candidate(t, "available");
  const calls = [], crash = new Error("browser crashed");
  await assert.rejects(capture.launchChromium({ launch: async (opts) => { calls.push(opts); throw crash; } }, { PATH: a.dir }), (err) => err === crash);
  assert.deepEqual(calls, [{}]);
});

test("missing browser gives actionable diagnostics when all candidates fail", async (t) => {
  const a = candidate(t, "broken");
  await assert.rejects(capture.launchChromium({ launch: async (opts) => { throw opts.executablePath ? new Error("broken wrapper") : missing; } }, { PATH: a.dir }), (err) => {
    assert.match(err.message, /No launchable Chromium found/);
    assert.ok(err.message.includes(a.path));
    assert.match(err.message, /ONCUE_CHROMIUM_PATH/);
    return true;
  });
});

test("browser discovery ignores directories, deduplicates PATH and reports empty PATH", (t) => {
  const a = candidate(t, "working"), b = candidate(t, "directory");
  rmSync(b.path);
  mkdirSync(b.path);
  assert.deepEqual(capture.chromiumCandidates({ PATH: [a.dir, b.dir, a.dir].join(delimiter) }), [a.path]);
  assert.deepEqual(capture.chromiumCandidates({ PATH: "" }), []);
});
