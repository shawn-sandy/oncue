---
created: 2026-12-20
brief: 2026-12-20-motion-skills-evaluation-brief.md
decision: no-go
---

# Proposal: iart-ai/motion-skills for OnCue

**Superseded by** [iart-skills/motion-recheck.md](iart-skills/motion-recheck.md), which re-judges these 10 skills
against the corrected premise. The verdict below is kept as the record of the first evaluation.

**Decision: no-go on an integration blueprint.** The skills' good advice is already something OnCue's engine
can do from `short.json` alone, and the skills that bring something new conflict with OnCue's look or a
project's design system. Two rules are worth copying into OnCue's own skill prose instead (see the end).

## What was tested

- **Repo:** `iart-ai/motion-skills`, commit `eaa73411fc299ef205c89ada88f0d74f018378d1` (2026-12-08), cloned
  into a scratch folder. Not installed as a Claude Code plugin or skill. The repo's `skills/` folder is a
  daily copy of 10 skills from 19 separate pack repos.
- **Video:** Serve513 `006-s-december-12-by-the-numbers` (finished: voiceover, `words.json`, render), copied
  with its `DESIGN.md` into the scratch folder. Rendered with the media workspace engine, read-only.
- **Skills run:** `animation-principles` with `motion-art-direction` (one motion pass), `chart-animation`
  (beat 4, the bar chart), and `lower-thirds` (its own render script). Each was followed as an agent would,
  and limited to what `short.json` can express.
- **Skills read only:** the other six (`explainer-video`, `animated-infographic`, `repo-launch-video`,
  `talking-head-b-roll`, `remotion-video`, `javascript-animation`), each `SKILL.md` in full.
- **Isolation:** afterwards `git status` was clean in the media workspace and its engine. No iArt entry in
  `~/.claude/plugins` or `~/.claude/skills`.

## Results

| Skill                                       | What it changed                                                                                                                                                   | Better?                                                                                                                     | Conflicts with the design system                                                                                                                                                                            |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| animation-principles + motion-art-direction | 80-dot and 50/30-dot grids fade in one dot at a time (8 ms apart), not as one block; `pop` (overshoot) swapped for `fade`; every `data-dur` set to one 0.4 s unit | Yes, a little. The grid reads as being counted, and the 3D-tipped block in the original (a trapezoid mid-entrance) is gone. | None in the advice. My variant left beat 1's empty panel on screen before "eighty": a craft slip that a second pass would fix.                                                                              |
| chart-animation                             | Beat 4 kicker removed, bars about 3x thicker, labels larger, so the chart fills the frame                                                                         | Mixed. Bars are bolder, but the data caveat ("One order can ask for several services") was pushed off the bottom edge.      | Yes: it bans progress bars (OnCue always draws one, and has no option to hide it); it pushes count-up numbers (Serve513: "no celebratory counters"); a count-up cannot be expressed in `short.json` at all. |
| lower-thirds                                | A Serve513 name strap (navy panel, sky tab) rendered to WebM with a real alpha channel                                                                            | Clean build-in, nothing clipped. But it is a 16:9 overlay for camera footage; OnCue Shorts have no footage to lay it over.  | Yes: its `--check` gate fails any font not loaded from Google Fonts. Serve513 requires the system sans stack, and the check failed for both Helvetica Neue and Arial.                                       |

Samples: `2026-12-20-motion-skills-evaluation/` holds the frame strips (`beat1-compare.png`,
`beat2-compare.png`, `beat4-compare.png`: top row before, bottom row after) and the lower-third stills. The
three full renders and 12 s clips are in the scratch folder only and are not committed.

### The other six skills (read, not run)

Each `SKILL.md` was read in full, but none was run against a video.

