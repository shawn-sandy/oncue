---
type: proposal
intent: Add a one-word "update <video name or number>" flow to OnCue, with voice and beat updates each optional.
techniques: Long-context grounding, XML structure, Comparison tables, Positive framing, Output format
created: 2026-12-08
modified: 2026-12-08
status: converged
repo-name: oncue
generated-sha: a9e3e2ba8874890c3ab69ece65efe33258ee3517e669f79ba8d65b0aa9984da4
---

# Proposal: Simplify Video Update

> This is a proposal for review, not an execution plan. It carries the
> grounded research and the decisions already made; the final instruction
> below hands off to drafting an execution plan from it.

<tldr>
- OnCue has no update flow. Each stage skill works on its own, no skill turns "video 3" or a slug into a folder, and only `research` works out which stage a folder has reached (`skills/research/SKILL.md:14-25`).
- The engine compares the narration with the recording only by each beat's **first word** (`engine/src/timeline.ts:59-73`). A changed first word stops the render with an error. Any other narration change gets out of sync with the audio **without a warning**, and `check` never looks at the recording.
- Proposal: add a new `oncue:update` skill. The user says `update 03` or `update the pricing short`. The skill searches the whole workspace for that video, then asks one question: re-render only, redo the beats, redo the voice, or both. It hands each change to the skill that already does it, moves the old outputs into `previous/<date>/`, and renders again.
- Add `oncue check <short.json> --words words.json`. It compares every word of every `vo` line with the recording and names each beat that no longer matches, so the skill knows when the voice must be recorded again.
- Ship as OnCue 2.18.0.
</tldr>

<context>
The user wants to update an existing video without knowing the pipeline. They say "update" plus the video's name or number, and choose whether to redo the voice, the beats (screens), both, or neither.

What exists today:

- **Folder layout** (`skills/new-project/SKILL.md:14-30`, `skills/new-project/scripts/new-project.mjs`): `<workspace>/projects/<project>/videos/NNN-F-slug/`. `NNN` is three digits, one sequence per project. `F` is `s` (1080x1920) or `p` (1920x1080). Slugs are unique within a project (the script checks `n.slice(6)`). Each video folder holds `NOTES.md` (chosen take, credits spent, review page URL), `short.json`, `research.md`, `images/`, `voiceover.mp3`, `words.json`, unchosen `voiceover-takeN.mp3` and `words-takeN.json`, `deck.pptx`, `short.mp4` and `build/`. The project README has a `## Videos` table with a Status column that nothing updates automatically. There is no JSON index of videos.
- **Stage detection** exists only as prose in `skills/research/SKILL.md:14-25`: Idea, then Storyboard (`short.json`), then Voiced (any `voiceover*.mp3` or `words*.json`), then Rendered (`short.mp4` or `build/short.mp4`). In the Voiced stage, `vo` is locked unless the person accepts the cost of recording again.
- **"Safe after the voiceover" changes** are already spread across the skills: effects, threejs, visuals, theme and cover all change no `vo` (`skills/effects/SKILL.md:3,16`, `skills/visuals/SKILL.md:3,16`, `skills/storyboard/references/theme.md:14`, `skills/explainer-video/SKILL.md:16,18,43`). They need a new render, not a new recording.
- **What re-recording costs**: about 1,100 ElevenLabs credits per take, two takes by default, plus about 600 to transcribe (`skills/voiceover/SKILL.md:16`). A `vo` change after recording means recording again (`skills/voiceover/SKILL.md:14`, `skills/storyboard/SKILL.md:54`).
- **Engine**: `check` validates the spec and accepts no `--words` or `--audio` (`engine/src/cli.ts:5-15`). `stills` and `video` take `--words` and `--audio` together (`cli.ts:47-55`) and run `buildTimeline` (`timeline.ts:96-126`). That function throws "Line N ... not found" only when a beat's first word is missing, and gives a warning when a cue word is not heard.
- **Gates** in `skills/explainer-video/SKILL.md:40-47`: brief, then beats (render stills, show the review page, get approval before recording), then voice (two takes, pick one). The brief interview is skipped when resuming a folder whose brief was already confirmed (`references/interview.md:7`).

