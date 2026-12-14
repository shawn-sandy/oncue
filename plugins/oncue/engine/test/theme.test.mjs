// @ts-check
/**
 * Theme tokens: loadSpec checks `theme` and `brand.deckFonts.mono`, `check` warns on low-contrast colour pairs,
 * and both renderers follow each token. A spec without a theme renders the DEFAULTS look.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import deck from "../dist/deck.js";
import scenes from "../dist/scenes.js";
import spec from "../dist/spec.js";

const engine = fileURLToPath(new URL("..", import.meta.url));
const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-theme-"));
copyFileSync(new URL("logo.png", example), join(dir, "logo.png"));
after(() => rmSync(dir, { recursive: true, force: true }));

const VALUES = {
  radius: ["sharp", "soft", "round"],
  type: ["small", "regular", "large"],
  density: ["compact", "regular", "airy"],
  background: ["glow", "subtle", "flat"],
  header: ["brand", "logo", "none"],
  stroke: ["bold", "hairline"],
  weight: ["heavy", "semibold"],
};
// The look of a spec with no theme: flat, hairline, soft corners and semibold headings.
const DEFAULTS = { radius: "soft", type: "regular", density: "regular", background: "flat", header: "brand", stroke: "hairline", weight: "semibold" };
const CONTENT_SCENES = sample.lines.filter((/** @type {any} */ l) => l.scene.kind !== "hook" && l.scene.kind !== "cta").length;

let n = 0;
/** Writes a spec beside OnCue logo and returns its path. @param {Record<string, any>} short */
function write(short) {
  const file = join(dir, `short-${n++}.json`);
  writeFileSync(file, JSON.stringify(short));
  return file;
}
/** The sample spec with a theme (and optional brand overrides). @param {unknown} theme @param {Record<string, any>} [brand] */
const themed = (theme, brand = {}) => ({ ...sample, theme, brand: { ...sample.brand, ...brand } });

