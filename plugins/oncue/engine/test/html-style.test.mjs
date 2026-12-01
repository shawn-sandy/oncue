// @ts-check
/**
 * theme.htmlStyle: a style kit for html beats, either a built-in name or a .css file beside short.json. loadSpec checks
 * it like a beat's css, the scenes page nests it under every html beat before the beat's own css, and approval covers
 * a custom file so editing it after approval asks again.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import approval from "../dist/approval.js";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import { launchBrowser } from "./helpers/browser.mjs";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-html-style-"));
after(() => rmSync(dir, { recursive: true, force: true }));
copyFileSync(new URL("logo.png", example), join(dir, "logo.png"));

/** Why the browser test can't run here, or "" when it can. */
let skip = "";
before(async () => {
  try { await (await launchBrowser()).close(); } catch (e) { skip = `Chromium can't launch: ${String(e instanceof Error ? e.message : e).split("\n")[0]}`; }
});

const STYLES = ["basic", "organic", "indie", "neon", "corporate"];
const beat = {
  vo: "Here is the big idea.",
  scene: {
    kind: "html", kicker: "Styled", title: "A styled beat",
    html: `<div class="st-frame"><h2 class="st-title" data-fx="up" data-cue="start">Big idea</h2></div>`,
    css: ".mine{color:red}",
  },
};

/** @param {string} name @param {Record<string, unknown> | undefined} theme @param {any[]} [lines] */
function write(name, theme, lines = [sample.lines[0], beat]) {
  const file = join(dir, `${name}.json`);
  writeFileSync(file, JSON.stringify({ ...sample, theme, lines }));
  return file;
}
/** @param {string} name @param {Record<string, unknown> | undefined} theme */
const load = (name, theme) => spec.loadSpec(write(name, theme));
/** @param {string} name @param {Record<string, unknown> | undefined} theme */
async function page(name, theme) {
  return readFileSync(await scenes.writeScenes(load(name, theme), join(dir, `out-${name}`), engine), "utf8");
}

for (const name of STYLES) {
  test(`built-in style ${name} passes check and reaches the page before the beat's css`, async () => {
    const html = await page(`s-${name}`, { htmlStyle: name });
    const style = html.indexOf(".free{"), own = html.indexOf(".mine{");
    assert.ok(style > 0 && own > style, "style kit nested under .free, ahead of the beat's own css");
    assert.match(html.slice(style, own), /\.st-frame/);
  });
}

test("an unset htmlStyle uses basic, and a spec without html beats gets no kit", async () => {
  const rule = readFileSync(join(engine, "styles", "basic.css"), "utf8").match(/^\.st-frame\{.*\}$/m)?.[0];
  assert.ok(rule && (await page("unset", undefined)).includes(rule), "basic's .st-frame rule is on the page");
  const file = write("plain", { htmlStyle: "neon" }, [sample.lines[0]]);
  const html = readFileSync(await scenes.writeScenes(spec.loadSpec(file), join(dir, "out-plain"), engine), "utf8");
  assert.doesNotMatch(html, /\.st-frame/);
});

for (const v of [42, "", "  "]) {
  test(`htmlStyle ${JSON.stringify(v)} fails check`, () => {
    assert.throws(() => load(`bad-${String(v).length}-${typeof v}`, { htmlStyle: v }), /theme\.htmlStyle/);
  });
}

test("a beat's own css wins over every kit in both frames, on every item", async (t) => {
  if (skip) { t.skip(skip); return; }
  const item = (n) => `<div class="st-item"><span class="st-num">0${n}</span><span class="st-icon">i</span><div><b class="st-label">L</b><small class="st-desc">D</small></div></div>`;
  const own = { ...beat, scene: { ...beat.scene,
    html: `<div class="st-frame"><div class="st-head">a</div><div class="st-list">${[1, 2, 3].map(item).join("")}</div></div>`,
    css: ".st-head{flex:0 0 55%;color:#123456}.st-desc{color:#123456}.st-icon{background:#654321}" } };
  const browser = await launchBrowser();
  try {
    for (const style of STYLES) for (const [name, format] of [["tall", { width: 1080, height: 1920 }], ["wide", { width: 1920, height: 1080 }]]) {
      const file = join(dir, `prec-${style}-${name}.json`);
      writeFileSync(file, JSON.stringify({ ...sample, format, theme: { htmlStyle: style }, lines: [sample.lines[0], own] }));
      const out = await scenes.writeScenes(spec.loadSpec(file), join(dir, `out-prec-${style}-${name}`), engine);
      const tab = await browser.newPage();
      await tab.goto(pathToFileURL(out).href);
      const got = await tab.evaluate(() => {
        const css = (/** @type {string} */ sel) => Array.from(document.querySelectorAll(sel), (e) => getComputedStyle(e));
        const head = css(".free-2 .st-head")[0];
        return { basis: head?.flexBasis, color: head?.color, desc: css(".free-2 .st-desc").map((s) => s.color), icon: css(".free-2 .st-icon").map((s) => s.backgroundColor) };
      });
      const want = { basis: "55%", color: "rgb(18, 52, 86)", desc: Array(3).fill("rgb(18, 52, 86)"), icon: Array(3).fill("rgb(101, 67, 33)") };
      assert.deepEqual(got, want, `${style} ${name}`);
      await tab.close();
    }
  } finally { await browser.close(); }
});

test("an unknown style name fails naming the built-ins", () => {
  assert.throws(() => load("bad", { htmlStyle: "fancy" }), /theme\.htmlStyle.*basic.*corporate/);
});

test("a custom .css file beside short.json is used", async () => {
  mkdirSync(join(dir, "styles"), { recursive: true });
  writeFileSync(join(dir, "styles", "mine.css"), ".st-frame{background:#123456}");
  assert.match(await page("custom", { htmlStyle: "styles/mine.css" }), /\.free\{\.st-frame\{background:#123456\}/);
});

for (const [what, css, msg] of [
  ["a transition", ".st-item{transition:all 1s}", /theme\.htmlStyle.*transition/],
  ["a <", ".st-item{content:'</style>'}", /theme\.htmlStyle.*"<"/],
  ["an unbalanced brace", "}.x{", /theme\.htmlStyle.*balanced/],
  ["a remote url", ".x{background:url(https://x.test/a.png)}", /theme\.htmlStyle.*url\(\)/],
]) {
  test(`a custom style with ${what} fails check`, () => {
    writeFileSync(join(dir, "evil.css"), css);
    assert.throws(() => load(`evil-${what}`, { htmlStyle: "evil.css" }), msg);
  });
}

test("a missing custom style fails naming the path", () => {
  assert.throws(() => load("missing", { htmlStyle: "nope.css" }), /theme\.htmlStyle.*nope\.css/);
});

test("editing a custom style after approval needs a new approval", () => {
  writeFileSync(join(dir, "app.css"), ".st-frame{color:#111111}");
  const file = write("approved", { htmlStyle: "app.css" });
  approval.approveDesign(file, spec.loadSpec(file), "Sam");
  approval.requireApproval(file, spec.loadSpec(file));
  writeFileSync(join(dir, "app.css"), ".st-frame{color:#222222}");
  assert.throws(() => approval.requireApproval(file, spec.loadSpec(file)), /changed since it was approved/);
});
