// @ts-check
/**
 * Static checks for the marketplace: manifests, skill frontmatter, local links, and the engine's
 * shipped build. Runs `claude plugin validate` too when the Claude CLI is on PATH.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { isMap, isScalar, parseDocument } from "yaml";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;

/** @param {string} label @param {() => void} fn */
function check(label, fn) {
  try { fn(); console.log(`PASS ${label}`); } catch (e) { failures++; console.error(`FAIL ${label}: ${e instanceof Error ? e.message : e}`); }
}
/** @param {unknown} cond @param {string} msg @returns {asserts cond} */
function need(cond, msg) { if (!cond) throw new Error(msg); }
/** @param {string} rel */
const json = (rel) => /** @type {Record<string, any>} */ (JSON.parse(readFileSync(join(root, rel), "utf8")));

/**
 * Parse real YAML before checking the marketplace's deliberately narrow metadata contract.
 * In particular, compatibility stays a single-quoted, single-line scalar.
 * @param {string} src
 */
function frontmatter(src) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(src);
  need(m, "missing YAML frontmatter");
  const doc = parseDocument(m[1], { version: "1.2", strict: true, uniqueKeys: true });
  need(!doc.errors.length, `invalid YAML frontmatter: ${doc.errors.map(e => e.message).join("; ")}`);
  need(!doc.warnings.length, `invalid YAML frontmatter: ${doc.warnings.map(e => e.message).join("; ")}`);
  need(isMap(doc.contents), "frontmatter must be a YAML mapping");
  const compatibility = doc.get("compatibility", true);
  need(isScalar(compatibility) && compatibility.type === "QUOTE_SINGLE", "compatibility must be a single-quoted string");
  need(compatibility.range && !/[\r\n]/.test(m[1].slice(compatibility.range[0], compatibility.range[1])), "compatibility must be single-line");
  const out = doc.toJS();
  for (const key of ["name", "description", "compatibility"]) {
    need(typeof out[key] === "string", `${key} must be a string`);
  }
  return out;
}

/** Recursively include references, so a nested guide cannot evade checks. @param {string} dir @returns {string[]} */
function markdownFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const file = join(dir, name);
    return statSync(file).isDirectory() ? markdownFiles(file) : file.endsWith(".md") ? [file] : [];
  });
}

/**
 * Keep host setup in setup and preserve only the explicitly guarded design-system adapter.
 * This is a prose regression check, not proof that the host exposes a particular tool.
 * @param {string} file @param {string} name @param {string} skillsDir
 */
function hostInstructions(file, name, skillsDir) {
  if (name === "setup") return;
  let src = readFileSync(file, "utf8");
  const label = `${relative(root, file)}: host-specific instructions belong in setup or a guarded adapter`;
  need(!/\b(?:claude|codex)\s+(?:plugin|mcp)\b|\/(?:plugin|mcp|reload-plugins)\b/i.test(src), label);
  if (file === join(skillsDir, "storyboard", "references", "theme.md")) {
    src = src.split(/(?=^## )/m).filter((section) => {
      if (!section.startsWith("## Design System artifacts\n")) return true;
      const guard = /Only in Claude sessions with an Artifact tool that supports the Design System type\. Otherwise skip this adapter\./;
      return !guard.test(section);
    }).join("");
  }
  need(!/\bclaude\b|\bcodex\b|\bchatgpt\b|\bcomputer\b[^.!?\n]*\blinked\b|\bWebFetch\b/i.test(src), label);
}

