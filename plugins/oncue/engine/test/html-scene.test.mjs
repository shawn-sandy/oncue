// @ts-check
/**
 * An html beat: a hand-designed fragment with its own CSS, animated through the same cue slots as the fixed kinds.
 * It must land its cues on words, ship scoped CSS, expand icons, skip the brand row, reach the deck, and refuse
 * anything that would break deterministic capture.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import deck from "../dist/deck.js";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";
import timeline from "../dist/timeline.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-html-scene-"));
after(() => rmSync(dir, { recursive: true, force: true }));
copyFileSync(new URL("logo.png", example), join(dir, "logo.png"));

const scene = {
  kind: "html", kicker: "Hand drawn", title: "A {designed} beat", points: ["First point", "Second point"],
  html: `<div class="wrap"><h2 data-fx="up" data-cue="big">Big idea</h2><div class="pill" data-fx="pop" data-cue="tag" data-spot>{{icon:FiCheck}} Done</div></div>`,
  css: `.wrap{display:grid;place-items:center;height:100%}.pill{border-radius:999px;background:var(--accent);color:var(--ground)}`,
  cues: { big: { word: "idea" }, tag: { word: "done" } },
};
const line = { vo: "Here is the big idea. And we are done.", scene };
const lines = [sample.lines[0], line];

/** @param {string} name @param {any} s */
function write(name, s) {
  const file = join(dir, `${name}.json`);
  writeFileSync(file, JSON.stringify(s));
  return spec.loadSpec(file);
}
/** @param {Record<string, unknown>} patch */
const bad = (patch) => ({ ...sample, lines: [sample.lines[0], { vo: line.vo, scene: { ...scene, ...patch } }] });

test("cues land on their words", () => {
  const { spec: s } = write("tl", { ...sample, lines });
  const est = timeline.estimateWords(s);
  const tl = timeline.buildTimeline(s, est.words, est.seconds);
  assert.deepEqual(tl.warnings, []);
  const idea = est.words.find((/** @type {{ text: string }} */ w) => w.text === "idea.");
  assert.ok(idea);
  assert.equal(tl.scenes[1]?.cues["big"], timeline.LEAD + idea.start);
});

