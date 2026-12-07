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
};

test("the sample and one valid scene of each kind load", () => {
  spec.loadSpec(fileURLToPathSafe(new URL("short.json", example)));
  for (const scene of Object.values(valid)) load(scene)();
});

for (const [label, scene, field] of [
  ["hook without a headline", { kind: "hook" }, "lines[0].scene.headline"],
  ["list without items", { kind: "list", kicker: "K", title: "T" }, "lines[0].scene.items"],
  ["list with no items at all", { ...valid.list, items: [] }, "lines[0].scene.items"],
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
  ["html cue without a word", { kind: "html", kicker: "K", title: "T", html: '<p data-cue="a">x</p>', cues: { a: {} } }, "lines[0].scene.cues.a.word"],
]) {
  test(`refuses a ${label}, naming ${field}`, () => {
    assert.throws(load(/** @type {Record<string, unknown>} */ (scene)), (e) => e instanceof Error && e.message.includes(`short.json ${field}`));
  });
}

/** @param {URL} u */
function fileURLToPathSafe(u) { return decodeURIComponent(u.pathname); }
