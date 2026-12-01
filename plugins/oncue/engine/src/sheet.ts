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
  const c = spec.brand.colors;
  const figures = spec.lines.map((l, i) => {
    const sc = tl.scenes[i]!;
    const cued = slots(l.scene).flatMap((s) => (s.cue ? [{ cue: s.cue, at: sc.cues[s.id] }] : []));
    const list = cued.map(({ cue, at }) => `<li>${esc(cue.word)}${at === undefined ? "" : ` at ${clock(at)}`}</li>`).join("");
    return `<figure id="beat-${i + 1}"><img src="${esc(frames[i]!)}" width="${width}" height="${height}" alt="Beat ${i + 1}, ${esc(l.scene.kind)}">` +
      `<figcaption><h2>Beat ${i + 1} - ${esc(l.scene.kind)}</h2><span class="time">${clock(sc.start)}-${clock(sc.end)}</span>` +
      `<p>${mark(l.vo, cued.map(({ cue }) => cue))}</p>${list ? `<ul>${list}</ul>` : ""}</figcaption></figure>`;
  }).join("\n");
  const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(spec.brand.name)}: review the design</title>
<style>:root{--ground:${c.ground};--card:${c.card};--chip:${c.chip};--rule:${c.rule};--ink:${c.ink};--muted:${c.muted};--accent:${c.accent}}
body{margin:0;padding:24px;font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;background:var(--ground);color:var(--ink)}
h1{font-size:20px;margin:0 0 6px}.lede{margin:0 0 16px;color:var(--muted)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,${width > height ? 380 : 220}px),1fr));gap:20px}
figure{margin:0;background:var(--card);border:1px solid var(--rule);border-radius:8px;overflow:hidden;min-width:0}
img{display:block;width:100%;height:auto}figcaption{padding:10px 12px;display:grid;gap:6px;overflow-wrap:anywhere}
h2{font-size:15px;margin:0}.time{color:var(--muted);font-variant-numeric:tabular-nums}p{margin:0}
mark{background:var(--chip);color:var(--accent);font-weight:600;padding:0 2px;border-radius:2px}
ul{margin:0;padding-left:18px;color:var(--muted);font-variant-numeric:tabular-nums}</style>
<h1>${esc(spec.brand.name)}: ${n} beats. Approve, or ask for changes.</h1>
<p class="lede">Marked words bring each element in. To ask for a change, name the beat, such as "Beat 3".</p>
<div class="grid">
${figures}
</div></html>
`;
  return page.replace(/[^\x00-\x7f]/gu, (ch) => `&#${ch.codePointAt(0)};`);
}

/** The narration, escaped, with each cue's word wrapped in <mark> at the occurrence its `nth` names. */
function mark(vo: string, cues: { word: string; nth?: number | undefined }[]): string {
  const parts = vo.split(/(\s+)/);
  const hit = new Set<number>();
  for (const cue of cues) {
    const want = norm(cue.word);
    const at = parts.flatMap((p, i) => (p.trim() && norm(p).startsWith(want) ? [i] : []))[(cue.nth ?? 1) - 1];
    if (at !== undefined) hit.add(at);
  }
  return parts.map((p, i) => (hit.has(i) ? `<mark>${esc(p)}</mark>` : esc(p))).join("");
}
