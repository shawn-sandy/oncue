// @ts-check
/**
 * video refuses to render until the creator has approved the design, and a change to the spec, the logo or an
 * image beat's picture after approval needs a new approval. Blocked cases run the CLI (the gate fails before any
 * rendering); the allowed case calls the gate directly so no test renders a video.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { requireApproval } = require("../dist/approval.js");
const { loadSpec } = require("../dist/spec.js");
const cli = new URL("../dist/cli.js", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "oncue-approval-"));
after(() => rmSync(dir, { recursive: true, force: true }));

const spec = join(dir, "short.json");
copyFileSync(new URL("../examples/sample/short.json", import.meta.url), spec);
copyFileSync(new URL("../examples/sample/logo.png", import.meta.url), join(dir, "logo.png"));
copyFileSync(join(dir, "logo.png"), join(dir, "pic.png"));
/** @param {string[]} args */
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
const approve = () => assert.equal(run("approve", spec, "--by", "Sam").status, 0);
const gate = () => requireApproval(spec, loadSpec(spec));
const stale = /changed since it was approved/;

test("video is blocked before approval, with exit 1 and the reason", () => {
  const r = run("video", spec);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /design is not approved/);
  assert.equal(existsSync(join(dir, "build")), false, "nothing is rendered or written");
});

test("approve needs a name", () => {
  const r = run("approve", spec);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--by/);
  assert.equal(existsSync(join(dir, "design-approval.json")), false);
});

test("approve records who approved; the gate then passes", () => {
  approve();
  assert.equal(JSON.parse(readFileSync(join(dir, "design-approval.json"), "utf8")).approvedBy, "Sam");
  assert.doesNotThrow(gate);
});

test("replacing the logo in place after approval blocks video again", () => {
  appendFileSync(join(dir, "logo.png"), "x");
  assert.throws(gate, stale);
  assert.match(run("video", spec).stderr, stale);
});

test("replacing an image beat's picture in place after approval blocks video again", () => {
  const withImage = JSON.parse(readFileSync(spec, "utf8"));
  withImage.lines.push({ vo: "A picture.", scene: { kind: "image", kicker: "Look", title: "A picture", src: "pic.png", alt: "A picture" } });
  writeFileSync(spec, JSON.stringify(withImage));
  approve();
  assert.doesNotThrow(gate);
  appendFileSync(join(dir, "pic.png"), "x");
  assert.throws(gate, stale);
});

test("editing short.json after approval blocks video again", () => {
  copyFileSync(join(dir, "logo.png"), join(dir, "pic.png"));
  approve();
  assert.doesNotThrow(gate);
  appendFileSync(spec, "\n");
  assert.match(run("video", spec).stderr, stale);
});

test("a malformed or blank approval record asks for approval again instead of crashing", () => {
  const file = join(dir, "design-approval.json");
  approve(); // a record with the current hash, so only the field under test can make it fail
  const good = JSON.parse(readFileSync(file, "utf8"));
  for (const bad of ["null", "[]", '"x"', JSON.stringify({ ...good, approvedBy: "  " }), "{not json"]) {
    writeFileSync(file, bad);
    assert.throws(gate, stale, bad);
  }
});

test("stills stay open so the creator can review before approving", () => {
  rmSync(join(dir, "design-approval.json"), { force: true });
  rmSync(join(dir, "build"), { recursive: true, force: true });
  const r = run("stills", spec);
  assert.doesNotMatch(r.stderr, /design is not approved|changed since it was approved/);
  assert.ok(existsSync(join(dir, "build", "timeline.json")), "reached scene preparation, before any browser is needed");
});

test("a missing logo names brand.logo instead of a bare ENOENT", () => {
  const lone = mkdtempSync(join(tmpdir(), "oncue-approval-nologo-"));
  after(() => rmSync(lone, { recursive: true, force: true }));
  copyFileSync(new URL("../examples/sample/short.json", import.meta.url), join(lone, "short.json"));
  const r = run("approve", join(lone, "short.json"), "--by", "Sam");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /brand\.logo: file not found/);
});
