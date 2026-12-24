// @ts-check
/**
 * The free voice: Kokoro, run on this machine with Node alone. No account, no charge, no Python.
 *
 *   node kokoro.mjs status                                    ready, or what setup would download
 *   node kokoro.mjs setup                                     download once, then write a short sample
 *   node kokoro.mjs speak <short.json|script.txt> [--audio voiceover.mp3] [--words words.json] [--replace]
 *
 * `speak` writes the two files every later stage reads. Word times come from the voice model itself, so nothing is
 * transcribed. Exit 3 means the voice is not available here (not installed, or its download failed).
 *
 * Everything is downloaded into one folder, $ONCUE_VOICE_DIR or ~/.oncue/kokoro, and nothing of it ships with OnCue:
 * the phonemizer package contains eSpeak NG, which is GPL-3.0, while OnCue is MIT.
 */
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const RATE = 24000;
/** Samples per unit of the model's `durations` output. */
const FRAME = 600;
/** Seconds of silence added between beats. */
const GAP = 0.12;
/** The model reads at most 510 symbols at once; longer beats are split between clauses. */
const LIMIT = 480;
/** What setup downloads in all: the model, the runtime's packages and the voice. */
const MB = 350;
const VOICE = "af_heart";

/** Pinned to one commit and checked by hash, so the voice never changes under a project. */
const BASE = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped/resolve/dd4401a9add81ac692d20e240d22ec9dda82cc29/";
const FILES = [
  // The full model on purpose. Tried on the sample script: the half-precision file returned no sound at all for two of
  // nine beats, and the 8-bit files drift further from the full model's sound.
  { path: "onnx/model.onnx", size: 325532171, sha256: "651ea8291843a92276a4a003581a215cb07d15e47dde6fcfb1b768f9a1682054" },
  { path: `voices/${VOICE}.bin`, size: 522240, sha256: "d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b" },
  { path: "tokenizer.json", size: 3497, sha256: "77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34" },
];
/** The WebAssembly runtime: a quarter of the native one's download, and the same files work on every system.
 * kokoro.lock.json pins these and all they pull in by hash. To change a version: run `npm install` in a folder with only these, copy its lock here. */
export const PACKAGES = { "onnxruntime-web": "1.21.0", phonemizer: "1.2.1" };

/** @typedef {{ text: string, start: number, end: number }} Word */
/** @typedef {{ text: string, spoken: string, tail: string, joined?: true }} Said one script word, how it is read, and the pause mark after it; `joined` when a dash ties it to the word before ("Wait—there") */
/** @typedef {(text: string) => Promise<string>} Phonemize */

/** The voice cannot be used here; the message is the one line to show the person. */
export class Unavailable extends Error {}

export const voiceDir = () => resolve(process.env["ONCUE_VOICE_DIR"] || join(homedir(), ".oncue", "kokoro"));
/** @param {string} dir @param {{ path: string }} f */
const local = (dir, f) => join(dir, basename(f.path));
/** @param {string} dir @param {string} name */
const installed = (dir, name) => {
  try { return JSON.parse(readFileSync(join(dir, "node_modules", name, "package.json"), "utf8")).version; } catch { return null; }
};
/** @param {string} dir */
export const isReady = (dir) =>
  FILES.every((f) => existsSync(local(dir, f)) && statSync(local(dir, f)).size === f.size) &&
  Object.entries(PACKAGES).every(([name, version]) => installed(dir, name) === version);

/** Downloads one file, checks its hash, and only then gives it its name. @param {string} url @param {string} file @param {string} sha256 */
export async function fetchChecked(url, file, sha256) {
  const part = `${file}.${randomUUID()}.part`; // its own name, so two setups at once cannot break each other
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(30 * 60_000) });
    if (!r.ok || !r.body) throw new Error(`${new URL(url).host} answered ${r.status}`);
    await pipeline(Readable.fromWeb(/** @type {import("node:stream/web").ReadableStream} */ (r.body)), createWriteStream(part));
    const hash = createHash("sha256");
    await pipeline(createReadStream(part), hash);
    if (hash.digest("hex") !== sha256) throw new Error(`${basename(file)} arrived damaged or changed`);
    renameSync(part, file);
  } catch (e) {
    rmSync(part, { force: true });
    throw e;
  }
}

