// @ts-check
/**
 * The free voice (skills/voiceover/scripts/kokoro.mjs) without its 350 MB download: the text it is given, where each
 * word lands, what a failed download leaves behind, and a timing file it really made for the sample script.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKAGES, Unavailable, chunks, fetchChecked, readScript, saidWords, save, setup, speak, spokenForm, withoutDirections, wordStarts } from "../../skills/voiceover/scripts/kokoro.mjs";
import specs from "../dist/spec.js";
import timeline from "../dist/timeline.js";

const script = fileURLToPath(new URL("../../skills/voiceover/scripts/kokoro.mjs", import.meta.url));
const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
const example = fileURLToPath(new URL("../examples/sample/short.json", import.meta.url));
const recorded = fileURLToPath(new URL("fixtures/kokoro-words.json", import.meta.url));
const sample = JSON.parse(readFileSync(example, "utf8"));
const root = mkdtempSync(join(tmpdir(), "oncue-kokoro-"));
after(() => rmSync(root, { recursive: true, force: true }));
const folder = () => mkdtempSync(join(root, "d-"));

/** Writes a spec beside the sample's logo. @param {Record<string, unknown>} change */
function write(change) {
  const dir = folder(), file = join(dir, "short.json");
  copyFileSync(fileURLToPath(new URL("../examples/sample/logo.png", import.meta.url)), join(dir, "logo.png"));
  writeFileSync(file, JSON.stringify({ ...sample, ...change }));
  return file;
}
/** Runs the script with an empty voice folder. @param {string[]} args */
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8", env: { ...process.env, ONCUE_VOICE_DIR: join(root, "none") } });

/** A voice that says one symbol a second, so a word's time is its place in the text. Phonemes are the letters. */
const letters = {
  phonemize: async (/** @type {string} */ s) => s.toLowerCase(),
  read: async (/** @type {string} */ ph) => ({ audio: new Float32Array(ph.length * 24000).fill(0.1), marks: Array.from({ length: ph.length + 1 }, (_, i) => i) }),
};

test("direction tags are dropped before the script is read", async () => {
  assert.equal(withoutDirections("[excited] It works [laughs]."), "It works.");
  const { words } = await speak(["[excited] It works [laughs]."], {}, letters);
  assert.deepEqual(words.map((w) => w.text), ["It", "works."]);
});

test("prices, decimals, versions and file names are read as a person would say them", () => {
  const cases = { "$0": "0 dollars", "$1": "1 dollar", "$2.50": "2 dollars and 50 cents", "$0.15": "15 cents", "$1,200": "1200 dollars", "$3M": "3 million dollars", "4.5": "4 point 5", "95%": "95 percent", "2.65.0": "2 point 65 point 0", "short.json": "short dot json", "16:9": "16 9" };
  for (const [written, said] of Object.entries(cases)) assert.equal(spokenForm(written), said, written);
});

test("signs, currencies, ranges, initials and web addresses keep their meaning", () => {
  /** @type {Record<string, string>} */
  const cases = { "-5": "minus 5", "-3.5%": "minus 3 point 5 percent", "€20": "20 euros", "£5.50": "5 pounds and 50 pence", "$5-$10": "5 dollars to 10 dollars", "3-5": "3 to 5", "2026-12-23": "2026 12 23", "$5/month": "5 dollars per month", "$1.5 million": "1 point 5 million dollars", "$2 million": "2 million dollars", "U.S.": "U S", "e.g.": "for example", "https://a.com/x-y": "a dot com slash x y", "word...next": "word next", "yes,no": "yes no", ".NET": "dot NET", "costs .5": "costs point 5", "C#": "C sharp" };
  for (const [written, said] of Object.entries(cases)) assert.equal(saidWords(written).map((w) => w.spoken).join(" "), said, written);
});

test("words that are also names inside JavaScript are read as words", () => {
  for (const w of ["constructor", "toString", "valueOf"]) assert.equal(spokenForm(w), w);
  assert.equal(spokenForm("e.g"), "for example");
});

test("a word that starts with a dot stays a word of its own", () => {
  assert.deepEqual(saidWords("Build it with .NET today").map((w) => w.text), ["Build", "it", "with", ".NET", "today"]);
});

