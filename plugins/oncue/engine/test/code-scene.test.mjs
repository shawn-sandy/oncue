// @ts-check
/**
 * The code scene kind (Codecast): code in an editor card that types itself out.
 * - loadSpec checks the editor's file, lines, ops, line numbers, focus and the review (initials only), naming the field
 * - slots() gives code, focus, review and caption cues; foley ticks on the code and pops on the review
 * - the scenes page marks removed lines to strike and fold, added lines to grow and type, and the focus line's glow
 * - the highlighter colours keywords, strings, numbers, comments and calls, and carries block comments across lines
 * - the deck draws the change as a still diff with the review's initials
 * - in the browser, typing reveals characters as a pure function of time and a removed line folds shut
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import capture from "../dist/capture.js";
import cues from "../dist/cues.js";
import deck from "../dist/deck.js";
import foley from "../dist/foley.js";
import hl from "../dist/highlight.js";
import timeline from "../dist/timeline.js";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-code-"));
after(() => rmSync(dir, { recursive: true, force: true }));
copyFileSync(new URL("logo.png", example), join(dir, "logo.png"));

/** @param {Record<string, unknown>} [over] */
const code = (over = {}) => ({
  kind: "code", kicker: "The fix", title: "Charts read the {theme}", file: "src/palette.ts", codeCue: { word: "now" }, focusCue: { word: "theme" },
  review: { initials: "jd", text: "What if the theme changes mid-session?", line: 14, cue: { word: "reviewer" } },
  code: [
    { n: 12, text: "export function palette(chart: Chart) {" },
    { n: 13, text: "  const colors = LIGHT; // always light", op: "del" },
    { n: 13, text: "  const mode = getTheme();", op: "add", focus: true },
    { n: 14, text: '  const colors = mode === "dark" ? DARK : LIGHT;', op: "add" },
    { n: 15, text: "  return chart.apply(colors, 0.85);" },
    { n: 16, text: "}" },
  ],
  ...over,
});
const VO = "Charts now read the theme, and a reviewer asked about switching.";

let n = 0;
/** @param {Record<string, any>} short */
function load(short) {
  const file = join(dir, `spec-${n++}.json`);
  writeFileSync(file, JSON.stringify({ ...sample, ...short }));
  return spec.loadSpec(file);
}
/** @param {Record<string, unknown>} [over] */
const one = (over) => load({ lines: [sample.lines[0], { vo: VO, scene: code(over) }] });

test("a code beat loads, as a diff or as a plain snippet with no ops", () => {
  assert.equal(one().spec.lines[1]?.scene.kind, "code");
  assert.doesNotThrow(() => one({ code: [{ text: "def f():" }, { text: "    return 1" }], review: undefined, focusCue: undefined }));
});

test("a bad code beat is rejected, naming its field", () => {
  assert.throws(() => one({ file: "" }), /lines\[1\]\.scene\.file: must be a non-empty string/);
  assert.throws(() => one({ code: [] }), /lines\[1\]\.scene\.code: needs at least one entry/);
  assert.throws(() => one({ code: [{ text: "a", op: "change" }] , review: undefined }), /code\[0\]\.op: must be "add" or "del"/);
  assert.throws(() => one({ code: [{ text: "a\nb" }], review: undefined }), /code\[0\]\.text: must be one line/);
  assert.throws(() => one({ code: [{ text: "a", n: 0 }], review: undefined }), /code\[0\]\.n: must be a whole line number/);
  assert.throws(() => one({ code: [{ text: "a", colour: "red" }], review: undefined }), /code\[0\]\.colour: is not a code line field/);
  assert.throws(() => one({ code: Array.from({ length: 17 }, () => ({ text: "x" })), review: undefined, focusCue: undefined }), /has 17 lines; keep a code beat to 16 or fewer/);
  assert.throws(() => one({ code: [{ text: "a" }], review: undefined }), /focusCue: needs at least one line with focus: true/);
  assert.throws(() => one({ review: { initials: "Jane Doe", text: "hi" } }), /review\.initials: must be 1 to 3 letters or digits/);
  assert.throws(() => one({ review: { initials: "JD", text: "hi", line: 99 } }), /review\.line: 99 is not the n of any line in code/);
  assert.throws(() => one({ review: { initials: "JD" } }), /review\.text: must be a non-empty string/);
  assert.throws(() => one({ review: { initials: "JD", text: "hi", line: 2 }, code: [{ text: "a" }, { text: "b", op: "del" }, { text: "c", op: "add", focus: true }] }), /review\.line: points at a removed line/);
});

