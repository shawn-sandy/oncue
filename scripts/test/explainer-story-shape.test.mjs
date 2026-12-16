// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const skills = new URL('../../plugins/oncue/skills/', import.meta.url);
/** @param {string} path */
const read = path => readFileSync(new URL(path, skills), 'utf8');
const explainer = read('story/references/shapes/explainer.md');
const skill = read('story/SKILL.md');
const format = read('story/references/story-format.md');
const inform = read('story/references/purposes/inform.md');
const storyboard = read('storyboard/SKILL.md');

test('explainer fixes only the hook and the takeaway', () => {
  assert.match(explainer, /\*\*The hook \(fixed\)\.\*\*/);
  assert.match(explainer, /\*\*The takeaway \(fixed\)\.\*\*/);
  assert.match(explainer, /### The piece pool/);
  for (const piece of ['Plain picture', 'How it works', 'Real example', 'Why it matters', 'Common mistake', 'Tip'])
    assert.ok(explainer.includes(`| ${piece} |`), piece);
});

test('explainer stays flexible but simple: one idea, only the pieces it needs', () => {
  assert.match(explainer, /As many as the idea needs and no more/);
  assert.match(explainer, /A fixed recipe/);
  assert.match(explainer, /the one place it stops being true/);
  assert.match(explainer, /One idea\./);
});

test('explainer is idea-led and needs no main character', () => {
  assert.match(explainer, /No main character is needed/);
  assert.match(skill, /For the `explainer` shape, the idea is the main character/);
  assert.match(format, /Direct promo and explainer need no character/);
});

test('explain requests rank the explainer first, and it reaches the storyboard', () => {
  assert.match(skill, /rank the explainer shape first/);
  assert.match(inform, /Explainer, problem and fix/);
  assert.match(storyboard, /For explainer, keep the hook in its `explainer_hook` angle/);
  assert.match(skill, /the middle comes from the shape's piece pool/);
});

test('the hook angle can be why it matters, how to, a tip or a question', () => {
  for (const angle of ['why-it-matters', 'how-to', 'tip', 'question'])
    assert.ok(explainer.includes(`| ${angle} |`), angle);
  assert.match(format, /explainer_hook: +# explainer only: why-it-matters \| how-to \| tip \| question/);
  assert.match(skill, /Do not spend an interview question on it/);
});

test('inform and document purposes yield to the explainer where they would conflict', () => {
  const documentPurpose = read('story/references/purposes/document.md');
  assert.match(inform, /The explainer shape is the exception/);
  assert.match(inform, /For the explainer shape, the ending is its takeaway sentence/);
  assert.match(documentPurpose, /With the explainer shape there is no main character/);
  assert.match(documentPurpose, /For the explainer shape, the takeaway sentence names the thing/);
});
