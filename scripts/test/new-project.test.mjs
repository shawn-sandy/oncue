// @ts-check
/** Run the new-project scaffold against disposable workspaces. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../plugins/oncue/skills/new-project/scripts/new-project.mjs", import.meta.url));

/** @param {(dir: string, run: (...args: string[]) => import("node:child_process").SpawnSyncReturns<string>) => void} fn */
function inWorkspace(fn) {
  const dir = mkdtempSync(join(tmpdir(), "oncue-new-project-"));
  try { fn(dir, (...args) => spawnSync(process.execPath, [script, dir, ...args], { encoding: "utf8" })); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}

test("creates the workspace, project and first video", () => inWorkspace((dir, run) => {
  const r = run("gleaner", "s", "what-is-gleaner");
  assert.equal(r.status, 0, r.stderr);
  for (const p of ["README.md", ".gitignore", "projects/gleaner/README.md", "projects/gleaner/assets", "projects/gleaner/videos/001-s-what-is-gleaner/NOTES.md"]) {
    assert.ok(existsSync(join(dir, p)), `${p} missing`);
  }
  assert.match(readFileSync(join(dir, "projects/gleaner/videos/001-s-what-is-gleaner/NOTES.md"), "utf8"), /1080x1920/);
  const ignore = readFileSync(join(dir, ".gitignore"), "utf8");
  for (const line of ["oncue-engine/", "build/", "*.mp4"]) assert.ok(ignore.split("\n").includes(line), `.gitignore lacks ${line}`);
}));

test("numbers videos across both formats and never reuses a slug", () => inWorkspace((dir, run) => {
  assert.equal(run("gleaner", "s", "one").status, 0);
  mkdirSync(join(dir, "projects/gleaner/videos/007-s-hand-made"));
  const r = run("gleaner", "p", "overview");
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(dir, "projects/gleaner/videos/008-p-overview/NOTES.md")));
  assert.match(readFileSync(join(dir, "projects/gleaner/videos/008-p-overview/NOTES.md"), "utf8"), /1920x1080/);
  const dup = run("gleaner", "s", "overview");
  assert.equal(dup.status, 1);
  assert.deepEqual(readdirSync(join(dir, "projects/gleaner/videos")).filter((n) => n !== ".gitkeep").sort(),["001-s-one", "007-s-hand-made", "008-p-overview"]);
}));

test("never overwrites existing files", () => inWorkspace((dir, run) => {
  writeFileSync(join(dir, "README.md"), "mine\n");
  writeFileSync(join(dir, ".gitignore"), "node_modules/\n");
  assert.equal(run("gleaner").status, 0);
  assert.equal(readFileSync(join(dir, "README.md"), "utf8"), "mine\n");
  const ignore = readFileSync(join(dir, ".gitignore"), "utf8");
  assert.ok(ignore.startsWith("node_modules/\n"), "existing ignore lines kept");
  assert.ok(ignore.includes("oncue-engine/"), "missing ignore lines appended");
  assert.equal(run("gleaner").status, 0);
  assert.equal(readFileSync(join(dir, ".gitignore"), "utf8"), ignore, "second run appends nothing");
}));

test("a reused video slug changes nothing anywhere in the workspace", () => inWorkspace((dir, run) => {
  mkdirSync(join(dir, "projects/g/videos/001-s-a"), { recursive: true });
  writeFileSync(join(dir, ".gitignore"), "x");
  const r = run("g", "s", "a");
  assert.equal(r.status, 1);
  assert.deepEqual(readdirSync(dir).sort(), [".gitignore", "projects"]);
  assert.equal(readFileSync(join(dir, ".gitignore"), "utf8"), "x");
  assert.deepEqual(readdirSync(join(dir, "projects/g")), ["videos"]);
}));

test("puts the video row inside the Videos table, not after later sections", () => inWorkspace((dir, run) => {
  mkdirSync(join(dir, "projects/g"), { recursive: true });
  writeFileSync(join(dir, "projects/g/README.md"), "# g\n\n## Videos\n\n| Video | Format | Status | Published |\n|---|---|---|---|\n\n## Notes\n\nKeep last.\n");
  assert.equal(run("g", "s", "a").status, 0);
  const text = readFileSync(join(dir, "projects/g/README.md"), "utf8");
  assert.ok(text.indexOf("`001-s-a`") < text.indexOf("## Notes"), text);
  assert.ok(text.endsWith("Keep last.\n"), text);
}));

test("rejects bad input and creates nothing",() => inWorkspace((dir, run) => {
  for (const [args, code] of /** @type {[string[], number][]} */ ([
    [[], 2], [["gleaner", "s"], 2], [["Bad_Name"], 1], [["gleaner", "x", "slug"], 1], [["gleaner", "s", "Bad--slug"], 1],
  ])) {
    assert.equal(run(...args).status, code, args.join(" "));
  }
  assert.deepEqual(readdirSync(dir), []);
}));
