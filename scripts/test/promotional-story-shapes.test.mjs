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
  assert.equal(shapes.length, 14);
});
