/**
 * Turns short.json + a word-timestamped transcript into timeline.json:
 * when each scene starts and when each animated slot enters.
 */
import { readFileSync } from "node:fs";
import type { Spec } from "./spec";
import { slots, typingSeconds } from "./cues";

export interface Word { text: string; type?: string; start: number; end: number }
export interface SceneTiming { start: number; end: number; cues: Record<string, number>; clip?: { count: number; fps: number } }
export interface Timeline { lead: number; tail: number; duration: number; scenes: SceneTiming[]; warnings: string[] }

/** Anything with one voiceover line per beat or slide: a Spec, or a deck's narration. */
export interface Script { lines: { vo: string }[] }

export const LEAD = 0.3;
export const TAIL = 1.6;

/** A word as comparable letters and digits in any script, accents dropped: "Résumé," is "resume", "Привет!" is "привет", and "™", "²" and "½" are dropped. */
export const norm = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{Nd}]/gu, "");

/** Chinese and Japanese are written without spaces, so each of their characters is compared on its own, whatever a transcript groups. */
export const unspaced = (s: string): string => s.replace(/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/gu, " $& ");
/** The first comparable word of a text: "你好世界。" gives "你", "Hello there" gives "hello". */
const firstWord = (s: string): string => unspaced(s).split(/\s+/).map(norm).find(Boolean) ?? "";

/** Accepts ElevenLabs Scribe output ({ words: [...] }) or a bare array of { text, start, end }. */
export function readWords(file: string): Word[] {
  const raw = JSON.parse(readFileSync(file, "utf8")) as { words?: Word[] } | Word[];
  const list = Array.isArray(raw) ? raw : raw.words ?? [];
  const kept = list.filter((w) => (w.type ?? "word") === "word" && Number.isFinite(w.start));
  const bad = kept.findIndex((w) => typeof w.text !== "string");
  if (bad >= 0) throw new Error(`${file}: transcript word ${bad + 1} has no "text"; each word needs text, start and end.`);
  return kept;
}

/**
 * Estimated word timings from the script alone (about 15 characters a second with sentence pauses),
 * for a silent preview before any voiceover exists.
 */
