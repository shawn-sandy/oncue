---
status: completed
type: feature
created: 2026-12-08
repo-name: oncue
artifact-url: https://claude.ai/artifact/9SPRooQyiVnBT3BzbSf51G
issue: https://github.com/shawn-sandy/oncue/issues/82
glance: Today, changing a finished OnCue video means knowing which stage skill to run, and a narration edit made after recording drifts out of sync with the audio with no warning. This adds a one-word update flow and a full transcript check, so an update never spends credits by guessing and never renders a video whose words no longer match its voice.
---

# Plan: Update any OnCue video by its number or name, and never ship narration that drifts from its recording

## Objective

A person with a voiced or rendered OnCue video can say "update" plus its number or name, pick what to redo, and get a fresh render, while any narration edit that no longer matches the recording is named before rendering. Done when: `node dist/cli.js check short.json --words words.json` in the OnCue engine exits non-zero and names the beat whose narration was edited after recording, and exits 0 on an unedited video.

## Context

Seeded from the converged proposal `docs/prompts/proposal-simplify-video-update.md` (2026-12-08). Its locked decisions are inputs here, not open choices.

OnCue has no update flow. Each stage skill works alone, nothing turns "video 3" or a slug into a folder, and only the research skill works out a folder's stage (`plugins/oncue/skills/research/SKILL.md:14-25`).

The engine compares narration with the recording only by each beat's first word (`lineStarts` in `plugins/oncue/engine/src/timeline.ts`). A changed first word or an added beat throws at `stills`/`video`. Any other changed word is silent: the screen shows the new text while the audio says the old line. A removed beat is silent too: its leftover words join the last beat. `check` never reads the recording at all (`plugins/oncue/engine/src/cli.ts`, case `"check"`).

Risks and mitigations: speech-to-text can write "2" for "two" or "on cue" for "OnCue", so a strict diff would ask for a re-record for nothing; the diff normalizes case, punctuation and number words, allows a small per-beat tolerance, and says "transcript differs", not "you must re-record". Video numbers repeat across projects, so a bare `update 03` will often ask which one; the list shows `project/NNN-F-slug` with the README label so the pick is one tap. Voice is the only paid update (about 2,800 ElevenLabs credits), so it is never the default and the menu states its cost.

## Decisions

- A new `oncue:update` skill, not a mode inside explainer-video or an engine command — "update 03" needs its own trigger, and voice and beat updates need the connector and approval gates only a skill can run.
- A video is named by number or slug substring, searched across every `projects/*/videos/`; a path still works as a fallback — numbers repeat across projects, so several matches means a question, never a guess.
- A bare `update 03` asks one menu question (re-render, beats, voice, beats and voice); a word in the request (`voice`, `beats`, `re-render`) skips it — nobody spends credits on a guess.
- Drift is caught by a full word-by-word transcript check, not a stored fingerprint — it needs no new `short.json` field and works on videos made before this release.
- No new `short.json` field, so the five-place spec contract in `CLAUDE.md` does not apply — the skill reads files beside `short.json` and `NOTES.md`.
- Old outputs (`voiceover.mp3`, `words.json`, unchosen takes, `short.mp4`, `deck.pptx`, and `build/short.mp4` and `build/deck.pptx` where the engine wrote them without `--out`) move to `previous/<YYYY-MM-DD>/` just before the step that would overwrite them — paid takes are never lost, and a cancelled update moves nothing.
- Drift tolerance is one mismatched word in a beat of eight or more words, after normalizing numbers, case and joined words (confirmed 2026-12-08) — fewer false re-record prompts, accepting that a one-word edit in a long beat can pass.
- `check --words` takes no `--audio` — it compares text only, so it runs without ffprobe.
- The engine lane is red-green-verify: the `check --words` regression tests are written and seen failing before `narrationDiff` exists, as the proposal requires. The skill and docs lanes are prose with nothing to fail, so they are single-pass.
- Ships as OnCue 2.18.0 — it changes what a skill and the engine do, per `CLAUDE.md` Versioning.
- Deck-to-video folders (`source-manifest.json`) are out of scope until the open question below is answered.