test("a spelling works for words with their own punctuation", () => {
  for (const [vo, key] of /** @type {[string, string][]} */ ([["The U.S., too", "U.S."], ["Ask Dr. Lee", "Dr."], ["Use C#.", "C#"], ["Use .NET now", ".NET"], ["We don’t", "don't"], ["We don't", "don’t"]]))
    assert.ok(saidWords(vo, { [key]: "zed" }).some((w) => w.spoken === "zed"), `${key} in "${vo}"`);
});

test("a beat with nothing to say is refused by number, not saved as silence", async () => {
  for (const beat of ["[laughs]", "🎉", "$"]) await assert.rejects(speak(["Hi.", beat], {}, letters), /beat 2/i, beat);
  const empty = join(folder(), "script.txt");
  writeFileSync(empty, "\n\n");
  assert.throws(() => readScript(empty), /nothing to say/);
});

test("a save that fails halfway keeps the old take", (t) => {
  if (spawnSync("ffmpeg", ["-version"]).status !== 0) { t.skip("needs ffmpeg"); return; }
  const dir = folder(), mp3 = join(dir, "voiceover.mp3"), json = join(dir, "words.json");
  const take = { audio: [new Float32Array(2400).fill(0.1)], words: [], seconds: 0.1 };
  mkdirSync(json); // a folder in the way makes the last step fail
  assert.throws(() => save(take, mp3, json), (e) => !/ffmpeg/.test(String(e)));
  assert.deepEqual(readdirSync(dir), ["words.json"]);
  writeFileSync(mp3, "a paid take");
  assert.throws(() => save(take, mp3, json));
  assert.equal(readFileSync(mp3, "utf8"), "a paid take");
  assert.deepEqual(readdirSync(dir).sort(), ["voiceover.mp3", "words.json"]);
});

test("a save never writes through a link left in the project folder, or over a file of its own naming", (t) => {
  if (spawnSync("ffmpeg", ["-version"]).status !== 0) { t.skip("needs ffmpeg"); return; }
  const dir = folder(), mp3 = join(dir, "voiceover.mp3"), json = join(dir, "words.json"), mine = join(folder(), "mine.txt");
  writeFileSync(mine, "mine");
  writeFileSync(mp3, "old take");
  writeFileSync(`${mp3}.old`, "mine too");
  try { for (const f of [mp3, json]) symlinkSync(mine, `${f}.part`); } catch { t.skip("cannot make links here"); return; }
  save({ audio: [new Float32Array(2400).fill(0.1)], words: [], seconds: 0.1 }, mp3, json);
  assert.equal(readFileSync(mine, "utf8"), "mine");
  assert.equal(readFileSync(`${mp3}.old`, "utf8"), "mine too");
  assert.deepEqual(JSON.parse(readFileSync(json, "utf8")), { words: [] });
});

test("a take saved by another run while this one was recording is kept, unless replacing was asked for", (t) => {
  if (spawnSync("ffmpeg", ["-version"]).status !== 0) { t.skip("needs ffmpeg"); return; }
  const take = { audio: [new Float32Array(2400).fill(0.1)], words: [], seconds: 0.1 };
  for (const there of ["voiceover.mp3", "words.json"]) {
    const dir = folder(), mp3 = join(dir, "voiceover.mp3"), json = join(dir, "words.json");
    writeFileSync(join(dir, there), "theirs");
    assert.throws(() => save(take, mp3, json, false), /already exist/);
    assert.equal(readFileSync(join(dir, there), "utf8"), "theirs");
    assert.deepEqual(readdirSync(dir), [there]);
    save(take, mp3, json, true);
    assert.deepEqual(JSON.parse(readFileSync(json, "utf8")), { words: [] });
  }
});

test("the sound and the timings cannot be the same file", () => {
  const r = run("speak", write({}), "--audio", "x", "--words", "x");
  assert.equal(r.status, 2, r.stderr);
});

