"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.esc = void 0;
exports.rich = rich;
exports.fontFile = fontFile;
/** HTML helpers shared by the scenes page and the cover pages. */
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const spec_1 = require("./spec");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
exports.esc = esc;
/** Rich text → HTML: {accent} in the accent colour, `code` in mono. */
function rich(text) {
    return (0, spec_1.runs)(text).map((r) => r.accent ? `<span class="acc">${(0, exports.esc)(r.text)}</span>` : r.code ? `<span class="code">${(0, exports.esc)(r.text)}</span>` : (0, exports.esc)(r.text)).join("");
}
/** An installed @fontsource weight's latin woff2, or an error naming the package to install. */
function fontFile(pkg, weight, root) {
    const f = (0, node_path_1.join)(root, "node_modules", "@fontsource", pkg, "files", `${pkg}-latin-${weight}-normal.woff2`);
    if (!(0, node_fs_1.existsSync)(f))
        throw new Error(`Font file missing: ${f}. Run: npm install @fontsource/${pkg} (in the engine folder).`);
    return f;
}
