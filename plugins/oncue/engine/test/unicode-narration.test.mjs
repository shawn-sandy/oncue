// @ts-check
/** Narration in any script times its scenes and cues and is checked word for word, not only a-z and 0-9. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { buildSlideTimeline, buildTimeline, estimateWords, narrationDiff } = require("../dist/timeline.js");
const { loadSpec } = require("../dist/spec.js");
const sample = fileURLToPath(new URL("../examples/sample/short.json", import.meta.url));
const { spec } = loadSpec(sample);
const RU = ["Хотите короткое видео?", "Сначала пишем сценарий.", "Потом записываем голос.", "Затем рисуем кадры.", "Слова попадают в такт.", "Каждый кадр на своём месте.", "Готово за минуту.", "Попробуйте сами.", "Спасибо за внимание."];

test("a Russian voiceover starts each scene on its own first word", () => {
  // Two sentences a line, so a scene could wrongly start at the sentence break inside the line before it.
  const ru = { ...spec, lines: spec.lines.map((/** @type {any} */ l, /** @type {number} */ i) => ({ ...l, vo: `${RU[i]} Да.` })) };
  const { words, seconds } = estimateWords(ru);
  const scenes = buildTimeline(ru, words, seconds).scenes;
  let k = 0;
  ru.lines.forEach((/** @type {{ vo: string }} */ l, /** @type {number} */ i) => {
    const first = words[k];
    assert.ok(scenes[i].start >= first.start && (i === 0 || scenes[i].start < first.end), `scene ${i + 1} starts at ${scenes[i].start}, its first word at ${first.start}`);
    k += l.vo.split(/\s+/).filter(Boolean).length;
  });
  assert.ok(words[1].end - words[1].start > 0.3, "a Cyrillic word has length in the silent preview's timing");
});

test("check --words reports a recording in another script that says different words", () => {
  const ru = { lines: [{ vo: "Сначала пишем сценарий." }] };
  const heard = estimateWords({ lines: [{ vo: "Потом записываем голос." }] }).words;
  assert.ok(narrationDiff(ru, heard).length > 0, "different Russian words are a difference");
  assert.deepEqual(narrationDiff(ru, estimateWords(ru).words), [], "the same words are not");
  assert.ok(narrationDiff({ lines: [{ vo: "Résumé ready." }] }, estimateWords({ lines: [{ vo: "Resume ready." }] }).words).length === 0, "accents are not a difference");
  for (const [said, heard] of [["Meet OnCue™ today.", "Meet OnCue today."], ["Take 5² steps.", "Take 5 steps."], ["Add ½ cup now.", "Add cup now."]])
    assert.deepEqual(narrationDiff({ lines: [{ vo: said }] }, estimateWords({ lines: [{ vo: heard }] }).words), [], `${said} matches ${heard}`);
});

test("a cue word with no letters or digits fails check", () => {
  const dir = mkdtempSync(join(tmpdir(), "oncue-cue-"));
  try {
    const raw = JSON.parse(readFileSync(sample, "utf8"));
    const text = JSON.stringify(raw);
    const cueAt = text.indexOf('"word":"');
    assert.ok(cueAt > 0, "the sample has a cue");
    const end = text.indexOf('"', cueAt + 8);
    const file = join(dir, "short.json");
    writeFileSync(file, `${text.slice(0, cueAt)}"word":"—"${text.slice(end + 1)}`);
    assert.throws(() => loadSpec(file), /word.*letter/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("Chinese written without spaces matches a transcript that splits it into words", () => {
  const heard = [{ text: "你好", start: 0, end: 0.5 }, { text: "世界。", start: 0.5, end: 1 }, { text: "再见。", start: 1.2, end: 1.8 }];
  const spans = buildSlideTimeline([{ n: 1, vo: "你好世界。" }, { n: 2, vo: "再见。" }], heard, 2);
  assert.equal(spans.length, 2);
  assert.ok(spans[1].start > 1 && spans[1].start < 1.3, `slide 2 starts at 再见, not ${spans[1].start}`);
  assert.deepEqual(narrationDiff({ lines: [{ vo: "你好世界。" }, { vo: "再见。" }] }, heard), [], "the same characters are not a difference");
  assert.ok(narrationDiff({ lines: [{ vo: "你好朋友。" }, { vo: "再见。" }] }, heard).length > 0, "different characters are");
});