test("a spelling changes what is said and never what is written", async () => {
  /** @type {string[]} */ const heard = [];
  const voice = { ...letters, phonemize: async (/** @type {string} */ s) => { heard.push(s); return s.toLowerCase(); } };
  const { words } = await speak(["Ask Nguyen, or Nguyen's team."], { nguyen: "win" }, voice);
  assert.deepEqual(words.map((w) => w.text), ["Ask", "Nguyen,", "or", "Nguyen's", "team."]);
  assert.ok(heard.includes("win") && heard.includes("win's") && !heard.some((h) => /nguyen/i.test(h)), heard.join(" | "));
});

test("a dash standing alone is a pause, not a word", () => {
  assert.deepEqual(saidWords("One plan — really").map((w) => [w.text, w.tail]), [["One", ""], ["plan", "—"], ["really", ""]]);
});

test("words joined by a dash pause between them but stay one written word, so the beat is still found", async () => {
  const beats = ["Wait—there is more.", "Stop—go—now, please."];
  const { words } = await speak(beats, {}, letters);
  assert.deepEqual(words.map((w) => w.text), beats.join(" ").split(" "));
  assert.ok(words.every((w, i) => w.end > w.start && w.start >= (words[i - 1]?.end ?? 0)), JSON.stringify(words));
  const lines = beats.map((vo, i) => ({ ...sample.lines[i], vo, scene: { kind: "hook", title: "x" } }));
  assert.equal(timeline.buildTimeline({ ...sample, lines }, words, 60).scenes.length, 2);
});

test("words the phonemizer runs together still get their own start", () => {
  // "of the" comes back as one group, with its vowels changed.
  assert.deepEqual(wordStarts("ʌvðə vˈɔɪs", ["ˈʌv", "ðˈiː", "vˈɔɪs"]), [0, 2, 5]);
});

test("each word is timed from where its beat really starts, gap included", async () => {
  const { words, seconds } = await speak(["Hi you.", "Go."], {}, letters);
  // "hi you." is 7 symbols, so 7 s; then a 0.12 s gap.
  assert.deepEqual(words.map((w) => [w.text, w.start]), [["Hi", 0], ["you.", 3], ["Go.", 7.12]]);
  assert.ok(Math.abs(seconds - 10.12) < 1e-6);
});

test("a beat longer than the model reads at once is split, and no word is lost", async () => {
  const long = Array.from({ length: 200 }, (_, i) => `word${i}${i % 12 === 11 ? "," : ""}`).join(" ");
  const parts = await chunks(saidWords(long), letters.phonemize);
  assert.ok(parts.length > 1 && parts.every((p) => p.ph.length <= 510), parts.map((p) => p.ph.length).join());
  assert.equal(parts.flatMap((p) => p.words).map((w) => w.text).join(" "), long);
});

test("long words with no pause are still cut to what the model reads", async () => {
  const long = Array.from({ length: 40 }, () => "a".repeat(20)).join(" ");
  const parts = await chunks(saidWords(long), letters.phonemize);
  assert.ok(parts.every((p) => p.ph.length <= 480), parts.map((p) => p.ph.length).join());
  assert.equal(parts.flatMap((p) => p.words).map((w) => w.text).join(" "), long);
});

test("audio the model got wrong is refused, not saved as silence", async () => {
  await assert.rejects(speak(["Hi."], {}, { ...letters, read: async () => ({ audio: new Float32Array([0, NaN]), marks: [0, 1, 2, 3, 4] }) }), /bad audio/);
});

/** @param {(base: string) => Promise<void>} fn */
async function withServer(fn) {
  const server = createServer((req, res) => { if (req.url === "/ok") res.end("voice"); else { res.statusCode = 403; res.end("no"); } });
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  try { await fn(`http://127.0.0.1:${/** @type {import("node:net").AddressInfo} */ (server.address()).port}/`); } finally { server.close(); }
}

test("a download is kept only when it is the file that was pinned", () => withServer(async (base) => {
  const dir = folder(), file = join(dir, "voice.bin");
  await assert.rejects(fetchChecked(`${base}ok`, file, "0".repeat(64)), /damaged or changed/);
  assert.deepEqual(readdirSync(dir), []);
  await fetchChecked(`${base}ok`, file, createHash("sha256").update("voice").digest("hex"));
  assert.equal(readFileSync(file, "utf8"), "voice");
}));

