/** The review page: every beat's rendered frame, with its number, kind and narration, in one grid. */
import type { Spec } from "./spec";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** `frames` are image file names beside the page, one per beat in order. */
export function contactSheetHtml(spec: Spec, frames: string[]): string {
  if (frames.length !== spec.lines.length) throw new Error(`The review page needs one frame per beat: ${spec.lines.length} beats, ${frames.length} frames.`);
  const { width, height } = spec.format;
  const figures = spec.lines.map((l, i) =>
    `<figure><img src="${esc(frames[i]!)}" width="${width}" height="${height}" alt="Beat ${i + 1}, ${esc(l.scene.kind)}">` +
    `<figcaption><b>Beat ${i + 1} · ${esc(l.scene.kind)}</b><span>${esc(l.vo)}</span></figcaption></figure>`).join("\n");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${esc(spec.brand.name)}: review the design</title>
<style>body{margin:0;padding:24px;font:15px/1.4 system-ui,sans-serif;background:#f4f4f5;color:#18181b}h1{font-size:20px;margin:0 0 16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(${width > height ? 380 : 220}px,1fr));gap:20px}
figure{margin:0;background:#fff;border:1px solid #d4d4d8;border-radius:8px;overflow:hidden}
img{display:block;width:100%;height:auto}figcaption{padding:10px 12px;display:grid;gap:4px}figcaption span{color:#52525b}</style>
<h1>${esc(spec.brand.name)}: ${spec.lines.length} beats. Approve, or ask for changes.</h1>
<div class="grid">
${figures}
</div></html>
`;
}
