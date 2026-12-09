---
status: in-progress
modified: 2026-12-09
type: feature
created: 2026-12-09
repo-name: oncue
glance: OnCue writes scripts but has no step where a team agrees on the story first. The story skill writes a prose story with a purpose and a tone, publishes it for comments and hands the approved story to storyboard. The skill and one eval are drafted and the edits below are applied on feat/story-skill; the `story-draft` eval scores 1.0 over 3 runs.
---

# Wiring the story skill into OnCue

Drop `skills/story/` and `evals/story-draft/` into the plugin. The story skill works alone; these edits make the rest of the pipeline aware of it. None changes how a video without a story is made.

## skills/storyboard/SKILL.md

In "1. Gather the material", add as the first bullet:

> - Read `story.md` beside `short.json` when it exists. An approved story is the source of the idea, not of the words: pick the moments that carry it (where it starts, what is in the way, the turn, the subject at work, the ending) and write new narration for the ear. Do not paste the story's sentences into `vo`. Its Logline, its turn and The ask must survive into the beats, and its `target_seconds` and `format` set the video's length and shape. Follow its purpose file's "In the storyboard" notes (`../story/references/purposes/<purpose>.md`). When its status is not `approved`, say so and ask once before scripting it. Do not edit `story.md` from here; story changes go through the story skill (`../story/SKILL.md`).

Add to the description's triggers: `"write a script for this story"`.

## skills/voiceover/SKILL.md

Where the voice is picked, add:

> - When `story.md` exists, read its tone file's "In the voiceover" notes (`../story/references/tones/<tone>.md`) and pick the voice and pace to match.

## skills/explainer-video/SKILL.md

Add a row to the stage table, above "1. Storyboard":

> | Story (optional, before the storyboard) | [story](../story/SKILL.md) | `story.md`: a prose story with a purpose and a tone, published for team comments and approved before it is scripted |

## skills/new-project (scaffold)

Add `story.md` to the per-video file list in the layout, and a "Story URL" line to the `NOTES.md` template.

## .claude-plugin/plugin.json

Bump the version (2.20.0) and add `"story"` to `keywords`.
