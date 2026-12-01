"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.approveDesign = approveDesign;
exports.requireApproval = requireApproval;
/**
 * The design gate: `video` renders only a short.json the creator has approved.
 * The approval sits beside the spec and records the spec's hash, so any later edit needs a new approval.
 */
const node_crypto_1 = require("node:crypto");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const hash = (specFile) => (0, node_crypto_1.createHash)("sha256").update((0, node_fs_1.readFileSync)(specFile)).digest("hex");
const approvalFile = (specFile) => (0, node_path_1.join)((0, node_path_1.dirname)(specFile), "design-approval.json");
/** Records that `by` approved the spec as it is now. */
function approveDesign(specFile, by) {
    if (!by.trim())
        throw new Error("Pass --by with the name of the person approving the design.");
    const approval = { approvedBy: by.trim(), approvedAt: new Date().toISOString(), sha256: hash(specFile) };
    (0, node_fs_1.writeFileSync)(approvalFile(specFile), JSON.stringify(approval, null, 2) + "\n");
}
/** Throws unless the spec has a recorded approval that still matches it. */
function requireApproval(specFile) {
    const file = approvalFile(specFile);
    const fix = "Show the person the design (stills or the storyboard) and let them change it; once they approve, run: node dist/cli.js approve <short.json> --by <name>";
    if (!(0, node_fs_1.existsSync)(file))
        throw new Error(`The design is not approved, so nothing is rendered. ${fix}`);
    let approval;
    try {
        approval = JSON.parse((0, node_fs_1.readFileSync)(file, "utf8"));
    }
    catch {
        approval = {};
    }
    if (!approval.approvedBy || approval.sha256 !== hash(specFile))
        throw new Error(`short.json has changed since it was approved (or ${file} is unreadable), so nothing is rendered. ${fix}`);
}
