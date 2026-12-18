// @ts-check
/**
 * loadSpec checks each scene kind's required fields and every cue's shape, so `check` refuses a storyboard that
 * `deck`, `stills` and `video` would crash on, and the message names the field to fix.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import spec from "../dist/spec.js";

const example = new URL("../examples/sample/", import.meta.url);
const sample = JSON.parse(readFileSync(new URL("short.json", example), "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-scene-fields-"));
after(() => rmSync(dir, { recursive: true, force: true }));
copyFileSync(new URL("logo.png", example), join(dir, "logo.png"));

/** Loads the sample with beat 1's scene swapped for this one. @param {Record<string, unknown>} scene */
const load = (scene) => {
  const file = join(dir, "short.json");
  writeFileSync(file, JSON.stringify({ ...sample, lines: [{ vo: "One two three.", scene }] }));
  return () => spec.loadSpec(file);
};

const cue = { word: "two" };
const valid = {
  hook: { kind: "hook", headline: "Hi", headlineCue: cue },
  list: { kind: "list", kicker: "K", title: "T", items: [{ icon: "FiLayers", title: "A", cue }] },
  card: { kind: "card", kicker: "K", title: "T", card: { title: "C", rows: [{ label: "L", value: "V", cue }] } },
  chat: { kind: "chat", kicker: "K", title: "T", turns: [{ from: "you", text: "Hi", cue }] },
  steps: { kind: "steps", kicker: "K", title: "T", steps: [{ title: "S", cue }], result: { text: "R" } },
  grid: { kind: "grid", kicker: "K", title: "T", tiles: [{ icon: "FiLayers", label: "L", cue }] },
  media: { kind: "media", kicker: "K", title: "T", moments: [{ time: "0:01", label: "L", cue }] },
  cta: { kind: "cta", headline: "Go", pill: { icon: "FiGithub", text: "repo" } },
  image: { kind: "image", kicker: "K", title: "T", src: "logo.png", alt: "The logo", imageCue: cue },
};

test("the sample and one valid scene of each kind load", () => {
  spec.loadSpec(fileURLToPath(new URL("short.json", example)));
  for (const scene of Object.values(valid)) load(scene)();
});

// 2.15.1 rendered these (check, deck and stills): JSON null in an optional field means "not set".
test("null in an optional cue or part counts as unset", () => {
  load({ kind: "hook", headline: "Hi", headlineCue: null, sub: "s", subCue: null })();
  load({ ...valid.cta, pill: null })();
  load({ ...valid.steps, steps: [{ title: "S", cue: null }], result: null })();
  load({ ...valid.hook, sub: null })();
  load({ ...valid.card, card: { title: "C", rows: [], tags: null } })();
  load({ kind: "html", kicker: "K", title: "T", html: "<p>x</p>", points: null, cues: null })();
});

// 2.15.1 rendered an empty list for these kinds (deck and stills), so it stays allowed; only steps crashes on one.
test("an empty list is allowed where it renders", () => {
  for (const [kind, field] of [["list", "items"], ["chat", "turns"], ["grid", "tiles"], ["media", "moments"]]) load({ ...valid[kind], [field]: [] })();
  load({ ...valid.card, card: { title: "C", rows: [] } })();
});