/** Writes the scenes page for a spec and returns its HTML. @param {Record<string, any>} short */
async function page(short) {
  return readFileSync(await scenes.writeScenes(spec.loadSpec(write(short)), join(dir, `scenes-${n++}`), engine), "utf8");
}
/** One property of one CSS rule in the scenes page, e.g. prop(html, ".card", "border-radius") → "36px". */
function prop(/** @type {string} */ html, /** @type {string} */ selector, /** @type {string} */ name) {
  const sel = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[}\\n])${sel}\\{(?:[^}]*?;)?${name}:([^;}]+)`, "m").exec(html)?.[1];
}

/** Writes the deck for a spec and returns each slide's XML, in order. @param {Record<string, any>} short */
async function slides(short) {
  const out = join(dir, `deck-${n++}.pptx`);
  await deck.writeDeck(spec.loadSpec(write(short)), out);
  const zip = await JSZip.loadAsync(readFileSync(out));
  const names = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => Number(/\d+/.exec(a)?.[0]) - Number(/\d+/.exec(b)?.[0]));
  return Promise.all(names.map(async (f) => (await zip.file(f)?.async("string")) ?? ""));
}
const LIST = sample.lines.findIndex((/** @type {any} */ l) => l.scene.kind === "list");
const CHAT = sample.lines.findIndex((/** @type {any} */ l) => l.scene.kind === "chat");
/** Corner `adj` values of every rounded rectangle on a slide. @param {string} xml */
const corners = (xml) => [...xml.matchAll(/prst="roundRect">\s*<a:avLst>\s*<a:gd name="adj" fmla="val (\d+)"/g)].map((m) => Number(m[1]));
/** Point size (in hundredths) of the run holding `text`. @param {string} xml @param {string} text */
const size = (xml, text) => Number(new RegExp(`<a:rPr[^>]*sz="(\\d+)"(?:(?!</a:r>).)*<a:t>${text}`, "s").exec(xml)?.[1]);
/** Top edges (EMU) of the rounded rectangles on a slide, in order. @param {string} xml */
const tops = (xml) => [...xml.matchAll(/<a:off x="\d+" y="(\d+)"\/>\s*<a:ext cx="\d+" cy="\d+"\/>\s*<\/a:xfrm>\s*<a:prstGeom prst="roundRect"/g)].map((m) => Number(m[1]));

// loadSpec

for (const key of Object.keys(VALUES)) {
  test(`rejects an unknown theme.${key} value, naming the field and the allowed values`, () => {
    const allowed = VALUES[/** @type {keyof typeof VALUES} */ (key)].join(", ");
    assert.throws(() => spec.loadSpec(write(themed({ [key]: "pill" }))), new RegExp(`theme\\.${key}\\b.*${allowed}`));
  });
}

test("rejects an unknown theme key, naming it", () => {
  assert.throws(() => spec.loadSpec(write(themed({ shape: "round" }))), /theme\.shape\b/);
});

// JSON.parse keeps "__proto__" as an own key, and both names exist on every object's prototype.
for (const key of ["toString", "__proto__"]) {
  test(`rejects theme key ${key}, naming it`, () => {
    const file = write(sample);
    writeFileSync(file, readFileSync(file, "utf8").replace(/^\{/, `{"theme":{"${key}":"round"},`));
    assert.throws(() => spec.loadSpec(file), new RegExp(`short\\.json theme\\.${key}\\b`));
  });
}

for (const bad of ["round", [], null, 3]) {
  test(`rejects theme ${JSON.stringify(bad)}, which is not an object`, () => {
    assert.throws(() => spec.loadSpec(write(themed(bad))), /short\.json theme: /);
  });
}

test("accepts every theme value, and no theme", () => {
  for (const [key, values] of Object.entries(VALUES)) for (const v of values) assert.equal(spec.loadSpec(write(themed({ [key]: v }))).spec.theme?.[key], v);
  assert.equal(spec.loadSpec(write(sample)).spec.theme, undefined);
});

test("brand.deckFonts.mono is optional but must be a font name when given", () => {
  assert.throws(() => spec.loadSpec(write(themed(undefined, { deckFonts: { ...sample.brand.deckFonts, mono: "" } }))), /brand\.deckFonts\.mono/);
  assert.throws(() => spec.loadSpec(write(themed(undefined, { deckFonts: { ...sample.brand.deckFonts, mono: 5 } }))), /brand\.deckFonts\.mono/);
  assert.equal(spec.loadSpec(write(themed(undefined, { deckFonts: { ...sample.brand.deckFonts, mono: "Menlo" } }))).spec.brand.deckFonts.mono, "Menlo");
});

// Contrast

test("contrast follows the WCAG formula", () => {
  assert.equal(spec.contrast("#000000", "#ffffff").toFixed(2), "21.00");
  assert.equal(spec.contrast("#767676", "#ffffff").toFixed(2), "4.54");
  assert.equal(spec.contrast("#ffffff", "#767676"), spec.contrast("#767676", "#ffffff"));
  assert.equal(spec.contrast("#336699", "#336699"), 1);
});

test("the sample palette has no low-contrast pair", () => {
  assert.deepEqual(spec.contrastWarnings(sample.brand.colors), []);
});

test("a drawn pair under 4.5:1 warns naming both keys", () => {
  const c = sample.brand.colors;
  // muted as dark as card is also too dark on ground; only pairs drawing muted may warn.
  const warnings = spec.contrastWarnings({ ...c, muted: c.card });
  assert.ok(warnings.every((w) => /colors\.muted\b/.test(w)), warnings.join("\n"));
  assert.ok(warnings.some((w) => /muted\b.*\bcard\b/.test(w)), warnings.join("\n"));
  assert.match(spec.contrastWarnings({ ...c, highlight: c.ground }).join("\n"), /ground\b.*\bhighlight\b/);
  // {accent} and `code` inside a card row's value sit on the panel.
  assert.match(spec.contrastWarnings({ ...c, panel: "#226e63" }).join("\n"), /accent on brand\.colors\.panel\b/);
  assert.match(spec.contrastWarnings({ ...c, ink: c.panel }).join("\n"), /ink on brand\.colors\.panel\b/);
});

test("a ratio just under 4.5:1 never prints as 4.50:1", () => {
  // #b5502b on #f6f1e7 is 4.498:1: rounding to two places would print a failing pair as passing.
  const c = { ...sample.brand.colors, ground: "#f6f1e7", highlight: "#b5502b" };
  assert.ok(spec.contrast(c.highlight, c.ground) < 4.5);
  const w = spec.contrastWarnings(c).find((x) => /highlight on brand\.colors\.ground\b/.test(x));
  assert.ok(w, "no warning for highlight on ground");
  assert.match(w, / 4\.49:1/);
});

test("check prints contrast warnings for a weak palette and none for the sample", () => {
  const run = (/** @type {string} */ file) => spawnSync(process.execPath, ["dist/cli.js", "check", file], { cwd: engine, encoding: "utf8" });
  const good = run(write(sample));
  assert.equal(good.status, 0, good.stderr);
  assert.doesNotMatch(good.stderr, /warning/);
  const weak = run(write(themed(undefined, { colors: { ...sample.brand.colors, muted: sample.brand.colors.card } })));
  assert.equal(weak.status, 0, weak.stderr);
  assert.match(weak.stderr, /warning:.*muted\b.*\bcard\b/);
});

// Scenes page

test("no theme and a theme listing every default write the same scenes page and deck", async () => {
  assert.equal(await page(themed(DEFAULTS)), await page(sample));
  assert.deepEqual(await slides(themed(DEFAULTS)), await slides(sample));
});

test("radius scales card corners and leaves pills round", async () => {
  assert.equal(prop(await page(sample), ".card", "border-radius"), "19.8px");
  assert.equal(prop(await page(themed({ radius: "round" })), ".card", "border-radius"), "36px");
  const sharp = await page(themed({ radius: "sharp" }));
  assert.equal(prop(sharp, ".card", "border-radius"), "7.2px");
  assert.equal(prop(sharp, ".panel", "border-radius"), "8.8px");
  assert.equal(prop(sharp, ".pill", "border-radius"), "999px");
});

test("type scales every font size", async () => {
  assert.equal(prop(await page(sample), "h2", "font-size"), "80px");
  const large = await page(themed({ type: "large" }));
  assert.equal(prop(large, "h2", "font-size"), "88px");
  assert.equal(prop(large, ".kicker", "font-size"), "35.2px");
  assert.equal(prop(await page(themed({ type: "small" })), "h2", "font-size"), "72px");
});

test("density scales gaps and paddings, not the frame margins", async () => {
  assert.equal(prop(await page(sample), ".stack", "gap"), "30px");
  const airy = await page(themed({ density: "airy" }));
  assert.equal(prop(airy, ".stack", "gap"), "39px");
  assert.equal(prop(airy, ".content", "left"), "90px");
  assert.equal(prop(await page(themed({ density: "compact" })), ".stack", "gap"), "22.5px");
});

test("background: glow keeps three lights, subtle dims them, flat has none", async () => {
  const count = (/** @type {string} */ html) => (html.match(/class="oc-blob /g) ?? []).length;
  assert.equal(count(await page(sample)), 0, "no theme is flat");
  const glow = await page(themed({ background: "glow" }));
  assert.equal(count(glow), 3);
  assert.equal(prop(glow, ".oc-blob", "opacity"), "0.55");
  const subtle = await page(themed({ background: "subtle" }));
  assert.equal(count(subtle), 3);
  assert.equal(prop(subtle, ".oc-blob", "opacity"), "0.22");
  assert.equal(count(await page(themed({ background: "flat" }))), 0);
});

test("header: brand shows logo and name, logo drops the name, none drops the row", async () => {
  const rows = (/** @type {string} */ html) => [...html.matchAll(/<div class="brand">(.*?)<\/div>/g)].map((m) => m[1] ?? "");
  const brand = rows(await page(sample));
  assert.equal(brand.length, CONTENT_SCENES);
  assert.ok(brand.every((r) => r.includes("<img") && r.includes(sample.brand.name)));
  const logo = rows(await page(themed({ header: "logo" })));
  assert.equal(logo.length, CONTENT_SCENES);
  assert.ok(logo.every((r) => r.includes("<img") && !r.includes(sample.brand.name)));
  assert.equal(rows(await page(themed({ header: "none" }))).length, 0);
});

// Deck

test("objective: sharp, no header and flat change both outputs", async () => {
  const theme = { radius: "sharp", header: "none", background: "flat" };
  const html = await page(themed(theme));
  assert.doesNotMatch(html, /class="oc-blob /);
  assert.doesNotMatch(html, /class="brand"/);
  assert.equal(prop(html, ".card", "border-radius"), "7.2px");
  const [base, sharp] = await Promise.all([slides(themed({ radius: "round" })), slides(themed(theme))]);
  const was = corners(base[LIST] ?? ""), now = corners(sharp[LIST] ?? "");
  assert.ok(was.length >= 3, `only ${was.length} rounded shapes on the list slide`);
  assert.deepEqual(now.map((v, i) => Math.abs(v - (was[i] ?? 0) / 5) <= 1), was.map(() => true), `${now} vs ${was}`);
  assert.match(base[LIST] ?? "", /<a:t>OnCue<\/a:t>/);
  assert.doesNotMatch(sharp[LIST] ?? "", /<a:t>OnCue<\/a:t>/);
  assert.doesNotMatch(sharp[LIST] ?? "", /descr="OnCue logo"/);
});

test("deck: radius leaves the call-to-action pill's corners alone", async () => {
  const last = (/** @type {string[]} */ d) => corners(d[d.length - 1] ?? "");
  const [base, sharp] = await Promise.all([slides(sample), slides(themed({ radius: "sharp" }))]);
  assert.ok(last(base).length > 0, "no rounded shapes on the cta slide");
  assert.deepEqual(last(sharp), last(base));
});

test("deck: header logo keeps the logo and drops the name", async () => {
  const [s] = [(await slides(themed({ header: "logo" })))[LIST] ?? ""];
  assert.match(s, /descr="OnCue logo"/);
  assert.doesNotMatch(s, /<a:t>OnCue<\/a:t>/);
});

test("deck: type scales point sizes", async () => {
  const [base, large, small] = await Promise.all([slides(sample), slides(themed({ type: "large" })), slides(themed({ type: "small" }))]);
  assert.equal(size(base[LIST] ?? "", "THE PROBLEM"), 1300);
  assert.equal(size(large[LIST] ?? "", "THE PROBLEM"), 1430);
  assert.equal(size(base[LIST] ?? "", "Making a video"), 3200);
  assert.equal(size(large[LIST] ?? "", "Making a video"), 3520);
  assert.equal(size(small[LIST] ?? "", "Making a video"), 2880);
});

test("deck: density spreads or closes up the list rows", async () => {
  const pitch = (/** @type {string[]} */ deckXml) => { const t = tops(deckXml[LIST] ?? ""); return (t[1] ?? 0) - (t[0] ?? 0); };
  const [base, airy, compact] = await Promise.all([slides(sample), slides(themed({ density: "airy" })), slides(themed({ density: "compact" }))]);
  assert.equal(pitch(base), Math.round(1.5 * 914400), "the list rows sit 1.5 in apart at regular density");
  assert.ok(pitch(airy) > pitch(base) && pitch(base) > pitch(compact), `${pitch(compact)} < ${pitch(base)} < ${pitch(airy)}`);
});

test("deck: deckFonts.mono sets the mono runs, Courier New without it", async () => {
  const menlo = (await slides(themed(undefined, { deckFonts: { ...sample.brand.deckFonts, mono: "Menlo" } })))[LIST] ?? "";
  assert.match(menlo, /typeface="Menlo"/);
  assert.doesNotMatch(menlo, /Courier New/);
  assert.match((await slides(sample))[LIST] ?? "", /typeface="Courier New"/);
});

test("deck: font names with XML characters are escaped once, in the slides and the theme", async () => {
  const out = join(dir, `deck-${n++}.pptx`);
  await deck.writeDeck(spec.loadSpec(write(themed(undefined, { deckFonts: { head: "A&B Sans", body: "Calibri", mono: "M<N> \"Mono\"" } }))), out);
  const zip = await JSZip.loadAsync(readFileSync(out));
  const parts = await Promise.all(Object.keys(zip.files).filter((f) => /^ppt\/(slides\/slide\d+|theme\/theme\d+)\.xml$/.test(f))
    .map(async (f) => [f, (await zip.file(f)?.async("string")) ?? ""]));
  // pptxgenjs writes fontFace into typeface="…" as is: a bare & or a stray quote makes the XML malformed.
  const bad = parts.filter(([, xml]) => /&(?!(?:amp|lt|gt|quot|apos);|#\d+;)|typeface="[^"]*[<>][^"]*"/.test(xml)).map(([f]) => f);
  assert.deepEqual(bad, []);
  const all = parts.map(([, xml]) => xml).join("\n");
  assert.match(all, /typeface="A&amp;B Sans"/);
  assert.match(all, /typeface="M&lt;N&gt; &quot;Mono&quot;"/);
});

// stroke and weight

test("stroke: hairline, the default, draws 1px borders and a 2px panel rule; bold draws 2px and 3px", async () => {
  const BORDERED = [".card", ".bubble", ".player", ".tile", ".photo"];
  const bold = await page(themed({ stroke: "bold" })), thin = await page(sample);
  for (const sel of BORDERED) {
    assert.equal(prop(bold, sel, "border"), "2px solid var(--rule)", sel);
    assert.equal(prop(thin, sel, "border"), "1px solid var(--rule)", sel);
  }
  assert.equal(prop(bold, ".hr", "height"), "3px");
  assert.equal(prop(thin, ".hr", "height"), "2px");
});

test("weight: semibold, the default, sets headings, panel title and step numbers to 600; heavy sets 800", async () => {
  const heavy = await page(themed({ weight: "heavy" })), semi = await page(sample);
  for (const sel of ["h1,h2", ".pt", ".num"]) {
    assert.equal(prop(heavy, sel, "font-weight"), "800", sel);
    assert.equal(prop(semi, sel, "font-weight"), "600", sel);
  }
  // Only the 800s move: the result bar keeps its 700.
  assert.equal(prop(semi, ".result", "font-weight"), "700");
});

/** Each named shape on a slide and the width and colour of its outline. @param {string} xml */
const outlines = (xml) => [...xml.matchAll(/<p:sp>.*?<\/p:sp>/gs)].map(([sp]) => ({
  name: /<p:cNvPr id="\d+" name="([^"]*)"/.exec(sp)?.[1] ?? "",
  w: /<a:ln w="(\d+)"/.exec(sp)?.[1],
  color: /<a:ln[^>]*>\s*<a:solidFill>\s*<a:srgbClr val="([0-9A-Fa-f]{6})"/.exec(sp)?.[1]?.toUpperCase(),
}));

test("deck: hairline outlines item, turn, tile, player and image shapes in the rule colour, and nothing else", async () => {
  // The sample has no image beat, so add one that shows the logo.
  const cta = sample.lines.length - 1;
  const lines = [...sample.lines.slice(0, cta), { vo: "Here is the logo.", scene: { kind: "image", kicker: "Picture", title: "The {logo}", src: "logo.png", alt: "The logo" } }, ...sample.lines.slice(cta)];
  const rule = sample.brand.colors.rule.slice(1).toUpperCase();
  const OUTLINED = /^(item|turn|tile)-\d+$|^(player|image)$/;
  const shapes = (await slides({ ...themed({ stroke: "hairline" }), lines })).flatMap(outlines);
  const lined = shapes.filter((x) => x.w === "9525");
  for (const kind of ["item", "turn", "tile", "player", "image"]) assert.ok(lined.some((x) => x.name.startsWith(kind)), `no hairline on a ${kind} shape`);
  assert.deepEqual(lined.filter((x) => !OUTLINED.test(x.name)).map((x) => x.name), [], "hairline on a shape that should have none");
  assert.deepEqual(shapes.filter((x) => OUTLINED.test(x.name) && (x.w !== "9525" || x.color !== rule)).map((x) => x.name), []);
  for (const name of ["panel", "result", "pill"]) assert.ok(shapes.some((x) => x.name === name && x.w !== "9525"), `${name} missing or outlined`);
  const bold = (await slides({ ...themed({ stroke: "bold" }), lines })).flatMap(outlines);
  assert.deepEqual(bold.filter((x) => x.w === "9525").map((x) => x.name), []);
});

test("deck: the you bubble's text is the ground colour on highlight", async () => {
  const chat = (await slides(sample))[CHAT] ?? "";
  const you = /<a:rPr[^>]*>\s*<a:solidFill>\s*<a:srgbClr val="([0-9A-F]{6})"\/>(?:(?!<\/a:r>).)*<a:t>“/s.exec(chat);
  assert.ok(you, "no you bubble text on the chat slide");
  assert.equal(you[1], sample.brand.colors.ground.slice(1).toUpperCase());
});

test("check warns before stills when a brand font or weight is missing", () => {
  const run = (/** @type {string} */ file) => spawnSync(process.execPath, ["dist/cli.js", "check", file], { cwd: engine, encoding: "utf8" });
  const none = run(write(themed(undefined, { fonts: { ...sample.brand.fonts, sans: "no-such-font" } })));
  assert.equal(none.status, 0, none.stderr);
  assert.match(none.stderr, /warning:.*brand\.fonts\.sans "no-such-font" is not installed.*npm install @fontsource\/no-such-font/);
  assert.doesNotMatch(run(write(sample)).stderr, /brand\.fonts/);
});

/** An engine folder holding only the named @fontsource files, for fontWarnings. @param {Record<string, number[]>} pkgs */
function fakeEngine(pkgs) {
  const root = mkdtempSync(join(tmpdir(), "oncue-fonts-"));
  after(() => rmSync(root, { recursive: true, force: true }));
  for (const [pkg, weights] of Object.entries(pkgs)) {
    const files = join(root, "node_modules", "@fontsource", pkg, "files");
    mkdirSync(files, { recursive: true });
    for (const w of weights) writeFileSync(join(files, `${pkg}-latin-${w}-normal.woff2`), "");
  }
  return root;
}

test("fontWarnings names an installed font that lacks a needed weight", () => {
  const root = fakeEngine({ sans: [400, 600, 700, 800], mono: [400] });
  const w = scenes.fontWarnings({ sans: "sans", mono: "mono" }, root);
  assert.equal(w.length, 1);
  assert.match(w[0], /brand\.fonts\.mono "mono" has no 600 weight/);
  assert.deepEqual(scenes.fontWarnings({ sans: "sans", mono: "sans" }, root), []);
});

test("fontWarnings checks the hand font only when an html beat needs it", () => {
  const root = fakeEngine({ sans: [400, 600, 700, 800], mono: [400, 600] });
  const fonts = { sans: "sans", mono: "mono" };
  assert.deepEqual(scenes.fontWarnings(fonts, root, false), []);
  assert.match(scenes.fontWarnings(fonts, root, true).join("\n"), /caveat/);
});
