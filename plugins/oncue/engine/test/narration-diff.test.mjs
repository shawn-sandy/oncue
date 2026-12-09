// @ts-check
/**
 * `check --words` compares every word of the narration with the recording's transcript, so a `vo` line edited after
 * recording is named before a video is rendered with a voice that says something else. Speech-to-text spellings
 * ("2" for "two", "on cue" for "OnCue") and one changed word in a long beat are not drift.
 */
import { spawnSync } from "node:child_process";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import timeline from "../dist/timeline.js";

const example = fileURLToPath(new URL("../examples/sample/short.json", import.meta.url));
const sample = JSON.parse(readFileSync(example, "utf8"));
const dir = mkdtempSync(join(tmpdir(), "oncue-narration-"));
after(() => rmSync(dir, { recursive: true, force: true }));

const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
/** The recording: a transcript of the sample as it was written. */
const recorded = timeline.estimateWords(sample).words;
const wordsFile = join(dir, "words.json");
writeFileSync(wordsFile, JSON.stringify(recorded));

/** The sample with its voiceover lines rewritten. @param {(vos: string[]) => string[]} change */
const edited = (change) => {
  const vos = change(sample.lines.map((/** @type {{ vo: string }} */ l) => l.vo));
  const scenes = sample.lines.filter((/** @type {{ vo: string }} */ l) => vos.includes(l.vo));
  return { ...sample, lines: vos.map((vo, i) => ({ ...(scenes.find((l) => l.vo === vo) ?? sample.lines[i]), vo })) };
};
/** Replaces words in one beat (1-based). @param {number} beat @param {Record<string, string>} swaps */
const reword = (beat, swaps) => edited((vos) => vos.map((vo, i) => (i === beat - 1 ? Object.entries(swaps).reduce((s, [a, b]) => s.replace(a, b), vo) : vo)));
/** Runs `check --words` on a spec against the recording. @param {object} spec */
function check(spec) {
  const file = join(dir, "short.json");
  writeFileSync(file, JSON.stringify(spec));
  const run = spawnSync(process.execPath, [cli, "check", file, "--words", wordsFile], { encoding: "utf8" });
  return { ...run, narration: run.stdout.split("\n").filter((l) => l.startsWith("narration:")) };
}

test("an unedited video has no drift and check exits 0", () => {
  assert.deepEqual(timeline.narrationDiff(sample, recorded), []);
  const run = check(sample);
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(run.narration, []);
});

test("two changed words in one beat name that beat only, with what was said and what is written", () => {
  const spec = reword(3, { plan: "recipe", whole: "entire" });
  const diff = timeline.narrationDiff(spec, recorded);
  assert.equal(diff.length, 1, diff.join("\n"));
  assert.match(diff[0], /^beat 3 differs: said ".*one plan for the whole video.*" \/ written ".*one recipe for the entire video.*"$/);
  const run = check(spec);
  assert.equal(run.status, 1);
  assert.deepEqual(run.narration, [`narration: ${diff[0]}`]);
});

test("one changed word in a beat of eight or more words is within tolerance", () => {
  const spec = reword(3, { plan: "recipe" });
  assert.deepEqual(timeline.narrationDiff(spec, recorded), []);
  assert.equal(check(spec).status, 0);
});

test("one changed word in a beat under eight words is drift", () => {
  const lines = [{ vo: "Short beats leave no room for slips." }, { vo: "This longer second beat is here so the first one has a neighbour to end at." }];
  const said = timeline.estimateWords({ lines }).words;
  assert.deepEqual(timeline.narrationDiff({ lines }, said), []);
  const diff = timeline.narrationDiff({ lines: [{ vo: "Short beats leave no space for slips." }, lines[1]] }, said);
  assert.equal(diff.length, 1, diff.join("\n"));
  assert.match(diff[0], /^beat 1 differs/);
});

