// @ts-check
/**
 * Each skill script that both exports helpers and runs as a command must still run when it is launched through a
 * symlink (a linked plugin folder, a linked workspace): Node resolves import.meta.url through the link while argv[1]
 * keeps the path as launched, so comparing the two unresolved made the script exit 0 having done nothing.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const skills = fileURLToPath(new URL("../../plugins/oncue/skills/", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "oncue-symlink-entry-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const link = join(dir, "skills");
if (process.platform !== "win32") symlinkSync(skills, link);

for (const script of ["record/scripts/record.mjs", "series/scripts/guide.mjs", "codecast/scripts/digest.mjs", "music/scripts/openverse.mjs", "voiceover/scripts/download.mjs", "critique/scripts/measure.mjs", "motion/scripts/motion.mjs"]) {
  test(`${script} run through a symlink with no arguments says what it needs instead of exiting silently`, { skip: process.platform === "win32" }, () => {
    const r = spawnSync(process.execPath, [join(link, script)], { encoding: "utf8", cwd: dir });
    assert.notEqual(r.status, 0, "with no arguments the script must fail, not exit 0 having done nothing");
    assert.match(r.stderr, /usage|Pass --folder/i);
  });
}
