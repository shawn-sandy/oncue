---
session-id: "543f057c-ae58-47a7-a64a-abcf372f4459"
date: 2026-12-09
type: session-export
eng-artifact-url: https://claude.ai/artifact/HRmVnrB4xx5GUnpsyhFL9x
title: "OnCue 2.21.0: story approval continues to the script, plus six workflow fixes"
---

## At a glance

stats: 2 commits | 13 files | 7 decisions | 6 open items

Approving a story now flows into the storyboard in the same turn, and `explainer-video` takes its brief from an approved `story.md`. A review of a real story-to-video session produced six more fixes: a font preflight in the engine's `check`, one-take voiceover, word timestamps reused instead of re-transcribed, a broader download-host note, a `story.md` fallback for the approval record, and one combined lock-and-record ask. The beat review page is now opened for the person, not only linked. PR [shawn-sandy/oncue#85](https://github.com/shawn-sandy/oncue/pull/85), version 2.21.0.

## Architecture and code paths

The skills are prose the model reads at runtime; only one change touches the engine.

- **Story to script handoff:** `skills/story/SKILL.md` section 7 (Approve) now falls through to section 8 (Hand off) in the same turn. Section 8 starts `skills/storyboard/SKILL.md`, which reads `story.md` in step 1 and keeps the Logline, turn and ask.
- **Brief from an approved story:** `skills/explainer-video/SKILL.md` order-of-work step 1 fills `references/interview.md`'s topics from `story.md` (purpose, tone, `target_seconds`, `format`, logline, ask) and asks only for gaps.
- **Beat page opened:** `skills/preview/SKILL.md` step 2 opens the page after any route succeeds (`mcp__ccd_view__show_pane` with pane "preview", else the system browser); `skills/storyboard/SKILL.md` step 4 says opening is part of showing.
- **Lock and record in one ask:** `skills/storyboard/SKILL.md` step 5.
- **Voiceover:** `skills/voiceover/SKILL.md` step 2 (`generations_count` 1 by default), step 3 (reuse generation word timestamps), step 4 (download hosts, host fetch tool when `curl` is unavailable).
- **Engine font preflight:** `fontWarnings(fonts, engineRoot)` in `engine/src/scenes.ts` checks that `node_modules/@fontsource/<pkg>/files/<pkg>-latin-<w>-normal.woff2` exists for the sans weights 400/600/700/800 and mono weights 400/600. `writeScenes` and `fontWarnings` now share the `SANS_WEIGHTS` and `MONO_WEIGHTS` constants, so the check cannot drift from what the renderer needs. `check` in `engine/src/cli.ts` prints these next to the contrast and split warnings and still exits 0.

```
fontWarnings(spec.brand.fonts, ENGINE)  ->  warning: brand.fonts.mono "dm-mono" has no 600 weight ...
```

Read first: `scenes.ts` lines around `SANS_WEIGHTS`, then `story/SKILL.md` sections 7 and 8.

## Decisions

- **Auto-continue after approval, with an opt-out.** The reviewed session made the user paste the script prompt after approving. Section 7 now continues unless the person said "approve only" or stop. The script still gets its own beat approval, so the team's approval of the arc is never taken as approval of the words.
- **Font problems are warnings, not errors.** Deck builds only need `deckFonts`, not the `@fontsource` files, so a hard failure in `check` would block valid work. Stills already fail hard later; the warning moves the message earlier.
- **Share the weight lists between `writeScenes` and `fontWarnings`.** A second list would silently go stale when a weight is added.
- **Default to one voiceover take.** The reviewed run generated two (1,636 credits) and used take 1. The person can still ask to choose; the credit cost is stated before the call.
- **Reuse generation word timestamps; transcribe only when absent.** The reviewed run did this by hand and saved about 600 credits per take. The existing timing check (`stills --words`) is the proof they match the script.
- **Name the real audio host and allow the host's fetch tool when `curl` is unavailable.** The reviewed run needed a subagent workaround because the documented host differed from `elevenlabsusercontent.com`. The rule against bypassing a refused download is unchanged.
- **Approval is recorded in `story.md` when there is no `NOTES.md`.** The reviewed folder was hand-made and had none.
- **One merged changelog entry, 2.21.0.** The earlier 2.20.1 commit was unreleased on the same branch, so its entry was renamed rather than shipped as a separate release.