## Files

- plugins/oncue/engine/test/narration-diff.test.mjs (new) — regression tests for `narrationDiff` and `check --words`
- plugins/oncue/engine/src/timeline.ts (modified) — export `narrationDiff(spec, words)` and a number-aware normalizer
- plugins/oncue/engine/src/cli.ts (modified) — `check` accepts `--words`, prints `narration:` lines, exits non-zero on drift; usage text
- plugins/oncue/engine/dist/timeline.js (generated) — `npm run build` output, committed
- plugins/oncue/engine/dist/cli.js (generated) — `npm run build` output, committed
- plugins/oncue/skills/update/SKILL.md (new) — the update skill: find, read state, menu, hand-offs, archive, render, record
- plugins/oncue/skills/explainer-video/SKILL.md (modified) — stage-table row pointing at update
- plugins/oncue/skills/research/SKILL.md (modified) — Voiced row points at `check --words` to confirm a re-record
- plugins/oncue/skills/voiceover/SKILL.md (modified) — "means recording again" points at `check --words`
- plugins/oncue/skills/storyboard/SKILL.md (modified) — "means recording again" points at `check --words`
- plugins/oncue/.claude-plugin/plugin.json (modified) — version 2.18.0
- README.md (modified) — skill list entry, `check --words` usage, `### 2.18.0` changelog entry
- CLAUDE.md (modified) — skill count 14 to 15

## Steps

### Lane: engine (owns: plugins/oncue/engine/**)

### Phase: RED

1. [x] Write `plugins/oncue/engine/test/narration-diff.test.mjs` before any engine change: build a spec from `examples/sample/short.json`, make a transcript from `estimateWords` of the unedited spec, then edit the spec and call `narrationDiff` from `../dist/timeline.js` and the CLI `check <spec> --words <file>` through `execFileSync`. Cases: exact match (no entries, exit 0); two middle words changed in one beat (one entry naming that beat with said and written text, exit non-zero); one middle word changed in a beat of eight or more words (no entry, exit 0: the tolerance); a first word changed (entry for that beat, and `check` does not throw); a beat removed (an extra-words entry); two beats swapped (both named); "two" written where the transcript says "2", and "OnCue" against "on cue" (no entry). Clean up the temp directory in `after`. Why: moves "check exits non-zero and names the edited beat, exits 0 on an unedited video"; the proposal requires the tests first, and a test that never failed proves nothing Verify: `cd plugins/oncue/engine && node --test test/narration-diff.test.mjs` exits non-zero because `narrationDiff` is not a function and `check` ignores `--words` and exits 0 on the drifted spec — paste the failing output; a syntax or import-path error does not count as red.

### Phase: GREEN

2. [x] In `plugins/oncue/engine/src/timeline.ts`, add a number-aware `normWord` (lowercase, strip punctuation, map zero to twenty to digits) and export `narrationDiff(spec: Script, words: Word[]): string[]`: walk each `vo` line's normalized words against the transcript in order with a small per-line alignment (compare the line's words with the transcript slice up to the next line's best match), join adjacent tokens so "on cue" matches "oncue", allow one mismatched word per line of eight or more words, and return `beat N differs: said "…" / written "…"` per differing beat plus `N recorded words after the last beat (a beat removed?)` for leftovers. Leave `norm`, `lineStarts` and `buildTimeline` unchanged. Why: moves "names the beat whose narration was edited" and the no-false-alarm criterion; keeping `buildTimeline` untouched means stills and video timing cannot regress Verify: `npm run build && node --test test/narration-diff.test.mjs` — the unit cases pass, the CLI cases still fail.
3. [x] In `plugins/oncue/engine/src/cli.ts`, case `"check"`: when `opt["words"]` is set, read it with `readWords`, print each `narrationDiff` entry as `narration: <entry>` after the existing lines, and set `process.exitCode = 1` when any printed. Add `--words` to the header comment and the usage string. Do not require `--audio`. If tests still fail after 8 build-and-test iterations across steps 2 and 3, stop and report the failing assertion, the last diff tried and what was ruled out; do not report success. Why: moves "check exits non-zero and names the beat … exits 0 on an unedited video" Verify: `npm run build && node --test test/narration-diff.test.mjs` exits 0, and `node dist/cli.js check examples/sample/short.json` prints exactly what it printed before this change.

