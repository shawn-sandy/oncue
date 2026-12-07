// @ts-check
/**
 * The cover lane: cover.mjs derives a video's cover (motif, palette, layout, headline) from the video's own prompt, so
 * two videos never share one cover. These tests pin that different prompts give different designs, that one prompt
 * always gives the same cover, and that the textless --art cover fits the art lane's size cap.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const engine = fileURLToPath(new URL("..", import.meta.url));
const script = fileURLToPath(new URL("../../skills/visuals/scripts/cover.mjs", import.meta.url));
const artBeat = fileURLToPath(new URL("../../skills/visuals/scripts/art-beat.mjs", import.meta.url));
const SAMPLE = fileURLToPath(new URL("../examples/sample/short.json", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "oncue-cover-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** Runs cover.mjs and returns its printed design. @param {string[]} args */
function cover(...args) {
  const r = spawnSync(process.execPath, [script, ...args], { cwd: engine, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}

const PROMPTS = [
  "make an explainer short about agent skills for non-technical Claude users",
  "make an explainer short about our CLI",
  "make an explainer short about agent skills for developers: what a skill is, how it loads on demand, why it beats a long prompt",
  "make an explainer short about agent skills for teams: sharing, versioning and governing skills across an org",
];

test("four prompts give four covers with different motifs, palettes and pixels", async () => {
  const made = PROMPTS.map((p, i) => cover("--prompt", p, "--out", join(dir, `c${i}.png`)));
  assert.equal(new Set(made.map((d) => d.motif)).size, 4, "each prompt picks its own motif");
  assert.equal(new Set(made.map((d) => d.palette.accent)).size, 4, "each prompt picks its own accent");
  const raws = await Promise.all(made.map((d) => sharp(d.out).raw().toBuffer()));
  assert.equal(new Set(raws.map((b) => b.toString("base64"))).size, 4, "the four images differ");
  const meta = await sharp(made[0].out).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height], ["png", 1080, 1920]);
});

test("the headline comes from the prompt, and one prompt always gives the same cover", () => {
  const a = cover("--prompt", PROMPTS[1] ?? "", "--out", join(dir, "a.png"));
  const b = cover("--prompt", PROMPTS[1] ?? "", "--out", join(dir, "b.png"));
  assert.match(a.headline, /CLI/);
  assert.ok(readFileSync(a.out).equals(readFileSync(b.out)), "same prompt, same bytes");
});

test("a spec sets the size and headline, and the --art cover is accepted by the art lane", () => {
  const d = cover(SAMPLE, "--prompt", "make a short about saving web pages", "--out", join(dir, "art.png"), "--art");
  const spec = JSON.parse(readFileSync(SAMPLE, "utf8"));
  assert.equal(d.width, spec.format?.width ?? 1080);
  assert.equal(d.text, false);
  const r = spawnSync(process.execPath, [artBeat, SAMPLE, "1", d.out], { cwd: engine, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).kind, "html");
});