/** Installs the runtime and the voice into `dir`; safe to run again after a failure. @param {string} dir */
export async function setup(dir, base = BASE) {
  try {
    mkdirSync(dir, { recursive: true });
    for (const f of FILES) {
      const file = local(dir, f);
      if (existsSync(file) && statSync(file).size === f.size) continue;
      console.log(`downloading ${basename(f.path)} (${Math.max(1, Math.round(f.size / 1e6))} MB)`);
      await fetchChecked(base + f.path, file, f.sha256);
    }
    if (!isReady(dir)) {
      console.log("installing the runtime (about 23 MB)");
      writeFileSync(join(dir, "package.json"), JSON.stringify({ private: true, dependencies: PACKAGES }, null, 2));
      copyFileSync(new URL("kokoro.lock.json", import.meta.url), join(dir, "package-lock.json"));
      const win = process.platform === "win32";
      execFileSync(win ? "npm.cmd" : "npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--loglevel=error"], { cwd: dir, shell: win, stdio: ["ignore", "ignore", "pipe"] });
    }
  } catch (e) {
    const err = /** @type {Error & { stderr?: Buffer }} */ (e);
    const cause = err.cause instanceof Error ? err.cause.message : (err.stderr?.toString().trim().split("\n")[0] || err.message);
    throw new Unavailable(`The free voice could not be downloaded (${cause}). The script and storyboard are unchanged; use ElevenLabs or your own recording, or try again.`);
  }
}

/** Direction tags such as [excited] are for voices that act; this one would read them out. @param {string} s */
export const withoutDirections = (s) => s.replace(/\s*\[\p{L}[^\]]*\]\s*(?=[,.;:!?](?:\s|$))/gu, "").replace(/\[\p{L}[^\]]*\]/gu, " ").trim();

/** One and many of each currency, then of its hundredth. @type {Record<string, [string, string, string, string]>} */
const MONEY = { $: ["dollar", "dollars", "cent", "cents"], "€": ["euro", "euros", "cent", "cents"], "£": ["pound", "pounds", "penny", "pence"] };
const SHORT = new Map([["e.g", "for example"], ["i.e", "that is"]]);

