import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('../../plugins/oncue/skills/story/', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const skill = read('SKILL.md');
const format = read('references/story-format.md');
const purpose = read('references/purposes/promote.md');
const driven = read('references/shapes/story-driven-promo.md');
const direct = read('references/shapes/direct-promo.md');
test('promote is recognized in story interview and format', () => {
  assert.match(skill, /promo.*`promote`/);
  assert.match(skill, /announce or promote/);
  assert.match(format, /announce \| promote/);
  assert.match(purpose, /call to action/i);
});
test('story-driven promotional arc includes outcome and CTA', () => {
  for (const step of ['Relatable moment', 'Need or opportunity', 'Discovery', 'outcome', 'call to action'])
    assert.ok(driven.toLowerCase().includes(step.toLowerCase()), step);
});
test('direct promo does not require a fictional person', () => {
  for (const step of ['Hook', 'Offer', 'benefits', 'proof', 'call to action'])
    assert.ok(direct.toLowerCase().includes(step.toLowerCase()), step);
  assert.match(skill, /does not require a named person/);
  assert.match(format, /no named person required/);
});
test('approval, factual claims and single CTA are preserved', () => {
  assert.match(skill, /approval gate/);
  assert.match(direct, /verified proof/);
  assert.match(purpose, /one call to action/i);
});
test('all twelve baseline shapes remain available', () => {
  const shapes = readdirSync(new URL('references/shapes/', root)).filter(x => x.endsWith('.md'));
  assert.ok(shapes.length >= 14, 'at least 12 baseline and 2 promotional shapes');
  assert.ok(shapes.includes('direct-promo.md'));
  assert.ok(shapes.includes('story-driven-promo.md'));
});

test('promote defaults to 30 seconds only when unspecified', () => {
  assert.match(skill, /target_seconds: 30/);
  assert.match(format, /target_seconds: 30/);
  assert.match(skill, /explicit durations override/);
});
test('direct promo uses a separate template and bypasses narrative-only rules', () => {
  assert.match(format, /### Direct promo story.md template/);
  assert.match(skill, /do not apply the narrative-only rules below/);
  assert.match(format, /no fictional person required/i);
});
test('unapproved promo cannot be scripted', () => {
  assert.match(skill, /do not generate a storyboard or script before approval/);
  assert.match(format, /do not script or storyboard an unapproved promo/);
});