test("a code beat's cue slots are code, focus, review and caption, and foley ticks and pops on them", () => {
  const sc = one().spec.lines[1]?.scene;
  assert.ok(sc);
  assert.deepEqual(cues.slots(sc).map((/** @type {{ id: string }} */ x) => x.id), ["code", "focus", "review", "caption"]);
  assert.equal(foley.defaultRole("code", "code"), "tick");
  assert.equal(foley.defaultRole("review", "code"), "pop");
  assert.equal(foley.slotShown(sc, "caption"), false, "no caption, no sound");
  assert.equal(foley.slotShown(sc, "review"), true);
});

test("the timeline warns when a code beat's typing outlasts it", () => {
  const { spec: s } = one();
  const words = timeline.estimateWords(s).words;
  assert.ok(!timeline.buildTimeline(s, words, 30).warnings.some((w) => w.includes("typing")), "a roomy beat types in time");
  const short = load({ lines: [sample.lines[0], { vo: "Now it reads the theme.", scene: code({ review: undefined, focusCue: undefined, codeCue: { word: "theme" } }) }, sample.lines.at(-1)] }).spec;
  const warn = timeline.buildTimeline(short, timeline.estimateWords(short).words, 30).warnings.find((w) => w.includes("typing"));
  assert.match(warn ?? "", /scene 2 code: the typing runs [\d.]+ s past the beat/);
});

test("the highlighter colours each kind of token and carries a block comment across lines", () => {
  const [a, b, c] = hl.highlight(['const x = f("hi", 42); // note', "/* open", "still */ return y;"], "ts");
  const kinds = (/** @type {{ text: string, kind: string }[]} */ t) => t.filter((k) => k.kind !== "plain").map((k) => `${k.kind}:${k.text}`);
  assert.deepEqual(kinds(a ?? []), ["kw:const", "fn:f", 'str:"hi"', "num:42", "com:// note"]);
  assert.deepEqual(kinds(b ?? []), ["com:/* open"]);
  assert.deepEqual(kinds(c ?? []), ["com:still */", "kw:return"]);
  assert.deepEqual(kinds(hl.highlight(["def f(): # done"], "py")[0] ?? []), ["kw:def", "fn:f", "com:# done"]);
  assert.equal(hl.languageOf("src/app.tsx"), "tsx");
  assert.equal(hl.languageOf("x.txt", "Python"), "py");
});

test("the scenes page strikes and folds removed lines, grows and types added ones, and pins the reviewer's initials", async () => {
  const html = readFileSync(await scenes.writeScenes(one(), join(dir, "scenes"), engine), "utf8");
  const beat = html.split("<section").slice(1)[1] ?? "";
  assert.match(beat, /<span class="ed-tab">src\/palette\.ts<\/span>/);
  assert.match(beat, /class="cl del" data-fx="collapse" data-cue="code"/);
  assert.match(beat, /class="strike" data-fx="drawX" data-cue="code"/);
  // Added lines open after the removal and type in turn, each keeping its highlighting.
  const keys = [...beat.matchAll(/data-fx="key" data-cue="code" data-delay="([\d.]+)" data-dur="([\d.]+)" data-len="(\d+)" data-from="(\d+)"/g)].map((m) => m.slice(1).map(Number));
  assert.equal(keys.length, 2);
  assert.ok(keys[0] && keys[1] && keys[0][0] >= 0.5 && keys[1][0] > keys[0][0] + keys[0][1], `typed in order: ${JSON.stringify(keys)}`);
  assert.deepEqual(keys[0]?.slice(2), ["  const mode = getTheme();".length, 2]);
  assert.match(beat, /<span class="k-kw">const<\/span>/);
  assert.match(beat, /class="cl add focus" data-fx="grow"/);
  assert.match(beat, /class="glow" data-fx="fade" data-cue="focus" data-dur="0.3" data-spot/);
  assert.match(beat, /class="cd" data-fx="dim" data-cue="focus"/);
  // Initials only, upper-cased, on the line and on the comment.
  assert.match(beat, /<b class="pin"[^>]*>JD<\/b>/);
  assert.match(beat, /<b class="badge">JD<\/b><div class="rv-text">What if the theme changes mid-session\?<\/div><span class="rv-line">L14<\/span>/);
  // A snippet with no ops types every line and folds nothing.
  const plain = readFileSync(await scenes.writeScenes(one({ code: [{ text: "def f():" }, { text: "" }, { text: "    return 1" }], review: undefined, focusCue: undefined }), join(dir, "plain"), engine), "utf8").split("<section").slice(1)[1] ?? "";
  assert.equal([...plain.matchAll(/data-fx="key"/g)].length, 2, "blank lines are not typed");
  assert.doesNotMatch(plain, /collapse|data-fx="grow"/);
});

