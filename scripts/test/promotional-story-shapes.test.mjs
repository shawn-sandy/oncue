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
      assert.match(readFileSync(new URL(`graders/${grader}`, folder), 'utf8'), /type: (llm|tool_used|file_exists|regex)/);
    }
    if (readdirSync(folder).includes('case.yaml')) {
      const config = readFileSync(new URL('case.yaml', folder), 'utf8');
      assert.match(config, /schema_version: "1.1"/);
      assert.match(config, /scaffold_script: fixture.sh/);
      assert.ok(readFileSync(new URL('fixture.sh', folder), 'utf8').includes('fixtures/story.md'));
      assert.ok(readFileSync(new URL('fixtures/story.md', folder), 'utf8').includes('status:'));
    }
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


test('approval regressions cover both saved states and changed revisions', () => {
  const evals = new URL('../../plugins/oncue/evals/', import.meta.url);
  for (const name of ['promo-saved-approved', 'promo-storyboard-unapproved', 'promo-revise-approved', 'promo-settings']) {
    assert.ok(readFileSync(new URL(`${name}/prompt.md`, evals), 'utf8').includes('allowed_tools:'));
  }
  assert.match(skill, /set the status back to `in-review`, clear `approved`/);
  assert.match(skill, /A signup URL establishes a destination, not the registration workflow/);
});

test('unapproved cases check generated files and approval graders inspect the trace', () => {
  const evals = new URL('../../plugins/oncue/evals/', import.meta.url);
  for (const name of readdirSync(evals).filter(name => /^(promo-|story-baseline)/.test(name))) {
    if (name.startsWith('promo-saved-')) continue;
    const grader = readFileSync(new URL(`${name}/graders/no-storyboard.md`, evals), 'utf8');
    assert.match(grader, /type: file_exists/);
    assert.match(grader, /exists: false/);
  }
  for (const name of ['promo-direct', 'promo-story-driven', 'promo-approval', 'promo-claims', 'promo-storyboard-unapproved', 'promo-revise-approved', 'promo-entry-storyboard', 'promo-entry-video']) {
    assert.match(readFileSync(new URL(`${name}/graders/approval.md`, evals), 'utf8'), /focus: trace/);
  }
});


test('fresh promo entry points require story approval before scripting', () => {
  const skills = new URL('../../plugins/oncue/skills/', import.meta.url);
  const storyboard = readFileSync(new URL('storyboard/SKILL.md', skills), 'utf8');
  const video = readFileSync(new URL('explainer-video/SKILL.md', skills), 'utf8');
  assert.match(storyboard, /even when no `story.md` exists/);
  assert.match(storyboard, /scripts in replies as well as files/);
  assert.match(video, /Story \(required for promos/);
  assert.match(video, /do not approve an unseen or revised promotional story/);
});


test('storyboard maps saved format and preserves factual claim scope', () => {
  const storyboard = readFileSync(new URL('../../plugins/oncue/skills/storyboard/SKILL.md', import.meta.url), 'utf8');
  assert.match(storyboard, /`p` means `\{ "width": 1920, "height": 1080 \}`/);
  assert.match(storyboard, /A destination URL does not establish the registration workflow/);
});


test('approval state graders accept YAML formatting without accepting approval', () => {
  const evals = new URL('../../plugins/oncue/evals/', import.meta.url);
  for (const name of readdirSync(evals).filter(name => name.startsWith('promo-') && !name.startsWith('promo-saved-'))) {
    const pattern = file => {
      const text = readFileSync(new URL(`${name}/graders/${file}.md`, evals), 'utf8');
      const line = text.split('\n').find(line => line.startsWith('pattern: '));
      assert.ok(line);
      return new RegExp(JSON.parse(line.slice('pattern: '.length)), 'm');
    };
    const status = pattern('review-status');
    for (const value of ['status: draft', 'status: "in-review"', "status: 'in-review' # review", 'status: in-review # pending']) {
      assert.match(value, status, `${name}: ${value}`);
    }
    assert.doesNotMatch('status: approved', status);
    const approval = pattern('approval-empty');
    for (const value of ['approved:', 'approved: # date once approved', 'approved: null', 'approved: ""', "approved: ''"]) {
      assert.match(value, approval, `${name}: ${value}`);
    }
    assert.doesNotMatch('approved: 2026-12-10', approval);
  }
});


test('direct promo avoids inferred convenience and the generic walkthrough arc', () => {
  assert.match(direct, /They do not support "one visit"/);
  const storyboard = readFileSync(new URL('../../plugins/oncue/skills/storyboard/SKILL.md', import.meta.url), 'utf8');
  assert.match(storyboard, /do not add a how-it-works walkthrough/);
  assert.match(storyboard, /Match the narration to `target_seconds`, not just the beat count/);
});


test('text-only storyboards use actual bundled theme objects', () => {
  const storyboard = readFileSync(new URL('../../plugins/oncue/skills/storyboard/SKILL.md', import.meta.url), 'utf8');
  assert.match(storyboard, /read the bundled `\.\.\/\.\.\/engine\/themes\/astro.json`/);
  assert.match(storyboard, /never put instructions such as "COPY FROM" in those fields/);
});