| Skill                | What it is                                                                                             | Fit for OnCue                                                                                                     | Conflicts or requirements                                                                                                                                                                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| explainer-video      | A whole 30–90 s pipeline: script, storyboard, Remotion build, narration, burned-in captions            | Duplicates OnCue's `explainer-video`, `story`, `storyboard` and `voiceover` skills, on a second engine            | Bans progress bars and chapter labels (OnCue draws both); burns in captions where OnCue leaves room for the platform's own. Its story arc (problem, stakes, solution, how, payoff) and "one analogy" rule are already covered by OnCue's `story` skill.             |
| animated-infographic | Icon, key-number and connector reveals in Remotion                                                     | The closest match to OnCue's `html` beats, but every example is Remotion code                                     | Icons enter with a spring overshoot and numbers count up: the same two Serve513 conflicts as above. It staggers siblings 6–10 frames (0.2–0.33 s at 30 fps), several times the 20–40 ms `animation-principles` gives for a grid, so the repo disagrees with itself. |
| repo-launch-video    | A 15–30 s launch film from a repo's README, with every on-screen string traced to a file in `facts.md` | Overlaps OnCue's `codecast` and `research`. The `facts.md` rule is good, and `research.md` already holds sources. | Builds in Remotion when no engine is set up; bans progress bars and step numbers.                                                                                                                                                                                   |
| talking-head-b-roll  | Graphics laid over a person's recorded video, timed to their words                                     | Wrong shape: OnCue has no camera footage.                                                                         | Needs whisper.cpp or an `ELEVENLABS_API_KEY` to transcribe, and Google Fonts over the network, like `lower-thirds`.                                                                                                                                                 |
| remotion-video       | Remotion basics: compositions, `interpolate`, `spring`, rendering                                      | A second engine. OnCue already renders HTML frame by frame in its own browser capture.                            | Bans progress bars. The skill does not mention Remotion's company licence; only the local studio's README does.                                                                                                                                                     |
| javascript-animation | A whole film drawn on a canvas in one HTML file, with its own render script                            | A second engine, aimed at illustrated story films. OnCue's `illustrate` skill covers pictures.                    | Bans progress bars. Points to a `soundtrack` skill that is not in this repo.                                                                                                                                                                                        |

## Why no-go

1. **No integration is needed for the part that helped.** The engine already eases entrances out
   (`easeOut`, cubic) and draws in-out, and every element takes `data-delay` and `data-dur`. The motion pass
   was a 28-line script that edits `short.json`, not a new capability.
2. **The parts that need integration fight OnCue's look.** Count-ups, a hidden progress bar, overshoot
   "personalities" and Google-Fonts-only type are each against OnCue's defaults or a project's `DESIGN.md`.
   Overriding a per-project design system is the brief's own red line.
3. **Wrong shape for the rest.** `lower-thirds` and `talking-head-b-roll` make graphics for camera
   footage. `explainer-video`, `animated-infographic`, `repo-launch-video` and `remotion-video` build in
   Remotion, and `javascript-animation` in its own canvas page, so each is a second engine beside OnCue's
   (checked in each `SKILL.md`). Five of the ten skills also ban the progress bar OnCue always draws.

## Licence, plans and keys

- **Licence:** MIT, confirmed in `LICENSE` (Copyright 2026 iart.ai). The local studio's README adds that
  its films render with Remotion (free for individuals and small companies; larger companies need a
  company licence) and GSAP, each under its own licence.
- **Paid or keyed paths:** the hosted MCP server (Pro, Ultra and Max plans, an API key from the iArt app);
  the iArt web app the README's gallery links to; the local studio's optional `ELEVENLABS_API_KEY`
  (narration) and `GEMINI_API_KEY` (pictures). The studio's `IART_TOKEN` is a local token between the
  studio and its agent on 127.0.0.1, not an account.
- **Tried skills:** all four ran with no account or key. `lower-thirds` needs `playwright-core`, Chrome
  or Chromium and ffmpeg, and its template fetches its font from Google Fonts over the network.
- **Untried skills:** `talking-head-b-roll` needs whisper.cpp or an `ELEVENLABS_API_KEY` to transcribe.
  The Remotion-based ones need `npx remotion`, which Remotion licenses separately. None of the six asks
  for an iArt plan.
- **Funnel:** the README names `iart.ai` 24 times, in links with tracking parameters. The skill files themselves
  carry no iArt links.

## What to take instead (needs its own approval)

A small brief, not a blueprint: add two rules to OnCue's `effects` skill.

- Stagger a dense grid of like items with `data-delay`, about 10–40 ms apart, the whole reveal under about
  0.8 s, instead of one `pop` on the container.
- No `pop` (overshoot) on serious or financial data; use `fade` or `up`.

Integration risk if this is reopened later: the skills are synced daily from 19 pack repos, so a pinned
copy drifts quickly, and any adopted skill needs a design-system check of its own.
