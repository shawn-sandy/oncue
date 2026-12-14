// @ts-check
// Run: node --test scripts/test/host-skill.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clipState, hostFolder, loadHost, recordClip } from "../../plugins/oncue/skills/host/scripts/host-clip.mjs";

const skills = new URL("../../plugins/oncue/skills/", import.meta.url);
/** @param {string} path */
const read = (path) => readFileSync(new URL(path, skills), "utf8");

/** A project with a host and one video folder. */
function project() {
  const root = mkdtempSync(join(tmpdir(), "oncue-host-"));
  const host = join(root, "projects", "demo", "host");
  const video = join(root, "projects", "demo", "videos", "001-s-test");
  mkdirSync(host, { recursive: true });
  mkdirSync(video, { recursive: true });
  writeFileSync(join(host, "host.json"), JSON.stringify({ name: "Rafa", image: "host.png", voiceId: "v1", style: "photoreal" }));
  writeFileSync(join(host, "host.png"), "portrait");
  writeFileSync(join(video, "voiceover.mp3"), "take one");
  writeFileSync(join(video, "host.mp4"), "clip");
  return { host, video };
}

test("the host lives in the project and is found from a video folder", () => {
  const { host, video } = project();
  assert.equal(hostFolder(video), host);
  assert.equal(loadHost(host).style, "photoreal");
});

test("a recorded clip is current until the voiceover, host or clip changes", () => {
  const { host, video } = project();
  assert.equal(clipState(video).state, "missing");
  recordClip(video, { model: "creatify-aurora-2" });
  assert.deepEqual(clipState(video), { state: "current" });
  writeFileSync(join(video, "voiceover.mp3"), "take two");
  assert.match(JSON.stringify(clipState(video)), /voiceover changed/);
  recordClip(video, { model: "creatify-aurora-2" });
  writeFileSync(join(host, "host.png"), "new portrait");
  assert.match(JSON.stringify(clipState(video)), /host changed/);
});

test("host.json must name a style the skill supports", () => {
  const { host } = project();
  writeFileSync(join(host, "host.json"), JSON.stringify({ name: "Rafa", image: "host.png", voiceId: "v1", style: "claymation" }));
  assert.throws(() => loadHost(host), /photoreal or illustrated/);
});

test("the skill keeps its guardrails", () => {
  const skill = read("host/SKILL.md");
  assert.match(skill, /Never a real person/);
  assert.match(skill, /estimate_only/);
  assert.match(skill, /Never call a generation tool again to retry/);
  assert.match(skill, /photoreal or illustrated|photoreal \(a lifelike presenter\) or illustrated/);
});

test("the vlog shape and voiceover skill hand off to the host skill", () => {
  assert.match(read("story/references/shapes/vlog.md"), /host\/SKILL\.md/);
  assert.match(read("voiceover/SKILL.md"), /host\/host\.json/);
});

test("the puppet prototype opens the mouth only on words and blinks on a beat", async () => {
  const { poses } = await import("../../plugins/oncue/skills/host/scripts/puppet.mjs");
  const frames = poses([{ text: "Hello", start: 0.2, end: 0.6 }, { text: "hi", start: 1.0, end: 1.2 }], 4);
  assert.equal(frames.length, 100);
  assert.equal(frames[2]?.mouth, "closed", "silence before the first word");
  assert.equal(frames[5]?.mouth, "wide", "a long word opens wide");
  assert.equal(frames[20]?.mouth, "closed", "the gap between words");
  assert.equal(frames[25]?.mouth, "small", "a short word opens a little");
  assert.ok(frames[0]?.blink && !frames[10]?.blink && frames[90]?.blink, "a blink every 3.6 seconds");
});