### Phase: VERIFY

4. [x] Run the engine's full checks: `npm run build`, `npx tsc -p . --noEmit`, `npm test`, `npm run example:check`, `npm run example:deck`, `npm run example:stills`, and look at the stills page. Confirm `git status` shows `dist/timeline.js` and `dist/cli.js` changed. Why: `CLAUDE.md` requires the example end to end before an engine change is done, and `dist/` must be committed with `src/` Verify: every command exits 0; `npm test` reports 0 failed and the skipped count is read from the output, not assumed.

### Lane: skills (owns: plugins/oncue/skills/**)

5. [x] Write `plugins/oncue/skills/update/SKILL.md` with frontmatter (`name: update`, a description naming "update 03", "update the pricing short", "update video 12 voice", "redo the beats on 004", `compatibility`, `argument-hint: '<video number or name> [re-render|beats|voice]'`) and these sections, following the proposal's Workstream A and Appendices A–C: find the folder (workspace root holds `oncue-engine/` or `projects/`; pad digits to `NNN`, match `^NNN-[sp]-` or a case-insensitive slug substring with spaces as `-` across every `projects/*/videos/`; one match goes ahead and says the path, several list `project/NNN-F-slug - label` and ask, none lists the five most recent; a path or folder holding `short.json` is used as given); read state (the stage table from research, `NOTES.md` for chosen take, voice and review URL; Idea or Storyboard hands off to explainer-video); the menu with costs; hand-offs in pipeline order (beats to storyboard or storyboard-editor, then preview's approval gate, then `check --words` and the record-again-or-undo question, then voiceover reusing the `NOTES.md` voice); archive into `previous/<YYYY-MM-DD>/` just before each overwrite, covering `build/short.mp4` and `build/deck.pptx` as well as the top-level `short.mp4` and `deck.pptx`; render as animate-short does (deck only when `deck.pptx` existed); record an `## Updates` line and credits in `NOTES.md` and `Updated YYYY-MM-DD` in the project README Status cell. Add the "Without file access" line the other skills carry. Why: moves the "update plus number or name" criterion and the "never renders drifted narration" criterion; every step it runs already exists as a skill, so this is a router Verify: from the repo root, `npm run validate` exits 0 (frontmatter, links and host instructions for the new skill).
6. [x] Point the existing skills at the new pieces: add an "Update an existing video" row linking `../update/SKILL.md` to the stage table in `plugins/oncue/skills/explainer-video/SKILL.md`, and state there that explainer-video finishes an unrendered video while update changes a voiced or rendered one; in `research/SKILL.md` (Voiced row), `voiceover/SKILL.md` and `storyboard/SKILL.md`, where each says a `vo` change means recording again, add that `oncue check short.json --words words.json` confirms which beats differ. Why: moves the routing criterion; without these lines a person asking explainer-video or research to change a voiced video never reaches update or the check Verify: `grep -n "update/SKILL.md" plugins/oncue/skills/explainer-video/SKILL.md` and `grep -ln "check.*--words" plugins/oncue/skills/{research,voiceover,storyboard}/SKILL.md` each print a hit, and `npm run validate` exits 0.

### Lane: lead (after: engine, skills)

