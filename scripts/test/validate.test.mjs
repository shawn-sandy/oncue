// @ts-check
/** Run the real validator against disposable marketplaces, never modifying the source package. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * `changelog` adds a second plugin, onair 0.1.0, with that text as its own CHANGELOG.md.
 * @param {{ compatibility?: string, description?: string, secondDescription?: string, body?: string, refs?: Record<string, string>, name?: string, readme?: string, changelog?: string }} options
 */
function validate({ description = "description: Test this workflow.", secondDescription = "description: Test this workflow.", compatibility = "compatibility: 'Node.js 22+.'", body = "Use supplied material.", refs = {}, name = "storyboard", readme = "Fixture\n\n## Changelog\n\n### 1.0.0 (2026-01-01)\n\n- First.\n", changelog } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "oncue-validator-"));
  /** @param {string} path @param {string} text */
  const write = (path, text) => { const file = join(dir, path); mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, text); };
  try {
    mkdirSync(join(dir, "scripts"));
    symlinkSync(fileURLToPath(new URL("../../node_modules", import.meta.url)), join(dir, "node_modules"), "junction");
    copyFileSync(new URL("../validate.mjs", import.meta.url), join(dir, "scripts", "validate.mjs"));
    const plugins = [{ name: "oncue", source: "./plugins/oncue" }];
    if (changelog !== undefined) {
      plugins.push({ name: "onair", source: "./plugins/onair" });
      write("plugins/onair/.claude-plugin/plugin.json", JSON.stringify({ name: "onair", version: "0.1.0", description: "Fixture", author: { name: "Test" } }));
      write("plugins/onair/skills/publish/SKILL.md", `---\nname: publish\n${secondDescription}\ncompatibility: 'Node.js 22+.'\n---\n\nUse supplied material.\n`);
      write("plugins/onair/CHANGELOG.md", changelog);
    }
    write(".claude-plugin/marketplace.json", JSON.stringify({ name: "test", description: "Fixture", owner: { name: "Test" }, plugins }));
    write("plugins/oncue/.claude-plugin/plugin.json", JSON.stringify({ name: "oncue", version: "1.0.0", description: "Fixture", author: { name: "Test" } }));
    write(`plugins/oncue/skills/${name}/SKILL.md`, `---\nname: ${name}\n${description}\n${compatibility}\n---\n\n${body}\n`);
    for (const [path, text] of Object.entries(refs)) write(`plugins/oncue/skills/${name}/references/${path}`, text);
    write("README.md", readme);
    // Isolate the optional external CLI: these fixtures test this script, not Claude installation.
    return spawnSync(process.execPath, [join(dir, "scripts", "validate.mjs")], { encoding: "utf8", env: { ...process.env, PATH: "" } });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("accepts valid requirements, including the 500-character limit", () => {
  for (const text of ["'Node.js 22+.'", `'${"x".repeat(500)}'`, "'Node''s engine'"]) {
    const run = validate({ compatibility: `compatibility: ${text}` });
    assert.equal(run.status, 0, run.stdout + run.stderr);
  }
});

for (const [label, compatibility] of [
  ["missing", ""], ["empty", "compatibility:"], ["quoted empty", 'compatibility: ""'],
  ["whitespace", 'compatibility: "   "'], ["oversized", `compatibility: '${"x".repeat(501)}'`],
  ["literal multiline", "compatibility: |\n  Node.js 22+."], ["folded multiline", "compatibility: >-\n  Node.js 22+."],
  ["continued multiline", "compatibility: Node.js\n  22+."],
  ["comment only", "compatibility: # requirements pending"],
  ["YAML collection", "compatibility: [Node.js]"],
  ["YAML boolean", "compatibility: false"],
  ["YAML null", "compatibility: null"],
  ["duplicate field", "compatibility: 'Node.js'\ncompatibility: 'Browser'"],
  ["unquoted", "compatibility: Node.js 22+."],
  ["YAML mapping", "compatibility: Requirements: Node.js 22+"],
  ["unescaped apostrophe", "compatibility: 'Node's engine'"],
  ["invalid YAML escape", 'compatibility: "Browser at C:\\Users\\me\\chrome.exe"'],
]) {
  test(`rejects ${label} compatibility`, () => {
    const run = validate({ compatibility });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /compatibility|invalid YAML frontmatter/);
  });
}

