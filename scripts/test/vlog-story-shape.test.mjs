// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const skills = new URL('../../plugins/oncue/skills/', import.meta.url);
/** @param {string} path */
const read = path => readFileSync(new URL(path, skills), 'utf8');
const vlog = read('story/references/shapes/vlog.md');
const skill = read('story/SKILL.md');
const format = read('story/references/story-format.md');
const storyboard = read('storyboard/SKILL.md');

test('vlog fixes only the hook and the sign-off', () => {
  assert.match(vlog, /\*\*Hook \(fixed\)\.\*\*/);
  assert.match(vlog, /\*\*Sign-off \(fixed\)\.\*\*/);
  assert.match(vlog, /### The beat pool/);
});

test('vlog beat pool and flavours are all listed', () => {
  for (const beat of ['What I built', "What I'm thinking about", 'Demo', 'Example', 'Hot take', 'Honest moment', 'Question to the viewer'])
    assert.ok(vlog.includes(`| ${beat} |`), beat);
  for (const flavour of ['build-log', 'thinking-out-loud', 'quick-explainer', 'reaction'])
    assert.ok(vlog.includes(`| ${flavour} |`), flavour);
});

test('the on-screen host is optional and defaults to none', () => {
  assert.match(vlog, /`none` \(default\)/);
  assert.match(format, /host: +# vlog only: none/);
  assert.match(format, /vlog_flavour:/);
  assert.match(skill, /Without an answer, use `host: none`/);
});

test('vlog is a first-person exception in the story and storyboard skills', () => {
  assert.match(skill, /The vlog shape is the other/);
  assert.match(storyboard, /For vlog, keep the narration in the creator's first person/);
});
