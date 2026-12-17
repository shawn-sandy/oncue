/**
 * The review page: every beat's rendered frame with its number, kind, time range and narration, the words that bring
 * each element in marked, in one grid. ASCII only, so it reads right wherever it is served, with or without a charset.
 */
import type { Spec } from "./spec";
import type { Timeline } from "./timeline";
import { slots } from "./cues";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** The same word matching as timeline.ts, so the marked word is the one the video cues on. */
const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Seconds as m:ss.s, rounded once so 59.96 reads 1:00.0, never 0:60.0. */
export function clock(t: number): string {
  const tenths = Math.round(t * 10);
  return `${Math.floor(tenths / 600)}:${((tenths % 600) / 10).toFixed(1).padStart(4, "0")}`;
}

/** `frames` are image file names beside the page, one per beat in order; `tl` is the timeline they were taken from. */
export function contactSheetHtml(spec: Spec, frames: string[], tl: Timeline): string {
  const n = spec.lines.length;
  if (frames.length !== n) throw new Error(`The review page needs one frame per beat: ${n} beats, ${frames.length} frames.`);
  if (tl.scenes.length !== n) throw new Error(`The review page needs one timing per beat: ${n} beats, ${tl.scenes.length} timings.`);
  const { width, height } = spec.format;
  const figures = spec.lines.map((l, i) => {
    const sc = tl.scenes[i]!;
    const cued = slots(l.scene).flatMap((s) => (s.cue ? [{ cue: s.cue, at: sc.cues[s.id] }] : []));
    const found = heard(l.vo, cued.map(({ cue }) => cue));
    // A word the line never says gets an evenly spaced time from the timeline; that time is not the word's, so say so.
    const list = cued.map(({ cue, at }, k) => `<li>${esc(cue.word)}${found[k] === undefined ? ": not in this line, spaced evenly" : at === undefined ? "" : ` at ${clock(at)}`}</li>`).join("");
    return `<figure id="beat-${i + 1}"><img src="${esc(frames[i]!)}" width="${width}" height="${height}" alt="Beat ${i + 1}, ${esc(l.scene.kind)}">` +
      `<figcaption><h2>Beat ${i + 1} - ${esc(l.scene.kind)}</h2><span class="time">${clock(sc.start)}-${clock(sc.end)}</span>` +
      `<p>${mark(l.vo, found)}</p>${list ? `<ul>${list}</ul>` : ""}</figcaption></figure>`;
  }).join("\n");
  const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(spec.brand.name)}: review the design</title>
<style>:root{color-scheme:light dark;--paper:light-dark(#fff,#111);--sunk:light-dark(#f0f0f0,#1c1c1c);--ink:light-dark(#000,#f2f2f2);--soft:light-dark(#606060,#a3a3a3);--rule:light-dark(#dedede,#2e2e2e);--rust:light-dark(#c7342b,#ef827b);--wash:light-dark(#fcebe9,#3a1714);--serif:Georgia,Cambria,"Times New Roman",serif;--mono:ui-monospace,Menlo,monospace}
body{margin:0;padding:24px;font:15px/1.5 ui-sans-serif,system-ui,sans-serif;background:var(--paper);color:var(--ink)}
.lab{font:400 12px/1.4 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--soft)}
h1{font:400 clamp(26px,4vw,38px)/1.1 var(--serif);letter-spacing:-.02em;margin:8px 0 6px}.lede{margin:0 0 20px;color:var(--soft)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,${width > height ? 380 : 220}px),1fr));gap:20px}
figure{margin:0;background:var(--sunk);border:1px solid var(--rule);border-radius:8px;overflow:hidden;min-width:0}
img{display:block;width:100%;height:auto}figcaption{padding:10px 12px;display:grid;gap:6px;overflow-wrap:anywhere}
h2{font:400 12px/1.4 var(--mono);letter-spacing:.08em;text-transform:uppercase;margin:0}.time{color:var(--soft);font-variant-numeric:tabular-nums}p{margin:0}
mark{background:var(--wash);color:var(--ink);font-weight:600;padding:0 2px;border-radius:2px}
ul{margin:0;padding-left:18px;color:var(--soft);font-variant-numeric:tabular-nums}
footer{margin-top:28px;border-top:1px solid var(--rule);padding-top:16px}</style>
<span class="lab">OnCue review</span>
<h1>${esc(spec.brand.name)}: ${n} beats. Approve, or ask for changes.</h1>
<p class="lede">Marked words bring each element in. To ask for a change, name the beat, such as "Beat 3".</p>
<div class="grid">
${figures}
</div>
<footer><span class="lab">Made with OnCue</span></footer></html>
`;
  return page.replace(/[^\x00-\x7f]/gu, (ch) => `&#${ch.codePointAt(0)};`);
}

/** For each cue, the index in `vo.split(/(\s+)/)` of the word it brings in at its `nth` occurrence, or undefined if the line never says it. */
function heard(vo: string, cues: { word: string; nth?: number | undefined }[]): (number | undefined)[] {
  const parts = vo.split(/(\s+)/);
  return cues.map((cue) => {
    const want = norm(cue.word);
    return parts.flatMap((p, i) => (p.trim() && norm(p).startsWith(want) ? [i] : []))[(cue.nth ?? 1) - 1];
  });
}

/** The narration, escaped, with each heard cue word wrapped in <mark>. */
function mark(vo: string, found: (number | undefined)[]): string {
  const hit = new Set(found.filter((i): i is number => i !== undefined));
  return vo.split(/(\s+)/).map((p, i) => (hit.has(i) ? `<mark>${esc(p)}</mark>` : esc(p))).join("");
}