What happens today when narration changes after recording (verified in `timeline.ts:59-126`):

| Change to `vo` | Result |
| --- | --- |
| A beat's first word changed, or a beat added | Error at `stills`/`video`; beats after the missing one are not placed |
| Any other word changed | No warning. The screen and deck notes show the new text while the audio still says the old line |
| A cue word changed | Warning; that element is spaced evenly instead |
| Beats removed or reordered | No error. Leftover recorded words become part of the last beat; a reorder can split in the wrong place |

Approach: a new `oncue:update` skill, chosen over an update mode inside explainer-video, an engine `oncue update` command, and keeping the current approach.
</context>

<finding>
Every step an update needs already exists, as stage skills plus a stage table, but nothing ties them to a video's name, and the engine can't tell when narration has drifted from its recording. So "update" is a small router skill plus one full transcript check, not a new pipeline.
</finding>

<comparison>
| Dimension | New `oncue:update` skill (chosen) | Update mode in explainer-video | Engine `oncue update` command | Keep the current approach |
| --- | --- | --- | --- | --- |
| Starts from "update 03" | Yes, its own trigger | Weak: it competes with "make an explainer" triggers | Only as a shell command | No |
| Finds the folder by number or name | Yes | Yes | Yes | No |
| Voice update (ElevenLabs) | Hands off to the voiceover skill | Hands off to the voiceover skill | Not possible: the engine can't call the connector | Manual |
| Beats update with an approval gate | Hands off to storyboard and preview | Hands off, but the new-video interview gets in the way | Not possible: it can't ask | Manual |
| Catches narration drift | Uses the new `check --words` | Same | Same | No; drift is silent |
| New surface | 1 skill and 1 engine flag | About 1 section and 1 engine flag | 1 engine command and 1 flag | None |
</comparison>

<decisions>
Locked and resolved — treat these as settled; do not reopen them:
1. **Approach: a new `oncue:update` skill** (2026-12-08). Chosen over an update mode inside explainer-video, an engine `oncue update` command, and keeping the current approach. Reasons: "update 03" needs a trigger of its own, and voice and beat updates need the connector and approval gates that only a skill can run.

Settled before this draft:

2. **Pointing at a video means a name or number, not a path** (2026-12-08, objective refinement). A path still works as a fallback.
3. **Voice and beats are each optional** (2026-12-08, the objective).
4. **No new `short.json` field.** The skill reads the state that already exists (files beside `short.json`, plus `NOTES.md`), so the five-place contract change in `CLAUDE.md` does not apply.
5. **Version bump to 2.18.0.** This changes what the skills and engine do, per `CLAUDE.md` Versioning.

Resolved in the 2026-12-08 review:

6. **A bare `update 03` asks one menu question.** The choices are: re-render only, redo beats, redo voice, beats and voice. Words in the request skip the menu: `update 03 voice` means redo voice, `update 03 beats` means redo beats, and `update 03 re-render` means render only. Nobody spends credits on a guess. This feeds Workstream A, step 3.
7. **The video is found across the whole workspace.** The skill matches `NNN` or a slug substring in every `projects/*/videos/`. With one match it says the path and goes ahead. With several matches it lists them (project/folder) and asks. With none it lists the most recent videos. Numbers repeat across projects, so expect that question more often. This feeds Workstream A, step 1, and Risks.
8. **Narration drift is caught by a full transcript check.** `oncue check <short.json> --words words.json` compares every normalized word of every `vo` line with the transcript. No stored fingerprint is needed, and it works on videos made before this release. This feeds Workstream B.
9. **Old outputs are kept.** Before writing a new voiceover or render, the skill moves the old `voiceover.mp3`, `words.json`, unchosen takes, `short.mp4` and `deck.pptx` into `previous/<YYYY-MM-DD>/` inside the video folder. Paid takes are never lost. This feeds Workstream A, step 5.
</decisions>

