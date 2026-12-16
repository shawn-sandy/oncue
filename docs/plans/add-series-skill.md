---
status: completed
modified: 2026-12-15
type: feature
created: 2026-12-15
repo-name: oncue
---

# Plan: Add a series skill so later videos match a finished one

## Objective

Ship `oncue:series`, one skill with two entry points: start a series from a finished video (write its guide from that video's files), and add an episode to a named series (follow the guide with the person approving the story, beats, cover, music and any extra spend). Done when `npm run validate` and `node --test scripts/test/series.test.mjs` pass, and the guide script writes a guide whose values match the reference video's files exactly.

## Context

The local skill `series-episode` in the private `media-projects` repo works, but leans on that repo: a hand-written `projects/<project>/SERIES.md`, a user-only `/new-video` command, and three hand-run ffmpeg commands for the faint cover background. The plugin uses the `new-project` layout (`projects/<project>/videos/NNN-F-slug/`) and its own scaffold script. The local skill stays as it is.

Name: `series` is free (no `skills/series/` folder, no `name: series` in any SKILL.md), so the skill is `oncue:series`.

## Decisions

1. **Where a guide lives.** `projects/<project>/series/<series-slug>.md`, so one project can hold more than one series. Its first `#` heading is the series name; a `Reference:` line names the reference video folder (`videos/NNN-F-slug`). Workspaces with their own layout (as `new-project` allows) are searched too: `projects/*/SERIES.md` also counts, so the existing `media-projects` guide is found without moving it.
   - **Finding by name:** case-insensitive match of the asked name against each guide's first heading, its file slug and its project folder name. One match: say the series, project and reference video, and go on. Several or none: list every series as `name (project)` and ask. Never pick one.
2. **Two entry points, one skill.**
   - **Start a series** ("make this video a series", "start a series from 005"): find the video as `update` does (number, name or path), ask for the series name, then run a bundled script, `scripts/guide.mjs init <video folder> --name "<name>"`. It writes the guide with every value copied from the files: `format`, `brand` (incl. `brand.art`) and `theme` from `short.json`, the scene kinds used and the hook's `storyCover`, cover `style`, kicker, cta, motion and `art.focus` from `cover.json`, preset and role levels from `foley.json`, track, license and credit from `music.json`, and the `Voice and model:` line from `NOTES.md`. A missing file is written as "Not recorded", never guessed. The skill then asks the person for what the files cannot hold (what makes an episode part of the series, story shape and length, voice direction tags, cost per episode) and writes those sections in their words. It refuses to overwrite an existing guide.
   - **Add an episode** (`/oncue:series <series name> <topic>`): find the guide; read it and the reference folder (the folder wins on a disagreement: say so and fix the guide); run `new-project.mjs <workspace> <project> <F> <slug>` for the next numbered folder; copy `format`, `brand` and `theme` from the reference `short.json` unchanged; hand off to `explainer-video` for the brief, story and storyboard; then cover, voice, foley, music, render, optional background and record as the guide says.
3. **Approval gates kept:** story (before any script), beats (before any recording), the cover pick (between generated options), the music pick (the series track is offered first, alongside new search results), and any credit spend beyond the guide's stated cost per episode. State the credit cost before each paid call; never repeat a generation to retry.
4. **Cover rule:** every episode gets a new cover picture of its own key moment, built with `node dist/cli.js art <folder>/cover.json --shot "..."` so it carries the series style (`brand.art`, copied from the reference). Never reuse another episode's art file; what carries over is `brand.art` and the `cover.json` layout fields, not `art.src`.
5. **Faint cover background: ship it as a script (recommended).** `scripts/wash.mjs <video folder> [--strength 0.07] [--in <file>] [--out <file>]`. It reads `art.src` and `art.focus` from `cover.json`, the frame size from `short.json`, and beat 2's start from `build/timeline.json`; computes the crop from the focus (no hand-edited `840`); and runs the two ffmpeg steps from the source guide (lighten the art to a wash, then multiply it over the render, fading in at beat 2). Default `--in build/clean.mp4`, `--out short.mp4`; refuses to overwrite an existing output. Why a script: the three hand-run commands hard-code the crop and the fade time per episode, which is exactly what drifts. ffmpeg is already a video requirement, so no new dependency. The guide records whether the series uses it and at what strength. Alternative: leave it out of v1 and keep the commands in the guide as prose; cheaper now, but every episode retypes two numbers by hand.
6. **Docs, version, changelog:** README "Run one stage at a time" table row for `series`; `new-project` layout gains `series/`; `explainer-video` stage table gains a "Series episode" row pointing at the skill; `plugin.json` 2.32.0 -> 2.33.0 (a new skill changes what the plugin does) plus a `series` keyword; README changelog `### 2.33.0 (2026-12-16)` (main shipped 2.32.0 first). `marketplace.json` has no version. No `short.json` field changes, so the five-place spec contract does not apply.

## Steps

1. Write `plugins/oncue/skills/series/SKILL.md` (frontmatter: `name: series`, description with trigger phrases and no angle brackets, single-quoted `compatibility`, `argument-hint: '[series name] [episode topic] | start [video number or name]'`), sections: find the series, start a series, add an episode, gates, cover rule, background, what it does not do. Why: the skill itself. Verify: `npm run validate` prints `PASS skill series`.
2. Dropped during implementation: `guide.mjs init` writes the guide's shape itself, so a separate template would be a second copy to keep in step. Why: one source for the guide's shape. Verify: no `references/` folder under `skills/series/`.
3. Write `plugins/oncue/skills/series/scripts/guide.mjs` (`// @ts-check`, Node stdlib only) with `init` and `find <workspace> <name>` (prints matches as JSON, exit 0 one, 3 several or none). Why: copying values by script is what makes "never retyped" true, and `find` makes the one-match rule testable. Verify: tests in step 5.
4. Write `plugins/oncue/skills/series/scripts/wash.mjs` (`// @ts-check`), exporting a pure `washPlan()` (crop, fade time, ffmpeg args) and a CLI that runs ffmpeg. Why: decision 5. Verify: tests in step 5.
5. Write `scripts/test/series.test.mjs` (node:test, temp dirs cleaned up): `init` copies brand/theme/cover/foley/music values verbatim and writes "Not recorded" for a missing file; `init` refuses an existing guide; `find` returns one match by heading, by slug and by `SERIES.md`, and exit 3 with the full list for several or none; `washPlan` crop for focus 0.72 on 1080x1920 is 842 and clamps at 0 and the edge, the 16:9 crop is vertical, and the fade time is beat 2's start; when ffmpeg is on PATH, an end-to-end wash of a 2-second test clip produces a file (skipped and reported otherwise). Write the tests first and see them fail. Why: user rule, regression tests before code. Verify: `node --test scripts/test/series.test.mjs` passes.
6. Update README table and changelog, `plugin.json` version and keyword, `new-project` layout block, `explainer-video` stage table. Why: decision 6. Verify: `npm run validate` passes the changelog check.
7. Commit on `claude/series-skill-7d6ba2`, push, open a PR against `main`. Do not merge. Why: changes land by PR. Verify: `gh pr view` shows it open.

## Tests

- **Objective test:** `scripts/test/series.test.mjs` builds a fake finished video (short.json, cover.json, foley.json, music.json, NOTES.md), runs `guide.mjs init`, and asserts the guide holds the exact brand colours, `brand.art`, cover kicker and focus, foley levels and music credit line from those files; then `guide.mjs find` locates it by name.
- Unit: `washPlan` crop and fade values.
- Integration: wash end to end through ffmpeg when available.

## Acceptance criteria

- [ ] `plugins/oncue/skills/series/SKILL.md` exists with `name: series`; nothing is named `series-episode`.
- [ ] A guide written by `init` holds the reference video's values unchanged and "Not recorded" where a file is missing.
- [ ] `find` never picks among several matches.
- [ ] The skill text names all five gates and the new-cover-per-episode rule.
- [ ] `npm run validate` exits 0, output shown.
- [ ] A PR is open against `main`, not merged.

## Verification

`npm run validate`, `node --test scripts/test/series.test.mjs`, and `npm run engine:test` (engine untouched; run to show nothing regressed). Not verifiable here: a real episode run through the skill with ElevenLabs credits; the wash on a real render if ffmpeg is not on PATH.