## Tradeoffs and rejected options

- **Asking "script it now?" after approval (rejected).** It keeps a gate but costs a round trip every time; the beat approval already protects the words. Revisit if people approve stories by habit and are surprised by a script appearing.
- **Making missing fonts an error in `check` (rejected).** Cleaner signal, but breaks deck-only and research flows. Would need a flag to scope it.
- **Auto-installing the missing `@fontsource` package (rejected).** Fixes it silently but runs `npm install` from a validator, and the sandbox may block it; the warning prints the exact command instead.
- **Opening the preview through a host-specific tool.** `mcp__ccd_view__show_pane` exists only in the Claude desktop app; other hosts fall back to the system browser. Wording is conditional on the tool being present.
- **Letting the host fetch tool replace `curl`.** This slightly widens the download guidance. A reviewer may read it as loosening the "do not bypass a refusal" rule; the refusal rule is kept verbatim.

## Learnings

- `sed -i` without a backup suffix fails on macOS (BSD sed); the first test edit failed silently into a usage error, so the test was patched with Python instead.
- `themed(theme, brand)` in `engine/test/theme.test.mjs` replaces `brand.fonts` wholesale: the font test must spread `sample.brand.fonts` or `mono` goes missing and the assertion tests the wrong warning.
- `npm run build` in a fresh engine copy fails on `playwright` types (an optional peer) but still emits `dist/`. The `dist` diff contained only this change, which is how that was confirmed.
- The reviewed session's tool calls appear in the transcript without arguments, so some of its gaps were inferred from replies and then checked against the skill text.
- Abandoned: none that left code behind.

## Tests and verification

- **Added:** `check warns before stills when a brand font or weight is missing` in `engine/test/theme.test.mjs` (a nonexistent font package asserts the warning and the `npm install` fix; the sample spec asserts no `brand.fonts` warning).
- **Ran:** `npm run validate` (36 pass), engine `npm test` (332 pass, 0 fail, 66 skipped), `tsc --noEmit` (only the missing-Playwright errors).
- **Not tested:** the 66 browser tests (Playwright not installed here), `npm run example:deck` and `example:stills` (CLAUDE.md asks for these after engine changes), and every skill change in a live story-to-video run. The weight-missing branch of `fontWarnings` (package installed, weight absent) has no test; only the package-missing branch does.

## Review follow-ups and tech debt

- CodeRabbit and Codex reviews on PR #85 were still running at the last event; no findings yet.
- Run `example:deck` and `example:stills` where Playwright is installed before merging.
- Add a test for the missing-weight branch of `fontWarnings`.
- `fontWarnings` only checks the `latin` subset file name, matching `fontFile`; a font installed without that subset warns as missing weight.
- The 002 Short's spec reportedly uses DM Mono, which has no 600 weight; it will now warn on `check`, and is not changed here.
- The skill prose has no automated check; the repo's `story-draft` eval covers only the story draft.

## Files touched

**Engine**
- `plugins/oncue/engine/src/scenes.ts`: `fontWarnings`, shared weight constants.
- `plugins/oncue/engine/src/cli.ts`: `check` prints font warnings.
- `plugins/oncue/engine/dist/cli.js`, `dist/scenes.js`: rebuilt, committed per CLAUDE.md.
- `plugins/oncue/engine/test/theme.test.mjs`: new font-warning test.

**Skills**
- `skills/story/SKILL.md`: approval continues to the script; `story.md` fallback record.
- `skills/explainer-video/SKILL.md`: brief from an approved story; one-take wording; hosts; page opened.
- `skills/storyboard/SKILL.md`: page opened; lock and record in one ask.
- `skills/preview/SKILL.md`: open the page where the person sees it.
- `skills/voiceover/SKILL.md`: one take, reuse timestamps, download guidance.
- `skills/setup/SKILL.md`: second audio host named.

**Release**
- `plugins/oncue/.claude-plugin/plugin.json`: 2.21.0.
- `README.md`: changelog entry 2.21.0.