<workstreams>
### A. `skills/update/SKILL.md` (new skill)

Trigger: "update 03", "update the pricing short", "update video 12 voice", "redo the beats on 004", "refresh my video". The description names the video-by-name-or-number pattern.

1. **Find the folder.** Find the workspace root (the folder holding `oncue-engine/` or `projects/`). Match the argument against every `projects/*/videos/*`: a number against `^\d{3}` (with padding, so `3` becomes `003`), or text against a slug substring. Apply decision 7 for zero, one or several matches. An absolute path or a folder holding `short.json` is used as given. Ad hoc folders made without new-project are reached that way.
2. **Read the state.** List the folder and `build/`, and apply the stage table from `skills/research/SKILL.md:18-23`. Read `NOTES.md` for the chosen take, voice and review page URL. Say the stage and the chosen take in the first line. If the folder is still at Idea or Storyboard, say there is nothing recorded to update and hand off to explainer-video to resume.
3. **Ask what to update** (decision 6), unless the request already named it. The menu says what each choice costs: re-render (minutes, no credits), beats (a review-page approval), voice (about 2,800 credits for two takes plus transcription).
4. **Run the chosen parts, in pipeline order.**
   - *Beats*: hand off to storyboard (or the storyboard-editor if the user wants the editor). Render silent stills, open the review page at the URL in `NOTES.md` (preview step 2), and get approval. This is the existing beat gate.
   - *After a beats change and before any render*: run `oncue check short.json --words words.json`. If beats differ and voice was not chosen, name the beats, give the re-record cost, and ask: record again, or undo those `vo` edits. Never render a video whose narration no longer matches its audio.
   - *Voice*: hand off to the voiceover skill (two takes, pick one, as today). Reuse the voice in `NOTES.md` unless the user asks for a new one.
5. **Archive** (decision 9). Do it just before the step that would overwrite each file, so a cancelled update moves nothing.
6. **Render.** Run `stills` with `--words`/`--audio`, open the review page, then `deck` (only if `deck.pptx` existed before) and `video` in the background. The steps are the same as animate-short.
7. **Record it.** In `NOTES.md`, update the chosen take, add the credits spent, and add a dated `## Updates` line saying what changed. Set the video's Status cell in the project README to `Updated YYYY-MM-DD`.

### B. Engine: `check --words`

- `engine/src/cli.ts`: `check` accepts an optional `--words` (no `--audio` needed, since this compares text only).
- `engine/src/timeline.ts`: add a new exported `narrationDiff(spec, words)`. It normalizes words the same way as `norm()`, aligns each `vo` line in order against the transcript, and returns one entry per beat that differs (`beat N: "<said>" vs "<written>"`). It also reports extra recorded words after the last beat, which covers the "beat removed" case that is silent today.
- Output: the existing `check` lines, then one `narration:` line per differing beat. The exit status is non-zero when any beat differs, so the skill can branch on it.
- Tests in `engine/test/` for each case: an exact match, a middle word changed, a first word changed, a beat removed, beats reordered, and a number written as a word versus a digit (see Risks).
- `npm run build`, then commit `dist/`.

### C. Docs, routing and version

- `skills/explainer-video/SKILL.md`: add a stage-table row, "Update an existing video, [update](../update/SKILL.md)".
- `skills/research/SKILL.md:88`, `skills/voiceover/SKILL.md:14` and `skills/storyboard/SKILL.md:54`: point "means recording again" at `check --words` as the way to confirm it.
- `README.md`: add the skill list entry, the `check --words` usage, and a `### 2.18.0` changelog entry.
- `plugins/oncue/.claude-plugin/plugin.json`: change the version to `2.18.0`.
</workstreams>

