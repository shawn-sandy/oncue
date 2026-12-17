---
name: codecast
description: Turn code into an OnCue explainer, a vertical Short or a 16:9 YouTube video, with the code typing itself out on screen. Reads a pull request with the GitHub CLI (its description, diff, review threads and the commits that answered them), boils it down to the few changes that matter in code-digest.json with bots left out, reviewers as initials only and secrets masked and flagged, then writes the story in the code walkthrough shape and storyboards each change as a code beat whose removed lines fold away and added lines type in. Use when the user wants a video of a pull request, a PR explainer, a code change explainer or a changelog Short, such as "make a video of PR 42", "explain this pull request as a Short" or "codecast this change".
compatibility: 'Node.js 22+ and the GitHub CLI (gh) signed in with read access to the repository; the bundled engine with Playwright Chromium for stills and video, and ffmpeg and ffprobe for the MP4. A chat session or a selection of code as the source is planned, not built yet.'
argument-hint: '[pull request URL, owner/repo#number or number] [walkthrough]'
---

# Codecast

Make a video of a code change. Codecast reads the code; the story, storyboard, voiceover and render are OnCue's usual skills. Its signature look is the `code` beat: an editor card where the removed lines are struck through and fold away, and the new lines type themselves in over them, character by character.

Sources: a **pull request** today. A chat session, a selection of code and a whole repository are planned sources that will write the same `code-digest.json`; when someone asks for one of those, say it is not built yet and offer the pull request route.

## The rules this skill keeps

- **Initials only.** Reviewers and the author appear as initials only, never a name or a face, a login or an avatar, on screen, in the narration and in the story. The digest already stores only initials.
- **Secrets never reach the screen, and get flagged.** The digest script masks anything that looks like a private key, token, password or credentialed URL and lists each one in `secrets`. When that list is not empty, tell the developer before anything else, naming each file and line and the kind of secret, and say plainly that a secret in a repository is a problem to fix: remove it and rotate it. Never show, read out or describe the masked value.
- **No bots.** Bot reviews and comments (CodeRabbit, Dependabot, CI) are left out of the digest; never bring them back as plot points.
- **One change per beat.** Five to eight short lines on screen; a bigger change is two beats.
- **Only what the pull request says.** Every claim comes from the digest and the files beside it.

## 1. Make the video's folder

Create or reuse the video's numbered folder with the new-project skill (`../new-project/SKILL.md`); everything below lives in it, beside `short.json`. Every file of this video stays in that project folder.

## 2. Read the pull request

```bash
node <skills>/codecast/scripts/digest.mjs pr <url | owner/repo#number | number> --folder <video folder> [--repo owner/repo] [--max 5]
```

It saves `pr.json`, `pr.diff` and `review.json` (so nothing is fetched twice), then writes `code-digest.json` and prints a one-line summary, the files it skipped (lock files, generated, minified, snapshots) and any secrets. When `gh` is missing or not signed in, it says how to fix that; pass the message on and stop. To rebuild the digest from the saved files (after changing `--max` or `--lines`), run the same script with `digest --folder <video folder>`.

`code-digest.json` holds:

| Field | What it is |
| --- | --- |
| `source` | Repository, number, URL, title, the author's initials, the base branch, state |
| `why` | The pull request's description, masked |
| `changes[]` | The `--max` changes that matter most (review discussion counts most, then size; tests count less), in diff order. Each has `file`, `lang`, the line range, `code` (lines with `op` and `n`, ready for a code beat), `truncated`, `longLines` (lines over about 42 characters) and `threads` (review comments on it, as initials and text) |
| `discussion` | Other human review comments, as initials and text |
| `followUps` | Commits made after the first human review: how the code answered it |
| `checks` | Check results by outcome |
| `skipped`, `secrets` | What was left out and why; the secrets found, by file, line and kind |

## 3. Pick what the video shows

Read the digest and choose the three to five moments the video needs: usually the main change, the one with a real review thread, and the answer to it. Read `pr.diff` around a change when its snippet is not enough to tell why it changed. Tell the person which changes you picked and which you left out, in a short list, before writing the story.

## 4. Write the story

Use the story skill (`../story/SKILL.md`) with the code walkthrough shape (`../story/references/shapes/code-walkthrough.md`) and purpose `inform` (or `document` when the person wants a record), following its interview, approval and review steps. The digest is the story's only source of facts. Walkthrough is the shape for code today; when the person asks for a how-to or tutorial of a change, use the walkthrough, say so, and shape its hook as "how to" in their words.

## 5. Storyboard the code beats

Use the storyboard skill (`../storyboard/SKILL.md`). Each change and each review moment becomes a `code` beat (spec reference: `../storyboard/references/spec.md`, Scene kinds) built from the digest:

- `file` from the change; `code` from its `code` lines, keeping `op` and `n`. The old lines marked `"del"` fold away and the new lines marked `"add"` type in, so one beat shows the before and the after.
- Keep each line within about 42 characters for a portrait Short (48 in 16:9): when `longLines` is above 0, break a long line where the language allows, or shorten an argument list with `…`. Never change what the code does, and keep the real line numbers on lines you keep.
- `codeCue` on the narration's word that starts the change; `focus: true` on the line the narration is about, with `focusCue` on its word.
- A review thread on the change becomes `review`: the commenter's `initials` from the digest, the comment paraphrased in one short line (about 80 characters) as `text`, and `line` its line number. One thread per beat.
- Give the beat enough narration after `codeCue` for the typing: about 0.03 seconds a character, at most 4 seconds.
- The narration says why a line changed; it never reads the code aloud.

## 6. Voice, render and deliver

From here it is an ordinary OnCue video: the voiceover (`../voiceover/SKILL.md`), stills to review (`../preview/SKILL.md`) and the render (`../animate-short/SKILL.md`), or the whole run through `../explainer-video/SKILL.md`. Look at the code beats' stills before the render: every line readable, nothing cut with an ellipsis that matters, the review badge on the right line.

End with the video, the changes it shows, anything secret the digest flagged (again, if there was any), and one next step.
