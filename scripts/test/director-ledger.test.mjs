// @ts-check
// Run: node --test scripts/test/director-ledger.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { charge, decide, init, may, raise, DEFAULT_CEILING } from "../../plugins/oncue/skills/director/scripts/ledger.mjs";

const cli = fileURLToPath(new URL("../../plugins/oncue/skills/director/scripts/ledger.mjs", import.meta.url));

/** @param {(dir: string) => void} fn */
function inFolder(fn) {
  const dir = mkdtempSync(join(tmpdir(), "ledger-"));
  try { fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("the default ceiling is 2,000 credits", () => inFolder((dir) => {
  assert.equal(DEFAULT_CEILING, 2000);
  assert.equal(init(dir).ceiling, 2000);
}));

test("a call under the ceiling is allowed and its budget is reserved", () => inFolder((dir) => {
  init(dir, { ceiling: 1000 });
  const r = may(dir, { id: "cover-1", kind: "other", estimate: 100 });
  assert.equal(r.ok, true);
  assert.equal(r.budgeted, 120, "estimate plus the 20 percent margin");
  assert.equal(r.left, 880);
}));

test("a call that would pass the ceiling is refused with the amount left", () => inFolder((dir) => {
  init(dir, { ceiling: 500 });
  const r = may(dir, { id: "voice-1", kind: "other", estimate: 600 });
  assert.equal(r.ok, false);
  assert.equal(r.left, 500);
  assert.match(r.reason, /500 left/);
}));

test("an estimate that fits but not with the margin is refused", () => inFolder((dir) => {
  init(dir, { ceiling: 1000 });
  const r = may(dir, { id: "x", kind: "other", estimate: 900 });
  assert.equal(r.ok, false, "900 fits, 1,080 with the margin does not");
}));

test("a kind with a floor is budgeted at the floor, not the tool's estimate", () => inFolder((dir) => {
  init(dir, { ceiling: 2000 });
  const r = may(dir, { id: "words", kind: "transcript", estimate: 31 });
  assert.equal(r.ok, true);
  assert.equal(r.budgeted, Math.ceil(510 * 1.2));
}));

test("a real charge above its estimate is recorded as charged and raises the floor", () => inFolder((dir) => {
  init(dir, { ceiling: 3000 });
  may(dir, { id: "pic", kind: "image", estimate: 50 });
  const c = charge(dir, { id: "pic", credits: 260 });
  assert.equal(c.spent, 260);
  const book = JSON.parse(readFileSync(join(dir, "budget.json"), "utf8"));
  assert.equal(book.calls[0].charged, 260);
  assert.equal(book.floors.image, 260);
}));

test("a charge that takes spend over the ceiling stops every later call", () => inFolder((dir) => {
  init(dir, { ceiling: 300 });
  assert.equal(may(dir, { id: "a", kind: "other", estimate: 100 }).ok, true);
  const c = charge(dir, { id: "a", credits: 450 });
  assert.equal(c.over, 150);
  assert.equal(c.stopped, true);
  const r = may(dir, { id: "b", kind: "other", estimate: 1 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /over the ceiling/);
}));

test("the same generation is never allowed twice", () => inFolder((dir) => {
  init(dir, { ceiling: 2000 });
  assert.equal(may(dir, { id: "cover", kind: "other", estimate: 10 }).ok, true);
  const again = may(dir, { id: "cover", kind: "other", estimate: 10 });
  assert.equal(again.ok, false);
  assert.match(again.reason, /already/);
}));

test("a charge for a call that was never allowed is refused", () => inFolder((dir) => {
  init(dir);
  assert.throws(() => charge(dir, { id: "ghost", credits: 5 }), /never allowed/);
}));

test("decisions are appended in order with options, pick, reason, cost and redo line", () => inFolder((dir) => {
  init(dir);
  decide(dir, { fork: "Story shape", options: ["explainer", "problem and fix", "quiet win"], pick: "problem and fix", reason: "The idea is a fix.", cost: 0, redo: "redo the story shape with quiet win" });
  decide(dir, { fork: "Cover idea", options: ["a", "b", "c"], pick: "b", reason: "Clearest subject.", cost: 130, redo: "redo the cover with idea a" });
  const text = readFileSync(join(dir, "decisions.md"), "utf8");
  assert.ok(text.indexOf("## Story shape") < text.indexOf("## Cover idea"));
  assert.match(text, /- Options: explainer; problem and fix; quiet win/);
  assert.match(text, /- Pick: b/);
  assert.match(text, /- Cost: 130 credits/);
  assert.match(text, /- Redo: "redo the cover with idea a"/);
}));

test("the command line answers may with exit codes", () => inFolder((dir) => {
  const run = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
  assert.equal(run("init", dir, "--ceiling", "200").status, 0);
  assert.equal(run("may", dir, "a", "other", "100").status, 0);
  const refused = run("may", dir, "b", "other", "100");
  assert.equal(refused.status, 3);
  assert.match(refused.stdout, /refuse/);
}));

test("raising the ceiling keeps spend and reservations, and lets a refused call fit", () => inFolder((dir) => {
  init(dir, { ceiling: 300 });
  assert.equal(may(dir, { id: "a", kind: "other", estimate: 100 }).ok, true);
  charge(dir, { id: "a", credits: 100 });
  assert.equal(may(dir, { id: "b", kind: "other", estimate: 50 }).ok, true);
  assert.equal(may(dir, { id: "cover-2", kind: "other", estimate: 200 }).ok, false);
  const r = raise(dir, { ceiling: 600 });
  assert.equal(r.spent, 100);
  assert.equal(r.left, 600 - 100 - 120, "b's reservation is kept (budgeted at the raised floor of 100, plus margin)");
  assert.equal(may(dir, { id: "cover-2", kind: "other", estimate: 200 }).ok, true);
}));

test("a stopped run resumes only when the raise covers what is spent", () => inFolder((dir) => {
  init(dir, { ceiling: 300 });
  may(dir, { id: "a", kind: "other", estimate: 100 });
  charge(dir, { id: "a", credits: 450 });
  assert.equal(raise(dir, { ceiling: 400 }).stopped, true);
  assert.equal(may(dir, { id: "b", kind: "other", estimate: 1 }).ok, false);
  assert.equal(raise(dir, { ceiling: 1000 }).stopped, false);
  assert.equal(may(dir, { id: "b", kind: "other", estimate: 1 }).ok, true);
}));

test("a ceiling is never lowered", () => inFolder((dir) => {
  init(dir, { ceiling: 500 });
  assert.throws(() => raise(dir, { ceiling: 400 }), /never lowered/);
}));
