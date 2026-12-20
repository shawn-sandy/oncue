// @ts-check
/** Every cover keeps a 16:9 thumbnail, and a Short's cover also keeps its 9:16, whatever cover.json lists. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import cover from "../dist/cover.js";

/** @param {object | undefined} format */
function folder(format) {
  const dir = mkdtempSync(join(tmpdir(), "oncue-cover-formats-"));
  if (format) writeFileSync(join(dir, "short.json"), JSON.stringify({ format }));
  return dir;
}

test("a Short requires 9:16 and 16:9; a widescreen video or a standalone cover requires 16:9", () => {
  for (const [format, want] of /** @type {[object | undefined, string[]][]} */ ([
    [{ width: 1080, height: 1920 }, ["9:16", "16:9"]],
    [{ width: 1920, height: 1080 }, ["16:9"]],
    [undefined, ["16:9"]],
  ])) {
    const dir = folder(format);
    try { assert.deepEqual(cover.requiredFormats(dir), want); } finally { rmSync(dir, { recursive: true, force: true }); }
  }
});

test("a full render adds the required formats to cover.json's list, in the usual order", () => {
  const dir = folder({ width: 1080, height: 1920 });
  try {
    const loaded = /** @type {any} */ ({ dir, cover: { formats: ["1:1"] } });
    assert.deepEqual(cover.coverFormats(loaded), ["9:16", "1:1", "16:9"]);
    assert.deepEqual(cover.coverFormats(/** @type {any} */ ({ dir, cover: {} })), ["9:16", "4:5", "1:1", "16:9"]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