export function estimateWords(spec: Script): { words: Word[]; seconds: number } {
  const words: Word[] = [];
  let t = 0;
  for (const line of spec.lines) {
    for (const text of line.vo.split(/\s+/).filter(Boolean)) {
      const d = Math.max(0.16, norm(text).length / 15);
      words.push({ text, start: t, end: t + d });
      t += d + (/[.?!]["”']?$/.test(text) ? 0.45 : /[,;:]$/.test(text) ? 0.22 : 0.06);
    }
  }
  return { words, seconds: t };
}

const UNITS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

/** One comparable word, and the raw words (by index) it came from. */
interface Token { t: string; from: number; to: number }

/**
 * Raw words as comparable tokens: `norm`, with "%" and "$" spoken out and a spelled-out number ("twenty-five",
 * "two thousand eight hundred") as its digits, because speech-to-text writes either. A decimal point is kept as the
 * word "point", so "2.50" never reads as "250". Words said one by one
 * ("one two three") stay apart, and a number never runs across punctuation.
 */
function tokens(parts: string[]): Token[] {
  const out: Token[] = [];
  let acc: number | null = null, big = 0, open = false, from = 0, to = 0;
  const flush = (): void => {
    if (open) out.push({ t: String(big + (acc ?? 0)), from, to });
    acc = null; big = 0; open = false;
  };
  parts.forEach((raw, at) => {
    for (const piece of unspaced(raw).replace(/%/g, " percent ").replace(/\$(\d[\d.,]*)/g, "$1 dollars ").replace(/(\d)\.(?=\d)/g, "$1 point ").replace(/[-–—]/g, " ").split(/\s+/)) {
      const w = norm(piece), u = UNITS.indexOf(w), ten = (TENS.indexOf(w) + 2) * 10;
      if (!w) continue;
      if (u >= 0) {
        if (acc !== null && !(acc > 0 && (acc % 100 === 0 || (acc % 100 >= 20 && acc % 10 === 0 && u > 0 && u < 10)))) flush();
        acc = (acc ?? 0) + u;
      } else if (ten >= 20) {
        if (acc !== null && !(acc > 0 && acc % 100 === 0)) flush();
        acc = (acc ?? 0) + ten;
      } else if (w === "hundred" && acc !== null && acc > 0 && acc < 10) acc *= 100;
      else if (w === "thousand" && acc !== null && acc > 0 && !big) { big = acc * 1000; acc = null; }
      else { flush(); out.push({ t: w, from: at, to: at }); continue; }
      if (!open) { open = true; from = at; }
      to = at;
    }
    if (/[.?!,;:]["”']?$/.test(raw)) flush();
  });
  flush();
  return out;
}

/**
 * Two words a transcriber could confuse: no digits, four letters or more, at most two letters apart.
 * ponytail: a spelling heuristic; "does" for "done" passes. Compare how the words sound if that bites.
 */
function near(a: string, b: string): boolean {
  if (/\d/.test(a + b) || a.length < 4 || b.length < 4) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1), prev[j]! + 1, cur[j - 1]! + 1);
    prev = cur;
  }
  return prev[b.length]! <= 2;
}

/**
 * Every beat whose narration no longer matches the recording, word by word, plus recorded words that sit between
 * two beats and belong to neither. Aligns the whole script with the whole transcript by edit distance, so a removed
 * or moved beat is found as well as a reworded one. Not drift: case, punctuation, numbers, percentages and prices
 * spelled out or in digits, words joined or split differently ("on cue" for "OnCue"), and one near-identical word
 * (see `near`) in a beat of eight or more words. A reworded, added or removed word always is.
 */
export function narrationDiff(spec: Script, words: Word[]): string[] {
  const written = spec.lines.flatMap((l, beat) => tokens(l.vo.split(/\s+/)).map(({ t }) => ({ t, beat })));
  const said = tokens(words.map((w) => w.text));
  const n = written.length, m = said.length, row = m + 1;
  const same = (i: number, j: number): boolean => written[i]!.t === said[j]!.t;
  // ponytail: a full edit-distance table, script words × transcript words; fine for minutes of speech, band it if hours.
  const d = new Uint32Array((n + 1) * row);
  for (let i = 0; i <= n; i++) d[i * row] = i;
  for (let j = 0; j <= m; j++) d[j] = j;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      d[i * row + j] = Math.min(d[(i - 1) * row + j - 1]! + (same(i - 1, j - 1) ? 0 : 1), d[(i - 1) * row + j]! + 1, d[i * row + j - 1]! + 1);

  // Walk back through the table: each step pairs a written word with a said one, or leaves one of them alone (-1).
  const ops: { w: number; s: number }[] = [];
  for (let i = n, j = m; i > 0 || j > 0; ) {
    const here = d[i * row + j]!;
    // On a tie, leave the said word alone first, so extra recorded words stay whole after a beat, not split around a repeat.
    if (j > 0 && here === d[i * row + j - 1]! + 1) ops.push({ w: -1, s: --j });
    else if (i > 0 && j > 0 && here === d[(i - 1) * row + j - 1]! + (same(i - 1, j - 1) ? 0 : 1)) ops.push({ w: --i, s: --j });
    else ops.push({ w: --i, s: -1 });
  }
  ops.reverse();
  const ok = (o: { w: number; s: number }): boolean => o.w >= 0 && o.s >= 0 && same(o.w, o.s);

  const range = (): { from: number; to: number } => ({ from: Infinity, to: -1 });
  const grow = (r: { from: number; to: number }, s: Token): void => { r.from = Math.min(r.from, s.from); r.to = Math.max(r.to, s.to); };
  const text = (r: { from: number; to: number }): string => words.slice(r.from, r.to + 1).map((w) => w.text).join(" ");
  /** Per beat: words that differ for certain, words that may be a transcription slip, what was heard for it, */
  const hard = spec.lines.map(() => 0), soft = spec.lines.map(() => 0), heard = spec.lines.map(range);
  /** and the recorded words between its last word and the next beat's first, which the alignment gives to neither. */
  const gap = spec.lines.map(range);
  let beat = 0, ended = false;
  for (let a = 0; a < ops.length; ) {
    let b = a + 1;
    if (!ok(ops[a]!)) while (b < ops.length && !ok(ops[b]!)) b++;
    const run = ops.slice(a, b);
    // A run of differing words that spells the same thing is only joined or split differently.
    const fine = ok(run[0]!) || run.map((o) => written[o.w]?.t ?? "").join("") === run.map((o) => said[o.s]?.t ?? "").join("");
    for (const o of run) {
      const first = o.w >= 0 && written[o.w - 1]?.beat !== written[o.w]!.beat;
      if (o.w >= 0) { beat = written[o.w]!.beat; ended = written[o.w + 1]?.beat !== beat; }
      if (!fine && o.w < 0 && ended) { grow(gap[beat]!, said[o.s]!); continue; }
      if (o.s >= 0) grow(heard[beat]!, said[o.s]!);
      if (fine) continue;
      // Only a swapped word can be a slip; the first word never is, because that is the word the timeline splits on.
      if (!first && o.w >= 0 && o.s >= 0 && near(written[o.w]!.t, said[o.s]!.t)) soft[beat]!++;
      else hard[beat]!++;
    }
    a = b;
  }

  return spec.lines.flatMap((l, b) => {
    const count = l.vo.split(/\s+/).filter(Boolean).length, last = b === spec.lines.length - 1;
    const out: string[] = [];
    if (hard[b]! || soft[b]! > (count >= 8 ? 1 : 0)) out.push(`beat ${b + 1} differs: said "${text(heard[b]!)}" / written "${l.vo}"`);
    if (gap[b]!.to >= 0) out.push(last
      ? `recorded but in no beat, after the last beat: "${text(gap[b]!)}" (cut from its end, or a beat removed?)`
      : `recorded but in no beat, between beats ${b + 1} and ${b + 2}: "${text(gap[b]!)}" (cut from one of them, or a beat removed or moved?)`);
    return out;
  });
}

/** render.ts starts fading a scene out this long before its end. */
const EXIT = 0.12;

/**
 * The default still for each beat: its last moment before the fade out. Entrances only move forward in time,
 * so no earlier frame in the beat shows more of it, however late its last cue lands.
 */
export function stillTimes(tl: Timeline): number[] {
  return tl.scenes.map((s) => Number(Math.max(s.start, s.end - EXIT).toFixed(2)));
}

/**
 * Splits the transcript at the first word of each line, which must begin a sentence; returns those word indexes.
 * Stops at the first line it cannot find, so a short result means that line is missing.
 */
function lineStarts(spec: Script, words: Word[]): number[] {
  const starts: number[] = [];
  let from = 0;
  for (const line of spec.lines) {
    const first = firstWord(line.vo);
    const ok = (k: number): boolean => k >= from && firstWord(words[k]!.text) === first && (k === 0 || /[.?!]["”']?$/.test(words[k - 1]!.text));
    let i = words.findIndex((_, k) => ok(k));
    if (i < 0) i = words.findIndex((w, k) => k >= from && firstWord(w.text) === first);
    if (i < 0) break;
    starts.push(i);
    from = i + 1;
  }
  return starts;
}

/**
 * For each line, the line its split start lands in, found by running the split on the script itself. A line that lands
 * in an earlier one would start there, too early: only a sentence the split can still reach matters, not every repeat.
 */
function hosts(spec: Script): number[] {
  const lineOf = spec.lines.flatMap((l, b) => l.vo.split(/\s+/).filter(Boolean).map(() => b));
  return lineStarts(spec, estimateWords(spec).words).map((word) => lineOf[word]!);
}

/**
 * One warning per beat the split would start inside an earlier beat. A warning, not an error, because a
 * transcript punctuated differently may still place the beat. A line it cannot find at all is left for stills to report.
 */
export function splitWarnings(spec: Script): string[] {
  return hosts(spec).flatMap((host, b) => {
    if (host >= b) return [];
    const first = spec.lines[b]!.vo.split(/\s+/)[0];
    return [`beat ${b + 1}'s first word "${first}" is also heard inside beat ${host + 1}, so beat ${b + 1} may start there, too early; reword one of them.`];
  });
}

export function buildTimeline(spec: Spec, words: Word[], audioSeconds: number): Timeline {
  const warnings: string[] = [];
  const starts = lineStarts(spec, words);
  const li = starts.length, missing = spec.lines[li];
  if (missing) throw new Error(`Line ${li + 1} ("${missing.vo.slice(0, 40)}…") not found in the transcript. Re-transcribe, or make lines[${li}].vo match what was said.`);
  const duration = audioSeconds + LEAD + TAIL;
  const scenes: SceneTiming[] = starts.map((wi, s) => {
    const endIdx = s + 1 < starts.length ? starts[s + 1]! : words.length;
    const lineWords = words.slice(wi, endIdx);
    const first = words[wi]!;
    const start = s === 0 ? 0 : LEAD + (words[wi - 1]!.end + first.start) / 2;
    const lineStart = LEAD + first.start;
    const lineEnd = LEAD + (lineWords.at(-1)?.end ?? first.end);
    const cues: Record<string, number> = { line: lineStart };
    const list = slots(spec.lines[s]!.scene);
    list.forEach((slot, k) => {
      if (slot.cue) {
        const want = norm(slot.cue.word);
        const hits = lineWords.filter((w) => norm(w.text).startsWith(want));
        const hit = hits[(slot.cue.nth ?? 1) - 1];
        if (hit) { cues[slot.id] = LEAD + hit.start + (slot.cue.offset ?? 0); return; }
        warnings.push(`scene ${s + 1} ${slot.id}: cue word "${slot.cue.word}" not heard in this line; spacing it evenly instead`);
      }
      // No cue (or not found): spread the slots evenly across the line.
      cues[slot.id] = lineStart + ((k + 0.5) / list.length) * Math.max(0.6, lineEnd - lineStart);
    });
    return { start, end: duration, cues };
  });
  scenes.forEach((sc, i) => { if (i + 1 < scenes.length) sc.end = scenes[i + 1]!.start; });
  // A code beat whose typing outlasts it would hand over with its code half typed.
  scenes.forEach((sc, i) => {
    const scene = spec.lines[i]!.scene, at = sc.cues["code"];
    if (scene.kind !== "code" || at === undefined) return;
    const over = at + typingSeconds(scene) - (sc.end - 0.3);
    if (over > 0) warnings.push(`scene ${i + 1} code: the typing runs ${over.toFixed(1)} s past the beat; move codeCue earlier, add narration after it, or show fewer added lines`);
  });
  return { lead: LEAD, tail: TAIL, duration, scenes, warnings };
}

export type Source = "notes" | "drafted" | "none";
/** One slide's narration: `n` is its place among the visible slides, `source` where the line came from. */
export interface SlideLine { n: number; source: Source; vo: string }
export interface SlideSpan { n: number; start: number; end: number }
/** One recording: a `run` is consecutive slides read in one take, a `clip` is a single slide the split could not place. */
export interface Run { kind: "run" | "clip"; slides: number[]; script: string }

/**
 * When each slide of one take is on screen, in that take's own seconds: from its first word (cut midway through the
 * pause before it, as buildTimeline does) to the next slide's, the last one to the end of the audio.
 */
export function buildSlideTimeline(slides: { n: number; vo: string }[], words: Word[], audioSeconds: number): SlideSpan[] {
  const starts = lineStarts({ lines: slides }, words);
  const missing = slides[starts.length];
  if (missing) throw new Error(`Slide ${missing.n} ("${missing.vo.slice(0, 40)}…") not found in its transcript. Re-transcribe, or check that this take reads that slide's line.`);
  const at = starts.map((wi, s) => (s === 0 ? 0 : (words[wi - 1]!.end + words[wi]!.start) / 2));
  return slides.map((slide, s) => ({ n: slide.n, start: at[s]!, end: at[s + 1] ?? audioSeconds }));
}

/**
 * Groups narrated slides into recordings. Slides the split can place share one continuous take, even across a silent
 * slide. A slide whose first word would be found inside an earlier slide of the take gets its own clip instead, so
 * its line never has to change; the take resumes after it.
 */
export function planSlides(lines: SlideLine[]): { runs: Run[]; silent: number[]; warnings: string[] } {
  const groups: { kind: Run["kind"]; lines: SlideLine[] }[] = [];
  const warnings: string[] = [];
  let open: SlideLine[] | null = null;
  for (const line of lines.filter((l) => l.source !== "none")) {
    const trial = [...(open ?? []), line];
    const host = hosts({ lines: trial }).at(-1)!;
    if (host === trial.length - 1) {
      if (!open) groups.push({ kind: "run", lines: (open = []) });
      open.push(line);
      continue;
    }
    const first = line.vo.split(/\s+/)[0];
    warnings.push(`slide ${line.n}'s first word "${first}" is also heard inside slide ${trial[host]!.n}, so one continuous read would start slide ${line.n} there, too early; ` +
      (line.source === "notes"
        ? `slide ${line.n} keeps its notes unchanged and is recorded as its own clip, an extra take.`
        : `reword slide ${line.n}'s drafted line to open differently, or it is recorded as its own clip, an extra take.`));
    groups.push({ kind: "clip", lines: [line] });
    open = null;
  }
  return {
    runs: groups.map((g) => ({ kind: g.kind, slides: g.lines.map((l) => l.n), script: g.lines.map((l) => l.vo).join("\n\n") })),
    silent: lines.filter((l) => l.source === "none").map((l) => l.n),
    warnings,
  };
}
