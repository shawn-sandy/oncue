/**
 * The design gate: `video` renders only a short.json the creator has approved.
 * The approval sits beside the spec and records a hash of the spec, the logo, every image beat's picture and the html style kit,
 * so a later edit to any of them needs a new approval.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { LoadedSpec } from "./spec";

interface Approval { approvedBy: string; approvedAt: string; sha256: string }

/** Hashes the spec file, the logo, each image beat's picture and the html style kit, so editing any of them in place changes it too. */
function hash(specFile: string, { spec, dir, logoPath, htmlCss }: LoadedSpec): string {
  if (!existsSync(logoPath)) throw new Error(`brand.logo: file not found: ${logoPath} (paths are relative to short.json)`);
  const h = createHash("sha256").update(readFileSync(specFile)).update(readFileSync(logoPath));
  for (const l of spec.lines) if (l.scene.kind === "image") h.update(readFileSync(resolve(dir, l.scene.src)));
  if (htmlCss !== undefined) h.update(htmlCss);
  return h.digest("hex");
}
const approvalFile = (specFile: string): string => join(dirname(specFile), "design-approval.json");

/** Records that `by` approved the spec as it is now. */
export function approveDesign(specFile: string, loaded: LoadedSpec, by: string): void {
  if (!by.trim()) throw new Error("Pass --by with the name of the person approving the design.");
  const approval: Approval = { approvedBy: by.trim(), approvedAt: new Date().toISOString(), sha256: hash(specFile, loaded) };
  writeFileSync(approvalFile(specFile), JSON.stringify(approval, null, 2) + "\n");
}

/** Throws unless the spec has a recorded approval that still matches it. */
export function requireApproval(specFile: string, loaded: LoadedSpec): void {
  const file = approvalFile(specFile);
  const fix = "Show the person the design (stills or the storyboard) and let them change it; once they approve, run: node dist/cli.js approve <short.json> --by <name>";
  if (!existsSync(file)) throw new Error(`The design is not approved, so nothing is rendered. ${fix}`);
  let record: unknown;
  try { record = JSON.parse(readFileSync(file, "utf8")); } catch { record = null; }
  const approval = (typeof record === "object" && record !== null ? record : {}) as Partial<Approval>;
  if (typeof approval.approvedBy !== "string" || !approval.approvedBy.trim() || approval.sha256 !== hash(specFile, loaded))
    throw new Error(`The design has changed since it was approved (or ${file} is unreadable), so nothing is rendered. ${fix}`);
}