test("a changed first word is drift even in a long beat, and check reports it without throwing", () => {
  const spec = reword(2, { Timelines: "Editors" });
  const diff = timeline.narrationDiff(spec, recorded);
  assert.equal(diff.length, 1, diff.join("\n"));
  assert.match(diff[0], /^beat 2 differs: said "Timelines take/);
  const run = check(spec);
  assert.equal(run.status, 1);
  assert.match(run.stdout, /^narration: beat 2 differs/m);
  assert.doesNotMatch(run.stderr, /Error|not found in the transcript/);
});

test("a removed last beat leaves recorded words after the last beat", () => {
  const spec = edited((vos) => vos.slice(0, -1));
  const diff = timeline.narrationDiff(spec, recorded);
  assert.deepEqual(diff, ["16 recorded words after the last beat (a beat removed?)"]);
  assert.equal(check(spec).status, 1);
});

test("a removed middle beat is reported, where rendering would hide it", () => {
  const spec = edited((vos) => vos.filter((_, i) => i !== 3));
  assert.deepEqual(timeline.narrationDiff(spec, recorded), ["23 recorded words after beat 3 (a beat removed or moved?)"]);
  assert.equal(check(spec).status, 1);
});

test("a removed first beat is reported against beat 1", () => {
  const diff = timeline.narrationDiff(edited((vos) => vos.slice(1)), recorded);
  assert.equal(diff.length, 1, diff.join("\n"));
  assert.match(diff[0], /^beat 1 differs: said "Want a short/);
});

test("an added beat is named, and an empty transcript names every beat", () => {
  const spec = edited((vos) => [...vos.slice(0, 2), "A brand new beat nobody ever recorded for this video.", ...vos.slice(2)]);
  const diff = timeline.narrationDiff(spec, recorded);
  assert.equal(diff.length, 1, diff.join("\n"));
  assert.match(diff[0], /^beat 3 differs: said "" \/ written "A brand new/);
  assert.equal(timeline.narrationDiff(sample, []).length, sample.lines.length);
});

test("two swapped beats are reported: the moved beat by number, and its recorded words where they were said", () => {
  const spec = edited((vos) => vos.map((vo, i) => (i === 1 ? vos[2] : i === 2 ? vos[1] : vo)));
  const diff = timeline.narrationDiff(spec, recorded);
  assert.deepEqual(diff.map((d) => d.replace(/:.*/, "")), ["17 recorded words after beat 1 (a beat removed or moved?)", "beat 3 differs"]);
  assert.equal(check(spec).status, 1);
});

test("a transcript that writes numbers as digits is not drift", () => {
  const lines = [{ vo: "There are two ways to start and twenty more reasons to keep going." }, { vo: "Zero of them need a video editor at all, not even one." }];
  const said = timeline.estimateWords({ lines }).words.map((/** @type {{ text: string }} */ w) => ({ ...w, text: w.text.replace(/two/, "2").replace(/twenty/, "20").replace(/Zero/, "0").replace(/one/, "1") }));
  assert.ok(said.some((/** @type {{ text: string }} */ w) => w.text === "20"));
  assert.deepEqual(timeline.narrationDiff({ lines }, said), []);
});

test("a transcript that hears OnCue as two words is not drift", () => {
  const said = recorded.flatMap((/** @type {{ text: string, start: number, end: number }} */ w) => {
    const rest = /^OnCue(.*)$/.exec(w.text);
    return rest ? [{ ...w, text: "On" }, { ...w, text: `cue${rest[1]}` }] : [w];
  });
  assert.ok(said.length > recorded.length + 3);
  assert.deepEqual(timeline.narrationDiff(sample, said), []);
});

test("check without --words prints what check --words prints for an unedited video, and never a narration line", () => {
  const plain = spawnSync(process.execPath, [cli, "check", example], { encoding: "utf8" });
  const withWords = spawnSync(process.execPath, [cli, "check", example, "--words", wordsFile], { encoding: "utf8" });
  assert.equal(plain.status, 0, plain.stderr);
  assert.match(plain.stdout, /9 beats, about 79s of voiceover\. OK\.\n$/);
  assert.doesNotMatch(plain.stdout, /narration:/);
  assert.equal(withWords.stdout, plain.stdout);
});
