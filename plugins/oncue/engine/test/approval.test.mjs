// @ts-check
/** video refuses to render until the creator has approved the design, and an edit after approval needs a new one. */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const cli = new URL("../dist/cli.js", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "oncue-approval-"));
after(() => rmSync(dir, { recursive: true, force: true }));

const spec = join(dir, "short.json");
copyFileSync(new URL("../examples/sample/short.json", import.meta.url), spec);
/** @param {string[]} args */
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
const gate = /design is not approved/;

test("video is blocked before approval, with exit 1 and the reason", () => {
  const r = run("video", spec);
  assert.equal(r.status, 1);
  assert.match(r.stderr, gate);
  assert.equal(existsSync(join(dir, "build")), false, "nothing is rendered or written");
});

test("approve needs a name", () => {
  const r = run("approve", spec);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--by/);
  assert.equal(existsSync(join(dir, "design-approval.json")), false);
});

test("approve records who approved and the spec it covers; video then passes the gate", () => {
  const a = run("approve", spec, "--by", "Sam");
  assert.equal(a.status, 0, a.stderr);
  assert.equal(JSON.parse(readFileSync(join(dir, "design-approval.json"), "utf8")).approvedBy, "Sam");
  assert.doesNotMatch(run("video", spec).stderr, gate);
});

test("editing short.json after approval blocks video again", () => {
  writeFileSync(spec, readFileSync(spec, "utf8").replace("{", '{ "_edited": true,'));
  const r = run("video", spec);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /changed since it was approved/);
});

test("stills stay open so the creator can review before approving", () => {
  assert.doesNotMatch(run("stills", spec).stderr, gate);
});