/** How a written word is read, where the phonemizer would get it wrong or drop its punctuation. @param {string} w @returns {string} */
export function spokenForm(w) {
  if (/^[-−][\d.$€£]/.test(w)) return `minus ${spokenForm(w.slice(1))}`;
  const range = /^([$€£]?\d[\d.,]*[kmb%]?)[-–]([$€£]?\d[\d.,]*[kmb%]?)$/i.exec(w);
  if (range) return `${spokenForm(range[1] ?? "")} to ${spokenForm(range[2] ?? "")}`;
  const per = /^([$€£][\d.,]+[kmb]?)\/(\p{L}+)$/iu.exec(w);
  if (per) return `${spokenForm(per[1] ?? "")} per ${per[2]}`;
  const money = /^([$€£])(\d[\d,]*)(?:\.(\d+))?([kmb])?$/i.exec(w);
  if (money) {
    const [, sign = "$", whole = "", part = "", unit = ""] = money;
    const [one, many, hundredth, hundredths] = MONEY[sign] ?? ["", "", "", ""];
    const n = whole.replace(/,/g, "");
    const scale = { k: " thousand", m: " million", b: " billion" }[unit.toLowerCase()] ?? "";
    if (scale || part.length > 2) return `${n}${part ? ` point ${[...part].join(" ")}` : ""}${scale} ${many}`;
    const cents = Number(part.padEnd(2, "0")), small = `${cents} ${cents === 1 ? hundredth : hundredths}`;
    const large = `${n} ${n === "1" ? one : many}`;
    if (!cents) return large;
    return n === "0" ? small : `${large} and ${small}`;
  }
  const short = SHORT.get(w.toLowerCase());
  if (short) return short;
  if (/^\p{L}(?:\.\p{L})+$/u.test(w)) return w.toUpperCase().replace(/\./g, " ");
  return w
    .replace(/^https?:\/\/(?:www\.)?/i, "")
    .replace(/(?<=\d),(?=\d)/g, "")
    // The digits after one decimal point are read one by one; a version's parts (2.65.0) are read as numbers.
    .replace(/^(\D*\d+)\.(\d+)(%?)$/, (_, a, b, c) => `${a} point ${[...b].join(" ")}${c}`)
    .replace(/(?<=\d)\.(?=\d)|^\.(?=\d)/g, " point ")
    .replace(/(?<=\w)\.(?=\w)|^\.(?=\w)/g, " dot ")
    .replace(/(?<=^[A-Z])#$/, " sharp")
    .replace(/%/g, " percent").replace(/&/g, " and ").replace(/\+/g, " plus ").replace(/@/g, " at ").replace(/\/(?=.)/g, " slash ")
    .replace(/\.{2,}|[-–:_…,;!?"“”()]/g, " ").replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}' ]/gu, "")
    .replace(/\s+/g, " ").trim();
}

const plain = (/** @type {string} */ s) => s.toLowerCase().replace(/[’‘]/g, "'");

/** Splits a beat into words with their reading and the pause after each. @param {string} vo @param {Record<string, string>} say @returns {Said[]} */
export function saidWords(vo, say = {}) {
  const own = new Map(Object.entries(say).map(([k, v]) => [plain(k), v]));
  /** @type {Said[]} */
  const out = [];
  const parts = withoutDirections(vo).split(/\s+/).filter(Boolean).map((w) => w.replace(/—/g, "— ").trim().split(" "));
  const texts = parts.flat(), joined = parts.flatMap((p) => p.map((_, k) => k > 0));
  /** The currency of "$1.5 million", said after "million". */
  let owed = "";
  texts.forEach((text, at) => {
    const m = /^[^\p{L}\p{N}$€£@#&+.−-]*(.*?)([^\p{L}\p{N}%+#]*)$/u.exec(text);
    const core = m?.[1] ?? "", after = m?.[2] ?? "";
    const tail = /[.?!…,;:—]/.exec(after)?.[0] ?? (/^[–—-]$/.test(text) ? "—" : "");
    const possessive = /^(.*)['’]s$/i.exec(core);
    const whole = [text, `${core}.`, core].map((k) => own.get(plain(k))).find((v) => v !== undefined);
    const stem = possessive && own.get(plain(possessive[1] ?? ""));
    let spoken = whole ?? (stem ? `${stem}'s` : spokenForm(core));
    if (owed) { spoken += ` ${owed}`; owed = ""; }
    else if (whole === undefined && !tail && /^[$€£]\d[\d.,]*$/.test(core) && /^(?:thousand|million|billion|trillion)\b/i.test(texts[at + 1] ?? "")) {
      owed = MONEY[core[0] ?? ""]?.[1] ?? "";
      spoken = spokenForm(core.slice(1));
    }
    // A mark standing alone, such as a dash, is a pause after the word before it.
    if (!spoken) { const last = out.at(-1); if (last && !last.tail) last.tail = tail; return; }
    out.push({ text, spoken, tail, ...(joined[at] && out.length ? { joined: true } : {}) });
  });
  return out;
}

const bare = (/** @type {string} */ s) => s.replace(/[ˈˌː\s]/g, "");

/**
 * Where each word starts in a clause's phonemes. The phonemizer runs small words together ("of the" is one group), so
 * counting groups is not enough: each word is also phonemized alone, and the two strings are aligned by edit distance.
 * @param {string} clause @param {string[]} alone @returns {number[]} an index into `clause` per word
 */
export function wordStarts(clause, alone) {
  /** Positions in `clause` that hold a sound. */
  const at = [...clause].flatMap((c, i) => (bare(c) ? [i] : []));
  const said = at.map((i) => clause[i]), want = alone.map(bare), flat = [...want.join("")];
  const n = flat.length, m = said.length;
  const d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  const get = (/** @type {number} */ i, /** @type {number} */ j) => /** @type {number} */ (d[i]?.[j]);
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    /** @type {number[]} */ (d[i])[j] = Math.min(get(i - 1, j - 1) + (flat[i - 1] === said[j - 1] ? 0 : 1), get(i - 1, j) + 1, get(i, j - 1) + 1);
  /** For each wanted sound, the said sound it lines up with. */
  const to = new Array(n).fill(0);
  for (let i = n, j = m; i > 0;) {
    if (j > 0 && get(i, j) === get(i - 1, j - 1) + (flat[i - 1] === said[j - 1] ? 0 : 1)) to[--i] = --j;
    else if (j > 0 && get(i, j) === get(i, j - 1) + 1) j--;
    else to[--i] = Math.min(j, m - 1);
  }
  const groups = at.filter((i) => { let k = i - 1; while (k >= 0 && /[ˈˌ]/.test(clause[k] ?? "")) k--; return k < 0 || clause[k] === " "; });
  let sound = 0, from = -1;
  const aligned = want.map((w, k) => { const i = k === 0 ? at[0] ?? 0 : at[to[Math.min(sound, n - 1)]] ?? 0; sound += w.length; return i; });
  return aligned.map((i, k) => {
    const next = aligned[k + 1] ?? Infinity;
    // A group of its own starts at a space: prefer one within two sounds of the aligned place, unless it is the next word's.
    const near = groups.filter((g) => g > from && g < next && Math.abs(at.indexOf(g) - at.indexOf(i)) <= 2).sort((a, b) => Math.abs(a - i) - Math.abs(b - i))[0];
    i = Math.max(near ?? i, from + 1);
    from = i;
    while (i > 0 && /[ˈˌ]/.test(clause[i - 1] ?? "")) i--;
    return i;
  });
}

/** eSpeak's symbols as the ones Kokoro was trained on. @param {string} s */
const forKokoro = (s) => s.replace(/ʲ/g, "j").replace(/r/g, "ɹ").replace(/x/g, "k").replace(/ɬ/g, "l").replace(/(?<=[a-zɹː])(?=hˈʌndɹɪd)/g, " ").replace(/(?<=nˈaɪn)ti(?!ː)/g, "di").replace(/\s+/g, " ").trim();

/**
 * One beat as chunks the model can read: a phoneme string and each word's place in it.
 * @param {Said[]} words @param {Phonemize} phonemize
 */
export async function chunks(words, phonemize) {
  /** @type {{ ph: string, words: { text: string, from: number, to: number, joined: boolean }[] }[]} */
  const out = [];
  let cur = { ph: "", words: /** @type {{ text: string, from: number, to: number, joined: boolean }[]} */ ([]) };
  for (let i = 0; i < words.length;) {
    let j = i;
    // ponytail: a clause with no pause mark for 40 words is cut there, or in half until it fits the model.
    while (j < words.length - 1 && !words[j]?.tail && j - i < 39) j++;
    let part = words.slice(i, j + 1), clause = "";
    for (;;) {
      clause = forKokoro(await phonemize(part.map((w) => w.spoken).join(" ")));
      if (clause.length < LIMIT) break;
      if (part.length === 1) throw new Error(`"${part[0]?.text.slice(0, 40)}" is too long for the voice to read. Nothing was saved.`);
      part = part.slice(0, Math.ceil(part.length / 2));
    }
    i += part.length;
    const alone = [];
    for (const w of part) alone.push(forKokoro(await phonemize(w.spoken)));
    const starts = wordStarts(clause, alone);
    if (cur.ph && cur.ph.length + clause.length + 2 > LIMIT) { out.push(cur); cur = { ph: "", words: [] }; }
    const base = cur.ph ? cur.ph.length + 1 : 0;
    cur.ph += `${cur.ph ? " " : ""}${clause}${part.at(-1)?.tail ?? ""}`;
    part.forEach((w, k) => {
      const from = base + (starts[k] ?? 0);
      let to = base + (starts[k + 1] ?? clause.length);
      while (to > from + 1 && cur.ph[to - 1] === " ") to--;
      cur.words.push({ text: w.text, from, to, joined: !!w.joined });
    });
  }
  if (cur.words.length) out.push(cur);
  return out;
}

/** Loads the voice from its folder. @param {string} dir */
export async function loadVoice(dir) {
  if (!isReady(dir)) throw new Unavailable(`The free voice is not installed yet. Setup downloads about ${MB} MB, once: node kokoro.mjs setup`);
  const load = createRequire(join(dir, "package.json"));
  /** @type {any} */ let ort; /** @type {any} */ let session;
  try {
    ort = load("onnxruntime-web");
    session = await ort.InferenceSession.create(readFileSync(join(dir, "model.onnx")), { logSeverityLevel: 3 });
  } catch (e) {
    throw new Unavailable(`The free voice cannot run on this machine (${e instanceof Error ? e.message.split("\n")[0] : e}). Use ElevenLabs or your own recording.`);
  }
  const espeak = load("phonemizer");
  const vocab = JSON.parse(readFileSync(join(dir, "tokenizer.json"), "utf8")).model.vocab;
  const raw = readFileSync(join(dir, `${VOICE}.bin`));
  const styles = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  /** @type {Map<string, string>} */
  const known = new Map();
  /** @type {Phonemize} */
  const phonemize = async (text) => {
    const hit = known.get(text);
    if (hit !== undefined) return hit;
    const ph = (await espeak.phonemize(text, "en-us")).join(" ");
    known.set(text, ph);
    return ph;
  };
  /** Reads one chunk; `marks[i]` is the second where symbol i starts. @param {string} ph */
  const read = async (ph) => {
    const ids = [...ph].map((c) => vocab[c]);
    const kept = ids.filter((x) => x !== undefined);
    const n = kept.length;
    const o = await session.run({
      input_ids: new ort.Tensor("int64", BigInt64Array.from([0, ...kept, 0].map(BigInt)), [1, n + 2]),
      style: new ort.Tensor("float32", styles.slice(n * 256, n * 256 + 256), [1, 256]),
      speed: new ort.Tensor("float32", [1], [1]),
    });
    const lengths = [...o.durations.data].map((/** @type {number} */ x) => Math.max(1, Math.round(x)) * FRAME / RATE);
    /** @type {number[]} */
    const marks = [];
    let t = lengths[0] ?? 0, k = 1;
    for (const id of ids) { marks.push(t); if (id !== undefined) t += lengths[k++] ?? 0; }
    marks.push(t);
    return { audio: /** @type {Float32Array} */ (o.waveform.data), marks };
  };
  return { phonemize, read };
}

/**
 * Reads every beat. @param {string[]} beats @param {Record<string, string>} say
 * @param {{ phonemize: Phonemize, read: (ph: string) => Promise<{ audio: Float32Array, marks: number[] }> }} voice
 */
export async function speak(beats, say, voice) {
  /** @type {Float32Array[]} */ const audio = [];
  /** @type {Word[]} */ const words = [];
  let samples = 0;
  for (const [i, vo] of beats.entries()) {
    const said = saidWords(vo, say);
    if (!said.length) throw new Error(`Beat ${i + 1} ("${vo.slice(0, 40)}") has nothing to say. Nothing was saved.`);
    if (samples) { const gap = new Float32Array(Math.round(GAP * RATE)); audio.push(gap); samples += gap.length; }
    for (const c of await chunks(said, voice.phonemize)) {
      const r = await voice.read(c.ph);
      if (!r.audio.every(Number.isFinite)) throw new Error(`The voice model returned bad audio for "${vo.slice(0, 40)}". Nothing was saved.`);
      const t0 = samples / RATE, round = (/** @type {number} */ x) => Math.round(x * 1000) / 1000;
      for (const w of c.words) {
        const end = round(t0 + (r.marks[w.to] ?? 0)), last = words.at(-1);
        // The timeline looks for whole written words, so the halves of "Wait—there" are saved as one.
        if (w.joined && last) { last.text += w.text; last.end = end; }
        else words.push({ text: w.text, start: round(t0 + (r.marks[w.from] ?? 0)), end });
      }
      audio.push(r.audio);
      samples += r.audio.length;
    }
  }
  return { audio, words, seconds: samples / RATE };
}

/** The beats and spellings in a short.json, or a plain script with a blank line between beats. @param {string} file */
export function readScript(file) {
  const src = readFileSync(file, "utf8");
  if (!file.endsWith(".json")) {
    const beats = src.split(/\r?\n\s*\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!beats.length) throw new Error(`${file}: there is nothing to say in it.`);
    return { beats, say: {} };
  }
  const spec = JSON.parse(src);
  const use = spec.voice?.use;
  if (use && use !== "kokoro") throw new Error(`${file}: the saved voice is ${use}, not the free one. Ask the person before changing voice.use.`);
  const beats = Array.isArray(spec.lines) ? spec.lines.map((/** @type {any} */ l) => l?.vo) : [];
  if (!beats.length || beats.some((/** @type {unknown} */ b) => typeof b !== "string" || !b.trim())) throw new Error(`${file}: every beat needs a vo line.`);
  return { beats: /** @type {string[]} */ (beats), say: /** @type {Record<string, string>} */ (spec.voice?.say ?? {}) };
}

/** Stops before a take is recorded over. @param {string[]} files */
function keepTakes(files) {
  const there = files.filter((f) => existsSync(f)), many = there.length > 1;
  if (there.length) throw new Error(`${there.join(" and ")} already exist${many ? "" : "s"}; keep a copy, then add --replace to record over ${many ? "them" : "it"}.`);
}

/** Saves both files, or neither. @param {Awaited<ReturnType<typeof speak>>} take @param {string} mp3 @param {string} json @param {boolean} [replace] */
export function save(take, mp3, json, replace = true) {
  for (const f of [mp3, json]) mkdirSync(dirname(f), { recursive: true });
  const pcm = Buffer.concat(take.audio.map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
  // Names nobody can guess: a link left at a known name in the project folder would be written through.
  const id = randomUUID(), old = `${mp3}.${id}.old`;
  const part = (/** @type {string} */ f) => `${f}.${id}.part`;
  let had = false, moved = false;
  try {
    execFileSync("ffmpeg", ["-v", "error", "-n", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "160k", "-f", "mp3", part(mp3)], { input: pcm });
    writeFileSync(part(json), JSON.stringify({ words: take.words }, null, 1), { flag: "wx" });
    if (!replace) keepTakes([mp3, json]); // again: another run may have saved one while this one was recording
    had = existsSync(mp3);
    if (had) renameSync(mp3, old);
    moved = true;
    renameSync(part(mp3), mp3);
    renameSync(part(json), json);
    rmSync(old, { force: true });
  } catch (e) {
    if (moved) { rmSync(mp3, { force: true }); if (had) renameSync(old, mp3); }
    for (const f of [mp3, json]) rmSync(part(f), { force: true });
    const { code, syscall } = /** @type {NodeJS.ErrnoException} */ (e);
    if (code === "ENOENT" && syscall?.startsWith("spawn")) throw new Error("ffmpeg is needed to save the voiceover; install it, then run this again.");
    throw e;
  }
}

const SAMPLE = "This is Kokoro, the free voice. It runs on your own computer, and every word lands on cue.";
const USAGE = "usage: kokoro.mjs status | setup | speak <short.json|script.txt> [--audio voiceover.mp3] [--words words.json] [--replace]";

/** @param {string[]} argv @returns {Promise<number>} */
async function main(argv) {
  const [cmd, ...rest] = argv, dir = voiceDir();
  if (cmd === "status" && !rest.length) {
    console.log(isReady(dir) ? `ready: ${dir}` : `not installed: setup downloads about ${MB} MB, once, into ${dir}`);
    return isReady(dir) ? 0 : 3;
  }
  if (cmd === "setup" && !rest.length) {
    await setup(dir);
    const out = join(dir, "sample.mp3");
    save(await speak([SAMPLE], { OnCue: "on cue" }, await loadVoice(dir)), out, join(dir, "sample.json"));
    console.log(`ready: ${dir}\nsample: ${out}`);
    return 0;
  }
  if (cmd === "speak") {
    /** @type {Record<string, string>} */ const opt = {};
    let file = "", replace = false;
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i] ?? "", next = rest[i + 1];
      if (a === "--replace") replace = true;
      else if ((a === "--audio" || a === "--words") && next && !next.startsWith("--")) { opt[a.slice(2)] = next; i++; }
      else if (!a.startsWith("--") && !file) file = a;
      else { console.error(USAGE); return 2; }
    }
    if (!file) { console.error(USAGE); return 2; }
    const mp3 = resolve(opt["audio"] ?? join(dirname(file), "voiceover.mp3")), json = resolve(opt["words"] ?? join(dirname(file), "words.json"));
    if (mp3 === json) { console.error("--audio and --words must be two different files."); return 2; }
    if (!replace) keepTakes([mp3, json]);
    const { beats, say } = readScript(file);
    beats.forEach((b, i) => { if (withoutDirections(b) !== b.trim()) console.warn(`note: beat ${i + 1} has a direction tag. It is not spoken; delete it from the script too, or the timing check will not match.`); });
    const take = await speak(beats, say, await loadVoice(dir));
    save(take, mp3, json, replace);
    console.log(`Voice and model: Kokoro (${VOICE}), free voice on this computer, $0\nwrote ${mp3} (${take.seconds.toFixed(1)}s)\nwrote ${json} (${take.words.length} words)`);
    return 0;
  }
  console.error(USAGE);
  return 2;
}

// realpath: Node resolves import.meta.url through symlinks, argv[1] keeps the path as launched.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (/** @type {unknown} */ e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = e instanceof Unavailable ? 3 : 1;
  });
}