test("writeScenes emits the fragment full-bleed with scoped css, expanded icons and no brand row", async () => {
  const out = join(dir, "scenes");
  const html = readFileSync(await scenes.writeScenes(write("scenes", { ...sample, lines }), out, engine), "utf8");
  const sec = html.split("<section").slice(1)[1] ?? "";
  assert.match(sec, /<div class="free free-2">[\s\S]*data-cue="big"/);
  assert.match(sec, /<svg/);
  assert.doesNotMatch(sec, /\{\{icon/);
  assert.doesNotMatch(sec, /class="brand"/);
  assert.match(html, /\.free-2\{[^}]*\.wrap\{/);
});

test("the deck gets the header and the points", async () => {
  const out = join(dir, "html.pptx");
  await deck.writeDeck(write("deck", { ...sample, lines }), out);
  const zip = await JSZip.loadAsync(readFileSync(out));
  const xml = (await zip.file("ppt/slides/slide2.xml")?.async("string")) ?? "";
  assert.match(xml, /HAND DRAWN/);
  assert.match(xml, /First point/);
  assert.match(xml, /Second point/);
});

for (const [name, patch, msg] of /** @type {[string, Record<string, unknown>, RegExp][]} */ ([
  ["a script", { html: "<script>1</script>" }, /html/],
  ["an inline handler", { html: `<p onclick="x()" data-fx="up" data-cue="big">a</p>` }, /html/],
  ["a remote url", { html: `<img src="https://x.test/a.png">` }, /html/],
  ["a data-cue with no cues entry", { html: `<p data-fx="up" data-cue="nope">a</p>` }, /nope/],
  ["a css transition", { css: ".a{transition:all 1s}" }, /css/],
  ["css keyframes", { css: "@keyframes k{from{top:0}}" }, /css/],
  ["a remote css url", { css: ".a{background:url(https://x.test/a.png)}" }, /css/],
  ["a style-tag breakout in css", { css: ".a{}</style><script>1</script><style>" }, /css/],
  ["an uppercase style-tag breakout in css", { css: "</STYLE >" }, /css/],
  ["a srcset", { html: `<img srcset="/etc/hosts 1x">` }, /html/],
  ["a file href", { html: `<svg><use href="file:///etc/hosts"/></svg>` }, /html/],
  ["a poster", { html: `<video poster="x.png"></video>` }, /html/],
  ["an inline style with a url", { html: `<p style="background:url(x.png)">a</p>` }, /html/],
  ["an inline style transition", { html: `<p style="transition:all 1s">a</p>` }, /html/],
  ["css image-set", { css: `.a{background:image-set("x.png" 1x)}` }, /css/],
  ["an escaped url( in css", { css: ".a{background:\\75 rl(https://x.test/a.png)}" }, /css/],
  ["an escaped @import in css", { css: "\\@import 'x.css';" }, /css/],
  ["an escaped url( in an inline style", { html: `<p style="background:\\75 rl(x.png)">a</p>` }, /html/],
  ["a file: url in css", { css: ".a{background:url('file:///etc/hosts')}" }, /css/],
  ["an entity-encoded url( in an inline style", { html: `<p style="background:&#117;rl(x.png)">a</p>` }, /html/],
  ["a named-entity inline style", { html: `<p style="background:url&lpar;x.png)">a</p>` }, /html/],
  ["an unquoted inline style with a url", { html: `<p style=background:url(x.png)>a</p>` }, /html/],
  ["an unquoted inline style transition", { html: `<p style=transition:all>a</p>` }, /html/],
  ["a slash-delimited event handler", { html: `<svg/onload="x()"></svg>` }, /html/],
  ["a quote-delimited event handler", { html: `<p title="a"onclick="x()">a</p>` }, /html/],
  ["css that closes its wrapper early", { css: "}.scene{visibility:hidden}/*" }, /css/],
  ["css with a brace hidden in a string", { css: `.a{content:"{"}}.scene{visibility:hidden}` }, /css/],
  ["css with an unclosed brace", { css: ".a{color:red" }, /css/],
  ["css with an unterminated comment", { css: ".a{}/* never closed" }, /css/],
  ["an unknown data-fx", { html: `<p data-fx="slide" data-cue="big">a</p>` }, /slide/],
  ["a non-numeric data-delay", { html: `<p data-fx="up" data-delay="soon">a</p>` }, /data-delay/],
  ["an empty html", { html: " " }, /html/],
  // Elements that move or play by themselves: capture steps time frame by frame, so nothing may run on its own clock.
  ["an svg animate", { html: `<svg><rect width="9" height="9"><animate attributeName="x" to="9" dur="1s"/></rect></svg>` }, /animate/],
  ["an svg animateTransform", { html: `<svg><g><animateTransform attributeName="transform" type="rotate" to="360" dur="1s"/></g></svg>` }, /animatetransform/i],
  ["an svg animateMotion", { html: `<svg><circle r="4"><animateMotion dur="1s" path="M0,0 L9,9"/></circle></svg>` }, /animatemotion/i],
  ["an svg set", { html: `<svg><rect width="9" height="9"><set attributeName="fill" to="red" begin="1s"/></rect></svg>` }, /<set>/],
  ["a marquee", { html: "<marquee>news</marquee>" }, /marquee/],
  ["a video", { html: "<video></video>" }, /video/],
  ["an audio", { html: "<audio></audio>" }, /audio/],
  // render.ts throws on these, so check must refuse them first.
  ["an unquoted data-cue with no cues entry", { html: `<p data-fx="up" data-cue=nope>a</p>` }, /nope/],
  ["an empty data-cue", { html: `<p data-fx="up" data-cue="">a</p>` }, /data-cue/],
  ["an empty data-fx", { html: `<p data-fx="" data-cue="big">a</p>` }, /data-fx/],
  ["a data-fx with no value", { html: `<p data-fx data-cue="big">a</p>` }, /data-fx/],
  // The screen beat's own wiring: render.ts parses it as that beat's JSON and throws on anything else.
  ["a data-screen", { html: `<div data-screen="{}">a</div>` }, /data-screen/],
  ["a double-slash event handler", { html: `<svg//onload=x()></svg>` }, /html/],
  ["a slash and quote delimited handler", { html: `<p title='a'/onclick=x()>a</p>` }, /html/],
  ["a srcset with an entity-encoded remote entry", { html: `<img src="logo.png" srcset="data:image/png, 1w, https:&#47;&#47;x.test/a.png 4000w" sizes="100vw">` }, /srcset/],
  ["a src on a dotless host", { html: `<img src="//localhost:8080/a.png">` }, /src/],
  ["an element outside the allowlist", { html: `<svg><animate attributeName="fill" to="red"/></svg>` }, /animate/],
  ["a tag cut off at the end", { html: `<p class="a` }, /html/],
])) {
  test(`refuses ${name}`, () => assert.throws(() => write(`bad-${name}`, bad(patch)), msg));
}

test("the fixed kinds' css is nested, so class names in an html beat never pick it up", async (t) => {
  const { launchBrowser } = await import("./helpers/browser.mjs");
  let browser;
  try { browser = await launchBrowser(); } catch (e) { return t.skip(`Chromium can't launch: ${String(e).split("\n")[0]}`); }
  try {
    const card = sample.lines.find((/** @type {any} */ l) => l.scene.kind === "card");
    // Every class the templates style, used bare in an html beat.
    const clash = { ...scene, html: `<div class="tag" id="t">x</div><div class="card" id="c">y</div><h2 id="h">z</h2>`, css: "", cues: {} };
    const out = join(dir, "scope");
    const file = await scenes.writeScenes(write("scope", { ...sample, lines: [sample.lines[0], card, { vo: line.vo, scene: clash }] }), out, engine);
    const page = await browser.newPage();
    await page.goto(`file://${file}`);
    const css = await page.evaluate(() => {
      /** @param {string} sel */
      const st = (sel) => getComputedStyle(/** @type {Element} */ (document.querySelector(sel)));
      return { freeTag: st("#t").backgroundColor, freeCard: st("#c").borderTopWidth, freeH2: st("h2#h").margin, tplTag: st("section:nth-of-type(2) .tag").backgroundColor };
    });
    assert.equal(css.freeTag, "rgba(0, 0, 0, 0)", "html beat's .tag took the template pill fill");
    assert.equal(css.freeCard, "0px", "html beat's .card took the template border");
    assert.equal(css.freeH2, "0px");
    assert.notEqual(css.tplTag, "rgba(0, 0, 0, 0)", "the card beat lost its own .tag style");
  } finally { await browser.close(); }
});

test("an html beat's own classes b1, b2, b3 and blob keep their size and opacity", async (t) => {
  const { launchBrowser } = await import("./helpers/browser.mjs");
  let browser;
  try { browser = await launchBrowser(); } catch (e) { return t.skip(`Chromium can't launch: ${String(e).split("\n")[0]}`); }
  try {
    const own = `width:100%;height:400px;opacity:1`;
    const html = ["b1", "b2", "b3", "blob"].map((c) => `<div class="${c}" id="x-${c}" style="${own}">x</div>`).join("");
    const out = join(dir, "blobclash");
    const file = await scenes.writeScenes(write("blobclash", { ...sample, theme: { background: "glow" }, lines: [sample.lines[0], { vo: line.vo, scene: { ...scene, html, css: "", cues: {} } }] }), out, engine);
    const page = await browser.newPage();
    await page.goto(`file://${file}`);
    const seen = await page.evaluate(() => Object.fromEntries(["b1", "b2", "b3", "blob"].map((c) => {
      const el = /** @type {HTMLElement} */ (document.getElementById(`x-${c}`));
      const cs = getComputedStyle(el);
      return [c, { width: el.offsetWidth, opacity: cs.opacity, position: cs.position, radius: cs.borderRadius }];
    })));
    for (const [c, v] of Object.entries(seen)) {
      assert.equal(v.opacity, "1", `${c} lost its opacity`);
      assert.equal(v.position, "static", `${c} became positioned`);
      assert.equal(v.radius, "0px", `${c} was rounded`);
      assert.ok(v.width > 700, `${c} shrank to ${v.width}px`);
    }
    // The background glow is still drawn.
    assert.equal(await page.locator(".oc-blob-1, .oc-blob-2, .oc-blob-3").count(), 3);
  } finally { await browser.close(); }
});

test("a src of logo.png, a data URI, or an in-page # reference is still allowed", () => {
  const ok = `<img src="logo.png"><img src="data:image/png;base64,AAAA"><svg><use href="#a"/></svg><p data-fx="up" data-cue="big" style="color:red">a</p>`;
  assert.doesNotThrow(() => write("ok-refs", bad({ html: ok })));
});

test("an exported SVG with its xmlns, and a URL written as text, are allowed", () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0L10 10" stroke="currentColor"/></svg><p>See https://example.com</p>`;
  assert.doesNotThrow(() => write("ok-svg", bad({ html: svg })));
});

test("the page is written from the checked markup: icons expand in text only, and a dropped comment joins nothing", async () => {
  const html = `<p class="a" title="{{icon:FiCheck}}" data-fx="up" data-cue="big">{{icon:FiCheck}}</p><p><<!---->img src=x></p>`;
  const page = readFileSync(await scenes.writeScenes(write("serialized", bad({ html })), join(dir, "serialized"), engine), "utf8");
  const free = page.slice(page.indexOf('<div class="free free-2">'));
  assert.match(free, /<p class="a" title="\{\{icon:FiCheck\}\}" data-fx="up" data-cue="big"><span class="oc-icon"><svg/);
  assert.match(free, /&lt;img src=x>/);
  assert.doesNotMatch(free, /<img src=x/);
});

test("balanced css with braces inside strings and comments is allowed", () => {
  assert.doesNotThrow(() => write("ok-css", bad({ css: `.a{content:"{";color:red}/* } */ @media (min-width:1px){.b{color:blue}}` })));
});

test("a nested <section class=\"scene\"> in an html beat does not join the timeline", async (t) => {
  const { launchBrowser } = await import("./helpers/browser.mjs");
  try { await (await launchBrowser()).close(); } catch (e) { return t.skip(`Chromium can't launch: ${String(e).split("\n")[0]}`); }
  const { spawnSync } = await import("node:child_process");
  const folder = join(dir, "nested");
  (await import("node:fs")).mkdirSync(folder);
  copyFileSync(new URL("logo.png", example), join(folder, "logo.png"));
  const nested = { ...scene, html: `<section class="scene"><p data-fx="up">x</p></section>`, css: "", cues: {} };
  writeFileSync(join(folder, "short.json"), JSON.stringify({ ...sample, lines: [sample.lines[0], { vo: line.vo, scene: nested }] }));
  const run = spawnSync(process.execPath, ["dist/cli.js", "stills", join(folder, "short.json")], { cwd: engine, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
});

test("an html beat may use the pulse effect", () => {
  const { spec: s } = write("pulse", { ...sample, lines: [sample.lines[0], { ...line, scene: { ...scene, html: `<h2 data-fx="pulse" data-cue="big">Big idea</h2>` } }] });
  assert.equal(s.lines.length, 2);
});
