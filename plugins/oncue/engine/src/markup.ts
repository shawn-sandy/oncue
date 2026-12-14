/** HTML helpers shared by the scenes page and the cover pages. */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { runs, type Rich } from "./spec";

export const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Rich text → HTML: {accent} in the accent colour, `code` in mono. */
export function rich(text: Rich): string {
  return runs(text).map((r) => r.accent ? `<span class="acc">${esc(r.text)}</span>` : r.code ? `<span class="code">${esc(r.text)}</span>` : esc(r.text)).join("");
}

/** An installed @fontsource weight's latin woff2, or an error naming the package to install. */
export function fontFile(pkg: string, weight: number, root: string): string {
  const f = join(root, "node_modules", "@fontsource", pkg, "files", `${pkg}-latin-${weight}-normal.woff2`);
  if (!existsSync(f)) throw new Error(`Font file missing: ${f}. Run: npm install @fontsource/${pkg} (in the engine folder).`);
  return f;
}