7. [x] Bump `plugins/oncue/.claude-plugin/plugin.json` to `2.18.0`; in `README.md` add the update skill to the skill list, `check --words` to the engine usage, and a `### 2.18.0 (YYYY-MM-DD)` changelog entry first in the Changelog; change "14 skills" to "15 skills" in `CLAUDE.md`. Why: moves the ship-gate criterion; the release workflow tags from `plugin.json` and reads that changelog entry Verify: `npm run validate` exits 0 (it fails when the changelog entry for the plugin version is missing).
8. [x] Run the phase 4 end to end on a copy of `plugins/oncue/engine/examples/sample` set up in the scratchpad as `projects/demo/videos/003-s-sample/` with a `words.json` from the unedited script: re-render only (`stills` and `deck` succeed, old `deck.pptx` lands in `previous/<date>/`); a beats edit that changes two middle words of one `vo` line (`check --words` names that beat and exits 1, so the skill would ask before rendering); voice only is walked with supplied audio rather than paid credits. Walk the update skill's text against each case and report any step that does not match what the engine did, as a follow-up for the skills lane; do not edit `plugins/oncue/skills/**` from this lane. Why: moves every acceptance criterion at once; the proposal's roadmap ends with this check, and unit tests cannot prove the skill's hand-offs line up with the engine Verify: the drifted copy's `check --words` exits 1 naming the edited beat and the unedited copy's exits 0 — paste both outputs into the PR body.

## Tests

Tier 1 — This plan changes application code
- Objective: `check --words` names drift and passes an unedited video. File: plugins/oncue/engine/test/narration-diff.test.mjs; Type: smoke; Asserts: `node dist/cli.js check short.json --words words.json` exits non-zero and names the beat whose narration was edited after recording, and exits 0 on an unedited video; Run: cd plugins/oncue/engine && node --test test/narration-diff.test.mjs
- Unit: `narrationDiff` drift cases. File: plugins/oncue/engine/test/narration-diff.test.mjs; Targets: narrationDiff; Key cases: exact match, two middle words changed, one word changed within tolerance, first word changed, beat removed (extra words), beats swapped, "2" vs "two", "on cue" vs "OnCue"
- Regression: plain `check` unchanged. File: plugins/oncue/engine/test/narration-diff.test.mjs; Targets: cli check without --words; Key cases: same stdout as before and exit 0 on the sample spec

## Acceptance Criteria

- [x] `oncue check short.json --words words.json` exits non-zero and prints a `narration:` line naming the beat, with said and written text, when that beat's `vo` differs from the transcript by more than the tolerance (any word in a beat under eight words, two or more words otherwise).
- [x] The same command exits 0 with no `narration:` line on an unedited video, including transcripts that write numbers as digits or split "OnCue" into two words.
- [x] A removed beat or swapped beats are reported, where today they render silently.
- [x] `check` without `--words` prints exactly what it printed before, and `stills`/`video` timing is unchanged.
- [x] The update skill locates a video from a bare number or a slug fragment across every project, and asks which one when more than one matches.
- [x] The update skill never renders a video after a `vo` edit until `check --words` passes or the person accepts a re-record, and never spends credits without the menu or an explicit `voice` word.
- [x] Ship gate: `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` pass, `dist/` is rebuilt and committed, and `plugin.json` and the README changelog both say 2.18.0.

## Verification

From `plugins/oncue/engine`, run `npm run build && npm test`; it reports 0 failed. Then copy `examples/sample` to a scratch folder, write a `words.json` from its unedited script, and run `node dist/cli.js check short.json --words words.json`: it exits 0 and prints no `narration:` line. Change two middle words of one beat's `vo` and run it again: it exits 1 and prints `narration: beat N differs: said "…" / written "…"` for that beat only. From the repo root, `npm run validate` exits 0 with the new skill and the 2.18.0 changelog entry in place.

## Unresolved Questions

- Should `update` also handle videos made with deck-to-video (re-narrate one slide), or hand those off to deck-to-video? (From the proposal; this plan leaves them out.)
- Should a successful update republish the review page to the same claude.ai URL automatically, or only when asked? (From the proposal; this plan opens the review page, as preview does, and does not republish on its own.)

## Resources

- `docs/prompts/proposal-simplify-video-update.md` — the converged proposal: decisions, workstreams, risks and the `check --words` output contract.
- `plugins/oncue/engine/src/timeline.ts` — `norm`, `lineStarts` and `buildTimeline`, the first-word-only comparison this plan extends.
- `plugins/oncue/skills/research/SKILL.md` — the stage table the update skill reuses.
