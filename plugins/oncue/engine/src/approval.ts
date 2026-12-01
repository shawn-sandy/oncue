/**
 * The design gate: `video` renders only a short.json the creator has approved.
 * The approval sits beside the spec and records the spec's hash, so any later edit needs a new approval.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

interface Approval { approvedBy: string; approvedAt: string; sha256: string }

const hash = (specFile: string): string => createHash("sha256").update(readFileSync(specFile)).digest("hex");
const approvalFile = (specFile: string): string => join(dirname(specFile), "design-approval.json");

/** Records that `by` approved the spec as it is now. */
export function approveDesign(specFile: string, by: string): void {
  if (!by.trim()) throw new Error("Pass --by with the name of the person approving the design.");
  const approval: Approval = { approvedBy: by.trim(), approvedAt: new Date().toISOString(), sha256: hash(specFile) };
  writeFileSync(approvalFile(specFile), JSON.stringify(approval, null, 2) + "\n");
}

/** Throws unless the spec has a recorded approval that still matches it. */
export function requireApproval(specFile: string): void {
  const file = approvalFile(specFile);
  const fix = "Show the person the design (stills or the storyboard) and let them change it; once they approve, run: node dist/cli.js approve <short.json> --by <name>";
  if (!existsSync(file)) throw new Error(`The design is not approved, so nothing is rendered. ${fix}`);
  let approval: Partial<Approval>;
  try { approval = JSON.parse(readFileSync(file, "utf8")) as Partial<Approval>; } catch { approval = {}; }
  if (!approval.approvedBy || approval.sha256 !== hash(specFile))
    throw new Error(`short.json has changed since it was approved (or ${file} is unreadable), so nothing is rendered. ${fix}`);
}
