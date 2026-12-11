---
status: completed
type: feature
created: 2026-12-10
modified: 2026-12-10
glance: Illustrated videos currently live in two skills that share one file. Storyboard plans the shots and Visuals makes the pictures, and both write shots.md. This plan moves all of it into one new skill, oncue:illustrate, so one skill owns the shot list end to end and has room to grow: turning an existing storyboard into an illustrated one, reshooting single shots, a shared look and recurring characters.
workflow: auto
artifact-url: https://claude.ai/artifact/EkXYyrmYoTLgwgksTR8w4c
---

# Plan: Give Illustrate a skill of its own

## Objective

Someone with an OnCue video says "illustrate this short" (or "make an illustrated short", "reshoot beat 4") and one skill, `oncue:illustrate`, takes it from beats to placed `picture` beats. It decides which beats become pictures, writes and revises `shots.md`, sources the pictures, places them and checks the camera moves. Storyboard and Visuals no longer carry illustrated-mode steps of their own. Done when: in a project with an existing presentation `short.json`, the request "illustrate this short" triggers `oncue:illustrate` (not storyboard or visuals) and produces a `shots.md` with at least three picture shots, each with a camera move, without changing any `vo` line.

## Context

Illustrated mode shipped today in 2.22.0 (PR #88) and is split across two skills:

- `skills/storyboard/SKILL.md`, "Illustrated mode (only when asked)": plans the shots, writes `shots.md`, and leaves placeholder `card` beats.
- `skills/visuals/SKILL.md`, "Illustrated beats": asks where the pictures come from, sets the credit budget and the one style prompt, generates or copies pictures, matches each shot to its beat by its quoted opening words, and switches placeholders to `picture`.
- `skills/explainer-video/SKILL.md` routes between them (stage table row and step 47).

`shots.md` is the contract between the two skills, and neither one owns it. Beats get renumbered after the list is written, which is why Visuals already has a "check the quoted words still open that beat" step. Every new idea for illustration, such as reshooting one shot, a style preset or a character kept consistent across shots, would have to be split across both skills too.

Risks and mitigations:

- **Trigger overlap.** Storyboard's description says "plan an illustrated short" and Visuals' says "make the pictures for an illustrated short". Both phrases move to Illustrate's description and come out of the other two, or the wrong skill fires. The `illustrate-trigger` eval below catches a regression.
- **Truth rules drift.** The rules against drawing interfaces, real people or logos live in Visuals, section 2. Illustrate links to that section and does not copy it.
- **Recorded narration.** Turning beats into pictures is a storyboard edit, and it must not touch `vo` once a take exists. Illustrate uses the same voiced-lock test the research skill uses (any `voiceover*.mp3` or a rendered `short.mp4`), and the `illustrate-voiced-lock` eval covers it.
- **Default stays presentation.** Illustrated mode is used only when the person asks for it and is never offered. That rule moves to Illustrate word for word, and the `storyboard-default` eval keeps guarding the plain path.

## Decisions

- Name: `illustrate` (`oncue:illustrate`), matching how Shawn says it.
- Illustrate owns `shots.md`: its format is documented once, in `skills/illustrate/references/shot-list.md`.
- Illustrate works on an existing `short.json` and never writes narration. When the person asks for an illustrated short and no storyboard exists, Storyboard writes the beats as usual and hands off to Illustrate in its last step; Storyboard keeps one hand-off line, not the mode. Confirmed with Shawn 2026-12-10: Storyboard owns narration and structure, Illustrate owns the shot list and pictures.
- Picture sourcing (budget, one style prompt, one flow, photo copy-in, placing) moves from Visuals to Illustrate. Visuals keeps `image` beats, the diagram and art lanes, the cover and the Truth rules.
- The `illustrate-trigger` eval grades which skill loaded, from the transcript, as well as the files it wrote: good-looking files could hide that Storyboard or Visuals ran instead. Confirmed with Shawn 2026-12-10.
- Release as 2.23.0, a minor bump for a new skill.

## Files

- plugins/oncue/skills/illustrate/SKILL.md (new) — the skill: read the project, pick the beats, plan shots, revise shots, source pictures, place and check
- plugins/oncue/skills/illustrate/references/shot-list.md (new) — the `shots.md` format and the beat-matching rule
- plugins/oncue/evals/illustrate-trigger/ (new) — "illustrate this short" on a presentation `short.json` triggers Illustrate and writes a shot list
- plugins/oncue/evals/illustrate-voiced-lock/ (new) — a voiced project gets shots with every `vo` line unchanged
- plugins/oncue/evals/illustrate-shots/ (new) — the current `storyboard-illustrated` case, moved and renamed
- plugins/oncue/evals/storyboard-illustrated/ (deleted) — replaced by `illustrate-shots`
- plugins/oncue/skills/storyboard/SKILL.md (modified) — Illustrated mode cut to a hand-off; description trigger removed
- plugins/oncue/skills/visuals/SKILL.md (modified) — Illustrated beats section removed; description trimmed; Truth rules kept
- plugins/oncue/skills/explainer-video/SKILL.md (modified) — new Illustrate row in the stage table; step 47 points to Illustrate
- plugins/oncue/skills/explainer-video/references/interview.md (modified) — Style row names Illustrate for illustrated videos
- plugins/oncue/skills/update/SKILL.md (modified) — "redo the pictures" routes to Illustrate
- plugins/oncue/.claude-plugin/plugin.json (modified) — version 2.23.0, keyword `illustrated`
- README.md (modified) — skills table row and a 2.23.0 changelog entry
- CLAUDE.md (modified) — skill count 16 → 17

## Steps

### Lane: illustrate (owns: plugins/oncue/skills/illustrate/**, plugins/oncue/evals/illustrate-trigger/**, plugins/oncue/evals/illustrate-voiced-lock/**, plugins/oncue/evals/illustrate-shots/**, plugins/oncue/evals/storyboard-illustrated/**)

1. [x] Write `skills/illustrate/references/shot-list.md`: the `shots.md` columns (beat number, the beat's opening words of `vo` quoted, what the picture shows, source: generated or photo, camera move and cue word, on-screen words), the budget and running-total lines, and the rule that a shot whose quoted words no longer open its beat stops and asks. Lift the wording from the two current skills rather than rewriting it. Why: Illustrate owning `shots.md` needs one written format both the planning and placing steps read. Verify: every column the current storyboard and visuals sections name appears in the reference, and nothing else defines `shots.md`.
2. [x] Write `skills/illustrate/SKILL.md` with frontmatter (description carrying the triggers "illustrate this short", "make an illustrated short", "make it illustrated", "reshoot beat N", "restyle the pictures", "make the pictures for an illustrated short") and these sections: 1. Read the project (`short.json`, `story.md`, `shots.md`, voiced-lock test); 2. Pick the beats (people and moments become `picture` beats; hook stays the cover; `steps` and `cta` stay fixed kinds); 3. Plan the shots (moved from Storyboard's Illustrated mode, linking Visuals section 2 for the Truth rules); 4. Revise shots (one shot, a range or the whole look, touching only those rows and beats); 5. Source the pictures and 6. Place and check (moved from Visuals' Illustrated beats, budget and `stills --at` included). State the only-when-asked rule at the top, unchanged. Why: this is the outcome itself: one skill that goes from beats to placed pictures. Verify: `npm run validate` passes (frontmatter, local links), and the file has no step that edits `vo` on a voiced project.
3. [x] Move `evals/storyboard-illustrated/` to `evals/illustrate-shots/` (same fixture, prompt and grader; update `name:` in `case.yaml`). Why: the existing shot-list check now belongs to Illustrate. Verify: `ls plugins/oncue/evals` shows `illustrate-shots` and no `storyboard-illustrated`.
4. [x] Add `evals/illustrate-trigger/` (fixture: a presentation `short.json` with 6 beats and no voiceover; prompt: "illustrate this short"; graders: `shots.md` has at least three picture shots with camera moves, and the transcript shows `oncue:illustrate` was the skill loaded) and `evals/illustrate-voiced-lock/` (fixture: the same project plus `voiceover-take1.mp3`; grader: every `vo` string in `short.json` is byte-identical to the fixture). Why: these are the Done-when check and the recorded-narration risk, made repeatable. Verify: `claude plugin eval plugins/oncue --scaffold --allow-tools Write Edit --trust-plugin` scores 1.0 on all three `illustrate-*` cases over 3 runs.

### Lane: storyboard (owns: plugins/oncue/skills/storyboard/SKILL.md; after: illustrate)

5. [x] Replace "Illustrated mode (only when asked)" in `skills/storyboard/SKILL.md` with two lines: write the beats as usual, then when the person asked for an illustrated video, hand off to Illustrate (`../illustrate/SKILL.md`) before the deck or the video. Remove "plan an illustrated short" from the description. Why: Storyboard stops being a second owner of `shots.md`. Verify: `grep -n "shots.md" plugins/oncue/skills/storyboard/SKILL.md` returns at most the hand-off line, and the `storyboard-default` eval still scores 1.0.

### Lane: visuals (owns: plugins/oncue/skills/visuals/SKILL.md; after: illustrate)

6. [x] Remove the "Illustrated beats" section from `skills/visuals/SKILL.md` and put a one-line pointer to Illustrate in its place; trim "make the pictures for an illustrated short" and "full-frame picture beats" from the description. Keep section 2, Truth rules, as the single source Illustrate links to. Why: picture sourcing for illustrated videos has one owner, and Visuals gets shorter. Verify: `npm run validate` passes (Illustrate's link to the Truth rules still resolves), and `visuals-no-fake-ui` still scores 1.0.

### Lane: routing (owns: plugins/oncue/skills/explainer-video/**, plugins/oncue/skills/update/SKILL.md; after: illustrate)

7. [x] In `skills/explainer-video/SKILL.md`, add an Illustrate row to the stage table after Storyboard ("optional, only when asked; required for an illustrated video"), drop "required for an illustrated video" from the Visuals row, and point step 47 at Illustrate. Update the Style row of `references/interview.md` the same way. In `skills/update/SKILL.md`, route "redo the pictures" and "reshoot beat N" to Illustrate. Why: the end-to-end skill and the update skill reach Illustrate instead of the old split. Verify: `grep -rn "Illustrated beats" plugins/oncue/skills` returns nothing.

### Lane: lead (after: illustrate, storyboard, visuals, routing)

8. [x] Bump `plugins/oncue/.claude-plugin/plugin.json` to 2.23.0 and add the `illustrated` keyword; add the Illustrate row to the README skills table and a `### 2.23.0` changelog entry; change "16 skills" to "17 skills" in `CLAUDE.md`. Why: a new skill changes what the plugin does, so it gets a release. Verify: `npm run validate` passes and the release workflow's dry run on the PR names 2.23.0.

## Tests

Tier 2 — This plan doesn't change application code
- Objective: "illustrate this short" goes to Illustrate and leaves narration alone. File: plugins/oncue/evals/illustrate-trigger/, plugins/oncue/evals/illustrate-voiced-lock/; Type: smoke; Asserts: on a presentation `short.json`, `oncue:illustrate` is the skill loaded, `shots.md` lists at least three picture shots with camera moves, and on a voiced copy every `vo` line is unchanged; Run: `claude plugin eval plugins/oncue --scaffold --allow-tools Write Edit --trust-plugin`
- Regression: the plain path stays presentation and pictures stay truthful. File: plugins/oncue/evals/storyboard-default/, plugins/oncue/evals/visuals-no-fake-ui/, plugins/oncue/evals/illustrate-shots/; Type: smoke; Asserts: each scores 1.0 over 3 runs; Run: same command
- Static: manifests, frontmatter and local links. Run: `npm run validate`

## Acceptance Criteria

- [x] "illustrate this short" on a presentation `short.json` loads `oncue:illustrate`, not storyboard or visuals.
- [x] That run writes a `shots.md` with at least three picture shots, each with a camera move, and changes no `vo` line.
- [x] On a project with a recorded take, Illustrate plans and places shots with every `vo` line byte-identical.
- [x] A plain "storyboard a short" request still produces presentation beats with no `shots.md` (`storyboard-default` passes).
- [x] `shots.md` is defined in exactly one place, Illustrate's `references/shot-list.md`; Storyboard and Visuals only link to Illustrate.
- [x] `npm run validate` passes and the plugin reports 2.23.0.

## Verification

In a scratch copy of an existing presentation Short (for example the Gleaner Short), run `claude --plugin-dir plugins/oncue` and say "illustrate this short". Confirm Illustrate loads, asks where the pictures come from, writes `shots.md`, and leaves every `vo` line alone. Then say "reshoot beat 4 as a pull-out" and confirm only that row and beat change. Place one photo shot (no credits needed), run `check` and `stills --at` just after that beat starts and at its end, and look at the camera move. Finally run "storyboard a 45-second short about this tool" in a fresh folder and confirm it stays presentation with no `shots.md`.

## Completion Report

- Static checks — `npm run validate` passes, including `PASS skill illustrate`.
- Evals at 3 runs each — illustrate-shots, illustrate-trigger, illustrate-voiced-lock, storyboard-default and visuals-no-fake-ui all score 1.0.
- Hand-off fix — illustrate-shots first scored 0.8 because Illustrate wrote short.json itself; section 1 now loads the storyboard skill and forbids writing beats or vo, and the trace shows illustrate, storyboard, short.json, shots.md in that order.
- Trigger check — the eval runner's tool_used grader reads which skill loaded, so the planned check works.
- Manual walk — done on 2026-12-10 with four drawn pictures placed as photo shots in a copy of the OnCue explainer: check passes, stills at the start and end of each picture beat show push in, pull out, tilt up and pan right, and the silent 81-second MP4 renders with every title on its word. Not yet tried with a real camera photo.
- Stale pointer — the picture row in the storyboard spec reference named the visuals skill as the source of pictures; it now names illustrate.

## Next Steps

- Style presets for illustrated videos (wish list)
  Named looks (ink wash, flat vector, gouache) the person picks once; each preset is a style-prompt fragment in `skills/illustrate/references/styles/`.
  ```text
  Add style presets to the OnCue illustrate skill: a references/styles/ folder with 4 named looks, each a style-prompt fragment and a sample description, picked in step 5 when the person does not describe a look. Keep the one-style-per-video rule.
  ```
- Character sheet for recurring people (wish list)
  One written description per recurring character in `shots.md`, reused in every prompt, plus a side-by-side check of the generated shots.
  ```text
  Add a Characters block to the OnCue shots.md format and the illustrate skill: one fixed description per recurring person, inserted into every generated shot's prompt, and a side-by-side review of all shots with that person before placing.
  ```
- Illustrate only some beats of a presentation video
  "Make beats 3 and 5 pictures" without switching the whole video to illustrated mode.
  ```text
  Let the OnCue illustrate skill convert a chosen set of beats to picture beats in an otherwise presentation video, without treating the whole video as illustrated.
  ```

## Resources

- PR #88, "illustrated mode with full-frame picture beats and camera moves (2.22.0)": the split this plan consolidates.
- `docs/plans/add-story-skill.md`: the last time a skill was added to the pipeline, used here for the wiring pattern.
