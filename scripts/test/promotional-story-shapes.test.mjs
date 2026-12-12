// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('../../plugins/oncue/skills/story/', import.meta.url);
/** @param {string} path */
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
  const baseline = [
    'before-and-after', 'day-in-the-life', 'first-time-through', 'letter',
    'mentor-and-learner', 'mystery', 'outsiders-view', 'problem-and-fix',
    'quiet-win', 'race-against-the-clock', 'told-backwards', 'two-paths',
  ];
  for (const name of baseline) assert.ok(shapes.includes(`${name}.md`), name);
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

// These scenarios previously had incomplete case.yaml registrations and could
// not run. The native runner also supports prompt.md plus grader Markdown.
test('behavioral scenarios have executable prompts and graders', () => {
  const evals = new URL('../../plugins/oncue/evals/', import.meta.url);
  const cases = readdirSync(evals).filter(name => /^(promo-|story-baseline)/.test(name));
  assert.equal(cases.filter(name => name.startsWith('story-baseline')).length, 12);
  for (const name of cases) {
    const folder = new URL(`${name}/`, evals);
    const prompt = readFileSync(new URL('prompt.md', folder), 'utf8');
    assert.match(prompt, /max_turns: \d+/);
    assert.match(prompt, /allowed_tools:.*Write/);
    assert.ok(prompt.split('---')[2]?.trim(), `${name}: prompt body`);
    const graders = readdirSync(new URL('graders/', folder)).filter(file => file.endsWith('.md'));
    assert.ok(graders.length > 0, `${name}: graders`);
    for (const grader of graders) {
      assert.match(readFileSync(new URL(`graders/${grader}`, folder), 'utf8'), /type: (llm|tool_used)/);
    }
    assert.ok(!readdirSync(folder).includes('case.yaml'), `${name}: use the complete Markdown case`);
  }
});

test('promo handoff preserves the offer and requires actual story approval', () => {
  const storyboard = readFileSync(new URL('../../plugins/oncue/skills/storyboard/SKILL.md', import.meta.url), 'utf8');
  assert.match(skill, /promote a service/);
  assert.match(skill, /unseen story is not approval/);
  assert.match(storyboard, /unseen story is not approval/);
  assert.match(storyboard, /offer, sourced benefits, optional verified proof and one CTA/);
  assert.match(format, /offer, sourced benefits and optional verified proof for direct-promo/);
  assert.match(driven, /call to action in The ask, outside the narrative Story/);
});

test('story discovery uses valid plain-scalar YAML and honors saved approval', () => {
  const description = skill.split('\n').find(line => line.startsWith('description: '));
  assert.ok(description);
  assert.doesNotMatch(description.slice('description: '.length), /: /);
  assert.match(skill, /honor persisted `status: approved` for the current revision/);
  assert.match(skill, /If the current revision is not approved, stop/);
});