test("long lines keep a readable size and are cut with an ellipsis instead of shrinking", () => {
  const long = { kind: "code", kicker: "K", title: "T", file: "a.ts", code: [{ text: `const value = ${"x".repeat(80)};` }] };
  const portrait = scenes.codeLayout(long, false), wide = scenes.codeLayout(long, true);
  assert.equal(portrait.size, 28);
  assert.ok(portrait.texts[0]?.endsWith("…") && (portrait.texts[0]?.length ?? 0) <= 45, portrait.texts[0]);
  assert.ok((wide.texts[0]?.length ?? 0) > (portrait.texts[0]?.length ?? 0), "landscape fits more");
  assert.equal(scenes.codeLayout({ ...long, code: [{ text: "\tok" }] }, false).texts[0], "  ok");
});

for (const [w, h] of [[1080, 1920], [1920, 1080]]) {
  test(`${w}×${h}: the deck draws the change as a still diff with the reviewer's initials`, async () => {
    const out = join(dir, `deck-${w}x${h}.pptx`);
    await deck.writeDeck(load({ format: { width: w, height: h }, lines: [sample.lines[0], { vo: VO, scene: code() }] }), out);
    const xml = (await (await JSZip.loadAsync(readFileSync(out))).file("ppt/slides/slide2.xml")?.async("string")) ?? "";
    for (const name of ["editor", "code-del-1", "code-add-2", "code-add-3", "review-initials"]) assert.ok(xml.includes(`name="${name}"`), `no ${name}`);
    assert.match(xml, /strike="sngStrike"/);
    assert.match(xml, />JD</);
    assert.ok(xml.includes("src/palette.ts"));
  });
}

// Browser
let browser = /** @type {import("playwright").Browser | undefined} */ (undefined);
let unavailable = "";
before(async () => { try { browser = await (await import("playwright")).chromium.launch(capture.launchOptions()); } catch (e) { unavailable = `Chromium can't launch: ${String(e).split("\n")[0]}`; } });
after(async () => { await browser?.close(); });

/** Beat 2 runs 3 to 9 s; its code cue is at 4 s. */
const TIMELINE = { lead: 0, duration: 9, scenes: [
  { start: 0, end: 3, cues: { line: 0.1, headline: 0.1, sub: 1 } },
  { start: 3, end: 9, cues: { line: 3.1, code: 4, focus: 7, review: 8, caption: 8.5 } },
] };

test("typing reveals characters as a pure function of time, and the removed line folds shut", async (t) => {
  if (unavailable || !browser) return t.skip(unavailable);
  const file = await scenes.writeScenes(one(), join(dir, "browser"), engine);
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.addInitScript(`window.TIMELINE = ${JSON.stringify(TIMELINE)};`);
  await p.goto(`file://${file}`);
  await p.waitForFunction(() => /** @type {any} */ (window).ready === true || /** @type {any} */ (window).bootError);
  const at = (/** @type {number} */ tt) => p.evaluate((x) => {
    /** @type {any} */ (window).renderAt(x);
    const sc = /** @type {HTMLElement} */ (document.querySelectorAll("#stage > section.scene")[1]);
    const tx = /** @type {HTMLElement} */ (sc.querySelector(".add .tx"));
    const del = /** @type {HTMLElement} */ (sc.querySelector(".cl.del"));
    return { n: Number(tx.style.getPropertyValue("--n")), caret: tx.style.getPropertyValue("--caret"), shown: tx.style.opacity, del: del.getBoundingClientRect().height };
  }, tt);
  const before = await at(3.5);
  assert.equal(before.shown, "0", "hidden before the cue");
  assert.ok(before.del > 10, "the removed line is still there before the cue");
  const mid = await at(4.75), again = await at(4.75);
  assert.deepEqual(mid, again, "the same frame at the same time");
  assert.ok(mid.n > 2 && mid.n < 26 && mid.caret === "1", `mid-typing: ${JSON.stringify(mid)}`);
  const done = await at(6.5);
  assert.equal(done.n, 26, "the whole line is typed");
  assert.equal(done.caret, "0", "the caret leaves when the line is done");
  assert.ok(done.del < 0.5, `the removed line has folded: ${done.del}`);
  await p.close();
});