test("two downloads of one file at once do not break each other", () => withServer(async (base) => {
  const dir = folder(), file = join(dir, "voice.bin"), sha = createHash("sha256").update("voice").digest("hex");
  await Promise.all(Array.from({ length: 5 }, () => fetchChecked(`${base}ok`, file, sha)));
  assert.deepEqual(readdirSync(dir), ["voice.bin"]);
}));

test("every package the runtime pulls in is pinned by hash, for the versions setup asks for", () => {
  const lock = JSON.parse(readFileSync(new URL("../../skills/voiceover/scripts/kokoro.lock.json", import.meta.url), "utf8"));
  const { "": top, ...rest } = lock.packages;
  assert.deepEqual(top.dependencies, PACKAGES);
  const loose = Object.entries(rest).filter(([, p]) => !/^sha512-/.test(p.integrity ?? "") || !p.resolved?.startsWith("https://registry.npmjs.org/"));
  assert.ok(Object.keys(rest).length > Object.keys(PACKAGES).length);
  assert.deepEqual(loose.map(([name]) => name), []);
});

test("a refused or unreachable download is one line that offers the other two voices", () => withServer(async (base) => {
  for (const from of [base, "http://127.0.0.1:1/"]) {
    const dir = folder();
    await assert.rejects(setup(dir, from), (e) => e instanceof Unavailable && !e.message.includes("\n") && /ElevenLabs/.test(e.message) && /own recording/.test(e.message));
    assert.deepEqual(readdirSync(dir), []);
  }
}));

test("speaking before setup exits 3 and leaves the project as it was", () => {
  const file = write({ voice: { use: "kokoro" } }), before = readFileSync(file, "utf8");
  const r = run("speak", file);
  assert.equal(r.status, 3, r.stderr);
  assert.equal(readFileSync(file, "utf8"), before);
  assert.deepEqual(readdirSync(join(file, "..")).sort(), ["logo.png", "short.json"]);
  assert.equal(run("status").status, 3);
  assert.equal(run("speak").status, 2);
});

test("the free voice never records over a take, or for a project that chose another voice", () => {
  const file = write({}), take = join(file, "..", "voiceover.mp3");
  writeFileSync(take, "a paid take");
  const r = run("speak", file);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--replace/);
  assert.equal(readFileSync(take, "utf8"), "a paid take");
  for (const use of ["elevenlabs", "recording"]) assert.throws(() => readScript(write({ voice: { use } })), new RegExp(use));
  assert.equal(existsSync(join(root, "none")), false);
});

test("short.json takes the three voices and spellings, and refuses anything else by name", () => {
  for (const voice of [undefined, {}, { use: "kokoro", say: { Nguyen: "win" } }, { use: "elevenlabs" }, { use: "recording" }]) assert.deepEqual(specs.loadSpec(write({ voice })).spec.voice, voice);
  const bad = /** @type {[unknown, RegExp][]} */ ([["kokoro", /voice: /], [{ use: "Kokoro" }, /voice\.use/], [{ user: "kokoro" }, /voice\.user/], [{ say: { Nguyen: 3 } }, /voice\.say\.Nguyen/], [{ say: { "two words": "x" } }, /voice\.say/]]);
  for (const [voice, error] of bad) assert.throws(() => specs.loadSpec(write({ voice })), error);
});

test("a timing file the free voice made for the sample passes `check`, with every word in order", () => {
  const { words } = JSON.parse(readFileSync(recorded, "utf8"));
  assert.deepEqual(words.map((/** @type {{ text: string }} */ w) => w.text), sample.lines.flatMap((/** @type {{ vo: string }} */ l) => saidWords(l.vo).map((w) => w.text)));
  let t = 0;
  for (const w of words) { assert.ok(w.start >= t && w.end > w.start, `${w.text} at ${w.start}`); t = w.start; }
  const r = spawnSync(process.execPath, [cli, "check", example, "--words", recorded], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout + r.stderr, /narration:|warning:/);
});