for (const body of ["Use claude.ai Settings → Capabilities.", "Run `claude plugin list`.", "Choose `/mcp`.", "Copy to the person's folder when their computer is linked.", "Run `codex plugin add oncue@oncue`.", "In ChatGPT, open Admin → Plugins."]) {
  test(`rejects shared host assumption: ${body}`, () => {
    const run = validate({ body });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /host-specific/);
  });
}

test("checks nested Markdown references for host assumptions and broken links", () => {
  for (const text of ["Use claude.ai settings.", "See [missing](./absent.md). "]) {
    const run = validate({ refs: { "nested/guide.md": text } });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /nested[\\/]guide\.md/);
  }
});

test("allows setup host branches", () => {
  const run = validate({ name: "setup", body: "## Claude Code\nRun `claude plugin list`.\n\n## ChatGPT\nAsk the workspace administrator." });
  assert.equal(run.status, 0, run.stderr);
});

test("preserves a guarded Claude Design System adapter, without exempting its other sections", () => {
  const adapter = "## Design System artifacts\n\nOnly in Claude sessions with an Artifact tool that supports the Design System type. Otherwise skip this adapter.\nRead the claude.ai Design System with that tool.\n";
  const valid = validate({ refs: { "theme.md": adapter } });
  assert.equal(valid.status, 0, valid.stderr);
  for (const text of [adapter.replace("Only in Claude sessions with an Artifact tool that supports the Design System type. Otherwise skip this adapter.", "Use this everywhere."), `${adapter}\n## Another route\nUse claude.ai settings.`]) {
    const invalid = validate({ refs: { "theme.md": text } });
    assert.notEqual(invalid.status, 0);
    assert.match(invalid.stderr, /host-specific/);
  }
});

test("rejects a plugin version with no changelog entry in README", () => {
  const run = validate({ readme: "Fixture\n\n## Changelog\n\n### 0.9.0 (2026-01-01)\n\n- Older.\n" });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /1\.0\.0/);
});

test("a changelog heading for a longer version does not count for this one", () => {
  const run = validate({ readme: "Fixture\n\n### 1.0.01 (2026-01-01)\n" });
  assert.notEqual(run.status, 0);
});

test("a bare version heading with no date does not count, matching release.sh", () => {
  const run = validate({ readme: "Fixture\n\n### 1.0.0\n" });
  assert.notEqual(run.status, 0);
});

test("a plugin with its own CHANGELOG.md takes its entry from there, not README", () => {
  const run = validate({ changelog: "# Changelog\n\n### 0.1.0 (2026-01-01)\n\n- First.\n" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test("a plugin's CHANGELOG.md without its version's entry fails, naming the version", () => {
  const run = validate({ changelog: "# Changelog\n", readme: "Fixture\n\n### 1.0.0 (2026-01-01)\n\n### 0.1.0 (2026-01-01)\n" });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /0\.1\.0/);
  assert.match(run.stderr, /CHANGELOG\.md/);
});

test("strict YAML rejects the unquoted description colon that broke plugin import", () => {
  const bad = validate({ description: "description: Engine commands: review first." });
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /invalid YAML frontmatter/);
  const good = validate({ description: "description: 'Engine commands: review first.'" });
  assert.equal(good.status, 0, good.stderr);
});

for (const description of ["description: [text]", "description: false", "description: null", "description: First\ndescription: Second", 'description: "bad \\q escape"']) {
  test(`rejects invalid or mistyped description: ${description}`, () => {
    const r = validate({ description });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /description|invalid YAML frontmatter/);
  });
}

test("validates YAML in every marketplace plugin, not only OnCue", () => {
  const r = validate({ changelog: "### 0.1.0 (2026-01-01)\n", secondDescription: "description: Broken: metadata" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /skill publish: invalid YAML frontmatter/);
});

test("rejects a dollar sign before a digit in SKILL.md, which a skill opened with arguments replaces", () => {
  for (const body of ["It costs $0.", "Say `$0.00014` slowly.", "Use $1 here."]) {
    const run = validate({ body });
    assert.equal(run.status, 1, body);
    assert.match(run.stdout + run.stderr, /argument/, body);
  }
  const fine = validate({ body: "Files live in $ONCUE_VIDEOS or ${HOME}.", refs: { "costs.md": "It costs $0." } });
  assert.equal(fine.status, 0, fine.stdout + fine.stderr);
});