<risks>
- **Workspace-wide number collisions.** `003` exists in every project that has three videos. Decision 7 accepts more "which one?" questions. Mitigation: list the matches as `project/NNN-F-slug - label` from the README table, so the choice takes one tap.
- **False drift from transcription.** The speech-to-text transcript may write "2" where the narration says "two", or "OnCue" as "on cue". A strict diff would then ask the user to re-record for nothing. Mitigation: normalize numbers and case, ignore punctuation, and allow a small per-beat tolerance. If drift still appears, the message says "transcript differs", not "you must re-record".
- **Credits.** Voice is the only update that costs money. The menu states the cost, voice is never chosen by default, and the check-then-ask step stops a beats edit from turning into a re-record unnoticed.
- **Deck-to-video folders** (`source-manifest.json`, `narration --approved`) have a different pipeline. Leave them out of scope, see Open questions.
- **Overlap with explainer-video's resume path.** Both can open an existing folder. Keep the line clear: explainer-video finishes a video that has not been rendered, and update changes a video that has been voiced or rendered.
</risks>

<open-questions>
Decisions still owned by the human — surface them, do not answer them:
- Should `update` also handle videos made with deck-to-video (re-narrate one slide)? Or should it hand those off to deck-to-video?
- Should a successful update also republish the review page to the same claude.ai URL automatically, or only when asked?
</open-questions>

<roadmap>
| Phase | Work | Size | Depends on |
| --- | --- | --- | --- |
| 1 | Engine `narrationDiff` and `check --words`, tests, `dist/` rebuild | S | - |
| 2 | `skills/update/SKILL.md`: find the folder, read state, menu, hand-offs, archive, render, record | M | 1 |
| 3 | Routing and doc edits in explainer-video, research, voiceover and storyboard; README; bump to 2.18.0 | S | 2 |
| 4 | End to end on `engine/examples/sample` set up as a numbered video: re-render only, beats-only with a `vo` edit (check must flag it), voice only (with supplied audio) | S | 3 |
</roadmap>

<appendices>
Appendix A: Request to action

| User says | Menu? | Runs | Credits |
| --- | --- | --- | --- |
| `update 03` | Yes | The chosen choice | Only if voice is picked |
| `update 03 re-render` | No | archive, stills, deck, video | 0 |
| `update the pricing short beats` | No | storyboard, approval, `check --words`, then (if differs) ask, archive, render | 0, or a re-record if accepted |
| `update 12 voice` | No | archive takes, voiceover (two takes), stills, deck, video | ~2,800 |
| `update 03 beats and voice` | No | storyboard, approval, voiceover, archive, render | ~2,800 |

Appendix B: Finding a video

| Input | Rule | One match | Several matches | None |
| --- | --- | --- | --- | --- |
| `3`, `03`, `003` | Pad to 3 digits; match `^003-[sp]-` in every `projects/*/videos/` | Go ahead, saying the path | List project/folder and label, ask | List the 5 most recent videos |
| `pricing short` | Slug substring after `NNN-F-`, case-insensitive, spaces turned to `-` | Go ahead | List and ask | Same |
| A path | A folder holding `short.json` | Go ahead | - | Say no `short.json` was found there |

Appendix C: `check --words` output contract

```
$ node dist/cli.js check short.json --words words.json
format 1080x1920, 7 beats, ~52s
narration: beat 3 differs: said "saves an hour a day" / written "saves two hours a day"
narration: 4 recorded words after the last beat (a beat removed?)
```

Exit status 0 when every beat matches, and non-zero when any `narration:` line printed.
</appendices>

Author an execution plan that delivers Workstreams A, B and C in roadmap order, then the phase 4 end-to-end check. Draft real, actionable steps naming the files each one touches; do not restate the headings above as steps. Treat the locked decisions as settled inputs. Write the regression tests for `check --words` before the `narrationDiff` code. Carry the open questions into the plan's unresolved-questions section rather than answering them.
