// @ts-check
/**
 * The motion skill's script (skills/motion/scripts/motion.mjs) and the browser search it shares with depth:
 * - with Playwright's browser missing, motion and depth render with the installed Chrome; with no browser they stop with one next step
 * - changed word times, size or colors name each scene that no longer matches; a cue in the first 0.4 s is refused
 * - the layout check reports a line through a label and text set too low; the samples are clean and settle
 * - a brand color survives the clip and the engine's unpacking of it
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import capture from "../dist/capture.js";
import clips from "../dist/clips.js";
import spec from "../dist/spec.js";
import timeline from "../dist/timeline.js";
import { checkScenes, encode, loadEngine, openScene, sceneFacts } from "../../skills/motion/scripts/motion.mjs";

const engineDir = fileURLToPath(new URL("..", import.meta.url));
const skills = fileURLToPath(new URL("../../skills/", import.meta.url));
const script = join(skills, "motion/scripts/motion.mjs");
const samples = join(skills, "motion/examples");
const dir = mkdtempSync(join(tmpdir(), "oncue-motion-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const engine = loadEngine(engineDir);

const required = process.env.ONCUE_REQUIRE_BROWSER === "1";
let unavailable = "";
try { await (await capture.launchBrowser()).close(); } catch (error) {
  if (required) throw error;
  unavailable = String(error).split("\n")[0] ?? "no browser";
}
/** True when an installed Chrome or Edge starts, whatever Playwright has downloaded. */
let chrome = false;
try {
  const { chromium } = await capture.loadPlaywright();
  await (await chromium.launch({ channel: "chrome" })).close();
  chrome = true;
} catch { /* none installed */ }
/** The session without Playwright's browser or an override. */
const bare = () => {
  const env = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: join(dir, "no-browsers") };
  delete env.ONCUE_CHROMIUM_PATH;
  return env;
};

let n = 0;
/** A copy of the vertical sample with the shared scenes beside it, without rendered clips. */
function video() {
  const root = join(dir, `v${n++}`), folder = join(root, "vertical");
  cpSync(join(samples, "scenes"), join(root, "scenes"), { recursive: true });
  cpSync(join(samples, "vertical"), folder, { recursive: true, filter: (f) => !/(\.mp4|record\.json)$|\/(build|stills)$/.test(f) });
  for (const name of ["flow", "camera", "count", "morph"]) {
    const file = join(folder, "motion", name, "scene.json");
    const config = JSON.parse(readFileSync(file, "utf8"));
    writeFileSync(file, JSON.stringify({ ...config, page: `../../../scenes/${name}.html` }));
  }
  return folder;
}
/** Records each scene as a render would, without the browser. @param {string} folder */
function record(folder) {
  for (const name of ["flow", "camera", "count", "morph"]) {
    writeFileSync(join(folder, "motion", name, "record.json"), JSON.stringify(sceneFacts(engine, folder, name).facts));
    writeFileSync(join(folder, "motion", name, "clip.mp4"), "");
  }
}
/** @param {string} folder @param {(s: any) => void} change */
const edit = (folder, change) => {
  const file = join(folder, "short.json"), short = JSON.parse(readFileSync(file, "utf8"));
  change(short);
  writeFileSync(file, JSON.stringify(short));
};

test("new word times, size or brand colors name every motion scene that no longer matches", () => {
  const folder = video();
  record(folder);
  assert.deepEqual(checkScenes(engine, folder), []);

  const words = join(folder, "words.json"), original = readFileSync(words, "utf8");
  const list = timeline.readWords(words);
  // Every word later by a growing amount: a new recording that reads more slowly.
  writeFileSync(words, JSON.stringify({ words: list.map((w, i) => ({ ...w, start: w.start + i * 0.02, end: w.end + i * 0.02 })) }));
  const slower = checkScenes(engine, folder);
  for (const name of ["flow", "camera", "count", "morph"]) assert.ok(slower.some((s) => s.includes(`"${name}"`) && /cue|beat length/.test(s)), `${name}: ${slower.join("\n")}`);
  writeFileSync(words, original);

  edit(folder, (s) => { s.format = { width: 1920, height: 1080 }; });
  assert.equal(checkScenes(engine, folder).filter((s) => s.includes("size was 1080×1920, now 1920×1080")).length, 4);
  edit(folder, (s) => { s.format = { width: 1080, height: 1920 }; s.brand.colors.accent = "#aa0000"; });
  assert.equal(checkScenes(engine, folder).filter((s) => s.includes("brand colors changed")).length, 4);

  const run = spawnSync(process.execPath, [script, "check", folder], { encoding: "utf8" });
  assert.equal(run.status, 1, run.stderr);
  assert.match(run.stdout, /motion scene "flow" no longer matches/);
});