for (const [label, scene, field] of [
  ["image without a title", { ...valid.image, title: undefined }, "lines[0].scene.title"],
  ["image without a kicker", { ...valid.image, kicker: undefined }, "lines[0].scene.kicker"],
  ["hook without a headline", { kind: "hook" }, "lines[0].scene.headline"],
  ["list without items", { kind: "list", kicker: "K", title: "T" }, "lines[0].scene.items"],
  ["steps with no steps at all", { ...valid.steps, steps: [] }, "lines[0].scene.steps"],
  ["list whose items is not a list", { ...valid.list, items: {} }, "lines[0].scene.items"],
  ["hook whose sub is a number", { ...valid.hook, sub: 5 }, "lines[0].scene.sub"],
  ["cta whose follow is a number", { ...valid.cta, follow: 5 }, "lines[0].scene.follow"],
  ["list item whose desc is a number", { ...valid.list, items: [{ icon: "FiLayers", title: "A", desc: 5 }] }, "lines[0].scene.items[0].desc"],
  ["card whose meta is a number", { ...valid.card, card: { title: "C", meta: 5, rows: [] } }, "lines[0].scene.card.meta"],
  ["image whose caption is a number", { ...valid.image, caption: 5 }, "lines[0].scene.caption"],
  ["list item without a title", { ...valid.list, items: [{ icon: "FiLayers" }] }, "lines[0].scene.items[0].title"],
  ["list without a kicker", { ...valid.list, kicker: undefined }, "lines[0].scene.kicker"],
  ["card without rows", { ...valid.card, card: { title: "C" } }, "lines[0].scene.card.rows"],
  ["card without its card", { kind: "card", kicker: "K", title: "T" }, "lines[0].scene.card"],
  ["card row without a value", { ...valid.card, card: { title: "C", rows: [{ label: "L" }] } }, "lines[0].scene.card.rows[0].value"],
  ["chat turn from someone else", { ...valid.chat, turns: [{ from: "bot", text: "Hi" }] }, "lines[0].scene.turns[0].from"],
  ["steps without steps", { kind: "steps", kicker: "K", title: "T" }, "lines[0].scene.steps"],
  ["steps result without text", { ...valid.steps, result: {} }, "lines[0].scene.result.text"],
  ["grid tile without an icon", { ...valid.grid, tiles: [{ label: "L" }] }, "lines[0].scene.tiles[0].icon"],
  ["media without moments", { kind: "media", kicker: "K", title: "T" }, "lines[0].scene.moments"],
  ["cta without a headline", { kind: "cta" }, "lines[0].scene.headline"],
  ["cta pill without text", { ...valid.cta, pill: { icon: "FiGithub" } }, "lines[0].scene.pill.text"],
  ["cue without a word", { ...valid.hook, headlineCue: {} }, "lines[0].scene.headlineCue.word"],
  ["cue with nth 0", { ...valid.hook, headlineCue: { word: "two", nth: 0 } }, "lines[0].scene.headlineCue.nth"],
  ["cue with a text offset", { ...valid.hook, headlineCue: { word: "two", offset: "1" } }, "lines[0].scene.headlineCue.offset"],
  ["item cue as a bare string", { ...valid.list, items: [{ icon: "FiLayers", title: "A", cue: "two" }] }, "lines[0].scene.items[0].cue"],
  // scenes.ts and deck.ts call .map and .length on these, so a string crashed the render after check passed.
  ["card whose tags is a string", { ...valid.card, card: { title: "C", rows: [], tags: "a, b" } }, "lines[0].scene.card.tags"],
  ["card with a tag that is a number", { ...valid.card, card: { title: "C", rows: [], tags: ["a", 5] } }, "lines[0].scene.card.tags[1]"],
  ["html whose points is a string", { kind: "html", kicker: "K", title: "T", html: "<p>x</p>", points: "one" }, "lines[0].scene.points"],
  ["html with a point that is a number", { kind: "html", kicker: "K", title: "T", html: "<p>x</p>", points: [5] }, "lines[0].scene.points[0]"],
  ["html whose cues is a string", { kind: "html", kicker: "K", title: "T", html: "<p>x</p>", cues: "a" }, "lines[0].scene.cues"],
  ["html whose cues is a list", { kind: "html", kicker: "K", title: "T", html: "<p>x</p>", cues: [] }, "lines[0].scene.cues"],
  ["html cue without a word", { kind: "html", kicker: "K", title: "T", html: '<p data-cue="a">x</p>', cues: { a: {} } }, "lines[0].scene.cues.a.word"],
]) {
  test(`refuses a ${label}, naming ${field}`, () => {
    assert.throws(load(/** @type {Record<string, unknown>} */ (scene)), (e) => e instanceof Error && e.message.includes(`short.json ${field}:`));
  });
}