/** Markdown links and backticked ./ ../ paths outside code fences must exist. @param {string} file */
function links(file) {
  const src = readFileSync(file, "utf8").replace(/^```[\s\S]*?^```/gm, "");
  const targets = [...src.matchAll(/\]\(([^)\s]+)\)/g), ...src.matchAll(/`(\.\.?\/[^`\s]+)`/g)].map((m) => m[1]);
  for (const t of targets) {
    if (/^[a-z]+:|^#/i.test(t)) continue;
    const p = resolve(dirname(file), decodeURIComponent(t.split("#")[0]));
    need(existsSync(p), `${file.replace(root + "/", "")}: broken link ${t}`);
  }
}

const market = json(".claude-plugin/marketplace.json");
check("marketplace manifest", () => {
  for (const k of ["name", "description"]) need(typeof market[k] === "string" && market[k], `marketplace.${k} is required`);
  need(market.owner?.name, "marketplace.owner.name is required");
  need(Array.isArray(market.plugins) && market.plugins.length > 0, "marketplace.plugins must list at least one plugin");
  need(!("version" in market), "marketplace.json carries no version; it lives in plugin.json");
});

for (const entry of market.plugins ?? []) {
  const dir = join(root, entry.source);
  check(`plugin ${entry.name}: manifest`, () => {
    need(statSync(dir).isDirectory(), `source ${entry.source} is not a folder`);
    const p = json(join(entry.source, ".claude-plugin/plugin.json"));
    need(p.name === entry.name, `plugin.json name "${p.name}" differs from marketplace entry "${entry.name}"`);
    need(/^\d+\.\d+\.\d+$/.test(p.version ?? ""), "plugin.json version must be semver");
    need(p.description && p.author?.name, "plugin.json needs description and author.name");
  });
  // The release workflow takes the release notes from this heading, so a bump without it fails here, not after merge.
  check(`plugin ${entry.name}: changelog entry`, () => {
    const v = json(join(entry.source, ".claude-plugin/plugin.json")).version;
    // Same rule as release.sh's index($0, head) == 1: a line starts with "### X.Y.Z " (a space, then the date).
    // A plain prefix test, not a regex, so no character of the version needs escaping.
    const heading = `### ${v} `;
    // A plugin with its own CHANGELOG.md keeps its entries there; otherwise the changelog is README's last section.
    const own = join(entry.source, "CHANGELOG.md");
    const log = existsSync(join(root, own)) ? own : "README.md";
    need(readFileSync(join(root, log), "utf8").split("\n").some((line) => line.startsWith(heading)), `${log} has no "### ${v} (date)" changelog entry for plugin.json's version`);
  });

  const skillsDir = join(dir, "skills");
  for (const name of readdirSync(skillsDir).filter((d) => statSync(join(skillsDir, d)).isDirectory())) {
    const file = join(skillsDir, name, "SKILL.md");
    check(`skill ${name}`, () => {
      need(existsSync(file), "SKILL.md is missing");
      const src = readFileSync(file, "utf8");
      // A skill opened with arguments has them put in place of a dollar sign and digit, so a price turns into a path.
      const slot = src.match(/\$\d\S*/);
      need(!slot, `"${slot?.[0]}" is replaced by an argument when the skill is opened with one; write the amount in words`);
      const fm = frontmatter(src);
      need(fm.name === name, `frontmatter name "${fm.name}" must match folder "${name}"`);
      need(fm.description && fm.description.length <= 1024, "description is required and at most 1024 characters");
      need(!/[<>]/.test(fm.description), "description must not contain angle brackets");
      need(fm.compatibility?.trim() && fm.compatibility.length <= 500, "compatibility is required, nonempty and at most 500 characters");
      links(file);
      hostInstructions(file, name, skillsDir);
      const refs = join(skillsDir, name, "references");
      if (existsSync(refs)) for (const ref of markdownFiles(refs)) {
        links(ref);
        hostInstructions(ref, name, skillsDir);
      }
    });
  }

  const engine = join(dir, "engine");
  if (existsSync(engine)) check(`plugin ${entry.name}: engine build is shipped`, () => {
    for (const f of ["dist/cli.js", "dist/render.js", "browser/beat.mjs", "browser/backdrop.mjs", "package.json", "examples/sample/short.json"]) need(existsSync(join(engine, f)), `engine/${f} is missing (run npm run build in the engine)`);
    const spec = JSON.parse(readFileSync(join(engine, "examples/sample/short.json"), "utf8"));
    need(Array.isArray(spec.lines) && spec.lines.length > 0, "example short.json has no lines");
  });
}

check("README links", () => links(join(root, "README.md")));

const cli = spawnSync("claude", ["plugin", "validate", root], { encoding: "utf8" });
if (cli.error) console.log("SKIP claude plugin validate (Claude CLI not on PATH)");
else check("claude plugin validate", () => need(cli.status === 0, (cli.stdout + cli.stderr).trim()));

if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log("\nAll checks passed");