test("a cue in the first 0.4 seconds is refused", () => {
  const folder = video();
  const file = join(folder, "motion/flow/scene.json"), config = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify({ ...config, cues: { early: { word: "it" } } }));
  assert.throws(() => sceneFacts(engine, folder, "flow"), /first 0\.4s/);
});

test("with no browser at all, motion stops with one next step", async () => {
  const none = { launch: async () => { throw new Error("Executable doesn't exist at /nowhere"); } };
  const stub = { ...engine, capture: { launchBrowser: () => capture.launchChromium(none, { PATH: "" }) } };
  const folder = video();
  const { facts } = sceneFacts(engine, folder, "flow");
  await assert.rejects(openScene(stub, join(samples, "scenes/flow.html"), facts), (e) => e instanceof Error && e.message.match(/Next step:/g)?.length === 1);
});

test("a scene that opens a WebSocket is refused", { skip: unavailable || false }, async () => {
  const folder = video();
  const { facts } = sceneFacts(engine, folder, "flow");
  const page = join(folder, "socket.html");
  writeFileSync(page, '<script>const s=new WebSocket("ws://127.0.0.1:9/x");const gone=new Promise(r=>s.onclose=r);window.renderAt=()=>gone;</script>');
  await assert.rejects(openScene(engine, page, facts), /nothing from the internet/);
});

test("a Playwright with no routeWebSocket runs no scene", { skip: unavailable || false }, async () => {
  const folder = video();
  const { facts } = sceneFacts(engine, folder, "flow");
  const page = join(folder, "old.html");
  writeFileSync(page, '<script>window.renderAt=()=>{};new WebSocket("ws://127.0.0.1:9/x");</script>');
  const old = async () => {
    const browser = await engine.capture.launchBrowser();
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (/** @type {any} */ o) => Object.assign(await newContext(o), { routeWebSocket: undefined });
    return browser;
  };
  await assert.rejects(openScene({ ...engine, capture: { launchBrowser: old } }, page, facts), /Playwright 1\.48 or newer/);
});

test("a scene gets no workers, whose sockets nothing would see", { skip: unavailable || false }, async () => {
  const folder = video();
  const { facts } = sceneFacts(engine, folder, "flow");
  const page = join(folder, "worker.html");
  writeFileSync(page, '<script>window.renderAt=()=>{};new Worker("data:text/javascript,new WebSocket(\'ws://127.0.0.1:9/x\')");</script>');
  await assert.rejects(openScene(engine, page, facts), /Worker is not defined/);
});

test("a scene has no WebTransport or WebSocketStream", { skip: unavailable || false }, async () => {
  const folder = video();
  const { facts } = sceneFacts(engine, folder, "flow");
  const page = join(folder, "transport.html");
  writeFileSync(page, '<script>window.renderAt=()=>{};if (window.WebTransport || window.WebSocketStream) throw new Error("open");new WebTransport("https://127.0.0.1:9/x");</script>');
  await assert.rejects(openScene(engine, page, facts), /WebTransport is not defined/);
});

test("with Playwright's browser missing, the engine renders stills with the installed Chrome", { skip: !chrome && "no installed Chrome" }, () => {
  const folder = join(dir, "engine-stills");
  cpSync(join(engineDir, "examples/sample"), folder, { recursive: true, filter: (p) => !p.includes("build") });
  const run = spawnSync(process.execPath, [join(engineDir, "dist/cli.js"), "stills", join(folder, "short.json")], { encoding: "utf8", env: bare() });
  assert.equal(run.status, 0, run.stderr);
});

test("with Playwright's browser missing, motion renders stills with the installed Chrome", { skip: !chrome && "no installed Chrome" }, () => {
  const folder = video();
  const run = spawnSync(process.execPath, [script, "stills", folder, "flow"], { encoding: "utf8", env: bare() });
  assert.equal(run.status, 0, run.stderr);
  assert.ok(existsSync(join(folder, "motion/flow/stills")), run.stdout);
});

const depth = join(skills, "depth/scripts");
const built = existsSync(join(depth, "dist/render.js")) && existsSync(join(depth, "node_modules/three"));
/** @param {NodeJS.ProcessEnv} env */
function renderDepth(env) {
  const folder = join(dir, `depth${n++}`);
  cpSync(join(skills, "depth/examples"), folder, { recursive: true });
  return { folder, run: spawnSync(process.execPath, [join(depth, "dist/render.js"), join(folder, "depth.json")], { encoding: "utf8", env }) };
}

