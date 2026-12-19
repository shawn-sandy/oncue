// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const skills = new URL('../../plugins/oncue/skills/', import.meta.url);
/** @param {string} path */
const read = path => readFileSync(new URL(path, skills), 'utf8');
const news = read('story/references/shapes/news.md');
const skill = read('story/SKILL.md');
const format = read('story/references/story-format.md');
const storyboard = read('storyboard/SKILL.md');

test('news fixes only the headline and the sign-off', () => {
  assert.match(news, /\*\*The headline \(fixed\)\.\*\*/);
  assert.match(news, /\*\*The sign-off \(fixed\)\.\*\*/);
  assert.match(news, /### The piece pool/);
  for (const piece of ['What happened', 'Key details', 'Why it matters', 'Context', "What's next", 'Reaction'])
    assert.ok(news.includes(`| ${piece} |`), piece);
});

test('news is one story or a roundup, with no fixed length per story', () => {
  assert.match(news, /\*\*1 \(single\):\*\*/);
  assert.match(news, /\*\*2 or more \(roundup\):\*\*/);
  assert.match(news, /no story's length is fixed/);
  assert.match(format, /news_stories: +# news only: 1 for a single story, 2 or more for a roundup/);
});

test('real news is researched with sources and dates; made-up news is labelled', () => {
  assert.match(news, /`real` \(default\): researched/);
  assert.match(news, /`fictional`: the person said it is made up/);
  assert.match(news, /"Satire" or "Fiction" tag/);
  assert.match(news, /### Source lines/);
  assert.match(skill, /For `news_kind: real`, research every story before writing/);
  assert.match(format, /news_as_of:/);
});

test('pictures are the person\'s, generated or a mix, and the cover has no preset style', () => {
  for (const source of ['`own`', '`generated`', '`mix` (default)']) assert.ok(news.includes(source), source);
  assert.match(news, /captions it "Illustration"/);
  assert.match(news, /No preset news cover/);
  assert.match(skill, /no preset news style/);
});

test('news requests rank the news shape first, and it reaches the storyboard', () => {
  assert.match(skill, /rank the news shape first/);
  assert.match(skill, /For the `news` shape, the news is the main character/);
  assert.match(format, /news needs none either/);
  assert.match(storyboard, /For news, keep the headline as the hook/);
});

test('a newsroom tone exists and is the news shape\'s default', () => {
  const newsroom = read('story/references/tones/newsroom.md');
  assert.match(newsroom, /^# Tone: newsroom/);
  assert.match(newsroom, /## In the voiceover/);
  assert.match(skill, /"news anchor", "like the news" → `newsroom`/);
  assert.match(skill, /or `newsroom` for the news shape/);
});
