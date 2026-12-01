"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.approveDesign = approveDesign;
exports.requireApproval = requireApproval;
/**
 * The design gate: `video` renders only a short.json the creator has approved.
 * The approval sits beside the spec and records a hash of the spec, the logo, every image beat's picture and the html style kit,
 * so a later edit to any of them needs a new approval.
 */
const node_crypto_1 = require("node:crypto");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
/** Hashes the spec file, the logo, each image beat's picture and the html style kit, so editing any of them in place changes it too. */
function hash(specFile, { spec, dir, logoPath, htmlCss }) {
    if (!(0, node_fs_1.existsSync)(logoPath))
        throw new Error(`brand.logo: file not found: ${logoPath} (paths are relative to short.json)`);
    const h = (0, node_crypto_1.createHash)("sha256").update((0, node_fs_1.readFileSync)(specFile)).update((0, node_fs_1.readFileSync)(logoPath));
    for (const l of spec.lines)
        if (l.scene.kind === "image")
            h.update((0, node_fs_1.readFileSync)((0, node_path_1.resolve)(dir, l.scene.src)));
    if (htmlCss !== undefined)
        h.update(htmlCss);
    return h.digest("hex");
}
const approvalFile = (specFile) => (0, node_path_1.join)((0, node_path_1.dirname)(specFile), "design-approval.json");
/** Records that `by` approved the spec as it is now. */
function approveDesign(specFile, loaded, by) {
    if (!by.trim())
        throw new Error("Pass --by with the name of the person approving the design.");
    const approval = { approvedBy: by.trim(), approvedAt: new Date().toISOString(), sha256: hash(specFile, loaded) };
    (0, node_fs_1.writeFileSync)(approvalFile(specFile), JSON.stringify(approval, null, 2) + "\n");
}
/** Throws unless the spec has a recorded approval that still matches it. */
function requireApproval(specFile, loaded) {
    const file = approvalFile(specFile);
    const fix = "Show the person the design (stills or the storyboard) and let them change it; once they approve, run: node dist/cli.js approve <short.json> --by <name>";
    if (!(0, node_fs_1.existsSync)(file))
        throw new Error(`The design is not approved, so nothing is rendered. ${fix}`);
    let record;
    try {
        record = JSON.parse((0, node_fs_1.readFileSync)(file, "utf8"));
    }
    catch {
        record = null;
    }
    const approval = (typeof record === "object" && record !== null ? record : {});
    if (typeof approval.approvedBy !== "string" || !approval.approvedBy.trim() || approval.sha256 !== hash(specFile, loaded))
        throw new Error(`The design has changed since it was approved (or ${file} is unreadable), so nothing is rendered. ${fix}`);
}