test("with Playwright's browser missing, depth renders stills with the installed Chrome", { skip: !(built && chrome) && "depth not built or no Chrome" }, () => {
  const { folder, run } = renderDepth({ ...bare(), NODE_PATH: join(engineDir, "node_modules") });
  assert.equal(run.status, 0, run.stderr);
  assert.ok(existsSync(join(folder, "depth")), run.stdout);
});

test("with no browser at all, depth stops with one next step", { skip: !built && "depth not built" }, () => {
  const stub = join(dir, "no-browser-modules/playwright");
  mkdirSync(stub, { recursive: true });
  writeFileSync(join(stub, "index.js"), `exports.chromium = { launch: async () => { throw new Error("nothing here"); } };`);
  // PATH is kept empty of browsers; node is named by its own path.
  const { run } = renderDepth({ NODE_PATH: join(dir, "no-browser-modules"), PATH: "" });
  assert.notEqual(run.status, 0);
  assert.equal(run.stderr.match(/Next step:/g)?.length, 1, run.stderr);
});

test("every sample scene, vertical and widescreen, passes the layout check and settles", { skip: unavailable || false }, () => {
  for (const size of ["vertical", "wide"]) {
    const root = join(dir, `samples-${size}`), folder = join(root, size);
    cpSync(join(samples, "scenes"), join(root, "scenes"), { recursive: true });
    cpSync(join(samples, size), folder, { recursive: true, filter: (f) => !/(\.mp4|record\.json)$|\/(build|stills)$/.test(f) });
    for (const name of ["flow", "camera", "count", "morph"]) {
      const file = join(folder, "motion", name, "scene.json");
      writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), page: `../../../scenes/${name}.html` }));
    }
    const run = spawnSync(process.execPath, [script, "stills", folder], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout.match(/^layout:.*$/gm), null, run.stdout);
    for (const name of ["flow", "camera", "count", "morph"]) assert.match(run.stdout, new RegExp(`^${name}: beat`, "m"));
  }
});

test("the layout check reports a line through a label and text set too low", { skip: unavailable || false }, async () => {
  const page = join(dir, "bad.html");
  writeFileSync(page, `<!doctype html><svg width="1080" height="1920" font-size="80">
    <text x="300" y="600">Struck label</text><path d="M100 575 L900 575" stroke="red" stroke-width="6"/>
    <text x="300" y="1850">Low words</text></svg><script>window.renderAt = () => {};</script>`);
  const folder = video();
  const scene = await openScene(engine, page, sceneFacts(engine, folder, "flow").facts);
  try {
    const found = (await scene.check([1])).join("\n");
    assert.match(found, /a line runs through "Struck label"/);
    assert.match(found, /too low.*"Low words"/);
    assert.doesNotMatch(found, /line runs through "Low words"/);
  } finally { await scene.close(); }
});

test("a brand color survives the motion clip and the engine's unpacking", { skip: unavailable || false }, async () => {
  const folder = video();
  const page = join(dir, "solid.html");
  writeFileSync(page, `<!doctype html><body style="background:var(--accent)"><script>window.renderAt = () => {};</script>`);
  const { facts } = sceneFacts(engine, folder, "flow");
  const scene = await openScene(engine, page, facts);
  try {
    const png = await scene.shot(0);
    await encode(join(folder, "motion/flow/clip.mp4"), 30, 30, async () => png);
  } finally { await scene.close(); }
  // Only beat 2 plays a clip; the sample's other clips are not rendered here.
  edit(folder, (s) => { for (const l of s.lines.slice(1)) l.scene = { kind: "card", kicker: "k", title: "t", card: { title: "t", rows: [] } }; s.lines[1].scene = { kind: "clip", src: "motion/flow/clip.mp4", alt: "Accent" }; });
  const loaded = spec.loadSpec(join(folder, "short.json"));
  const est = timeline.estimateWords(loaded.spec);
  clips.unpackClips(loaded, join(folder, "scenes-out"), timeline.buildTimeline(loaded.spec, est.words, est.seconds));
  const { data } = await sharp(join(folder, "scenes-out/clips/beat-2/00001.jpg")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const want = [1, 3, 5].map((i) => parseInt(facts.colors.accent.slice(i, i + 2), 16));
  for (const [i, v] of want.entries()) assert.ok(Math.abs((data[i] ?? 0) - v) <= 3, `channel ${i}: ${data[i]} is not ${v}`);
});

test("a render that fails keeps the last good clip", async () => {
  const folder = join(dir, `keep${n++}`);
  mkdirSync(folder, { recursive: true });
  const out = join(folder, "clip.mp4");
  writeFileSync(out, "good");
  await assert.rejects(encode(out, 30, 3, async () => { throw new Error("frame failed"); }), /frame failed/);
  assert.equal(readFileSync(out, "utf8"), "good");
  assert.deepEqual(readdirSync(folder), ["clip.mp4"]);
});
