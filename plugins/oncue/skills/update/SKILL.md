---
name: update
description: Update an OnCue video that is already voiced or rendered, a vertical Short or a 16:9 YouTube video, found by its number or name across every project. Re-render it, redo its beats, redo its voice, or both, keeping the old outputs and never rendering narration that no longer matches its recording. Use when the user says "update 03", "update the pricing short", "update video 12 voice", "redo the beats on 004", or wants to refresh or change a finished video.
compatibility: 'Read and write access to the workspace. Node.js 22+ and the bundled engine for the narration check and renders; Playwright Chromium for stills and video; ffmpeg and ffprobe for the video. A voice update needs the free voice, the ElevenLabs creative tools or supplied audio with matching timestamps.'
argument-hint: '<video number or name> [re-render|beats|voice]'
---

# Update

Without file access, say which video the request names and what the update would run, in order, with its cost, and stop. Do not claim to have found a folder, moved files, checked narration or rendered anything.

Change a video that has been voiced or rendered, named the way people name it: "update 03", "update the pricing short". Every step already exists as a stage skill; this one finds the folder, asks what to redo, runs those skills in pipeline order, keeps the old outputs and renders again. A video that has not been voiced yet is not an update: [explainer-video](../explainer-video/SKILL.md) finishes it.

## 1. Find the video

The workspace root is the folder holding `oncue-engine/` or `projects/`: the working folder or the nearest folder above it with one. Videos live in `projects/<project>/videos/NNN-F-slug/` ([new-project](../new-project/SKILL.md) layout).

| Request names | Match | One match | Several | None |
| --- | --- | --- | --- | --- |
| A number: `3`, `03`, `003` | Pad to three digits and match `^003-[sp]-` in every `projects/*/videos/` | Go ahead, saying the path | List each as `project/NNN-F-slug - status` (the Status cell of its row in the project README) and ask which | List the five most recently changed videos the same way and ask |
| Words: `pricing short` | Case-insensitive substring of the slug after `NNN-F-`, spaces turned to `-`, in every `projects/*/videos/` | Go ahead | List and ask | Same |
| A path, or a folder holding `short.json` | Use it as given; ad hoc folders made without new-project are reached this way | Go ahead | - | Say no `short.json` was found there |

Numbers repeat across projects, so expect to ask. Never pick one of several matches yourself.

## 2. Read the state

List the folder and its `build/`, and find the stage with the stage table in [research](../research/SKILL.md) section 1: Idea, Storyboard, Voiced (any `voiceover*.mp3` or `words*.json`) or Rendered (`short.mp4` or `build/short.mp4`). Read `NOTES.md` for the voice and model, the chosen take and the review page URL. Say the video, its stage and its chosen take in your first line. When the folder holds only unchosen takes (`voiceover-take1.mp3`, `words-take1.json` and so on) and `NOTES.md` names no chosen one, ask which take to use before anything else, and use that take's audio and transcript for the narration check and the render.

At Idea or Storyboard there is nothing recorded to update: say so and hand off to [explainer-video](../explainer-video/SKILL.md) to resume it. Folders made by [deck-to-video](../deck-to-video/SKILL.md) (they hold `source-manifest.json`) follow that skill instead; say so and hand off.

Set up the engine as in [explainer-video](../explainer-video/SKILL.md) and run engine commands from that writable copy (the workspace's `oncue-engine/` when there is one).

## 3. Ask what to update

When the request already says `re-render`, `beats`, `voice`, or beats and voice, skip the question. Otherwise ask once, with the cost of each choice:

| Choice | Runs | Cost |
| --- | --- | --- |
| Re-render only | Narration check, archive, stills, deck, video | Minutes of rendering, no credits |
| Beats | Storyboard changes, review page approval, narration check, then render | No credits, unless a `vo` change needs a new recording and the person accepts it |
| Voice | Voiceover, then render | Kokoro: free, one take. ElevenLabs: about 2,800 credits, about 1,100 a take for two takes, plus transcription |
| Beats and voice | Beats, then voice, then render | The same as Voice |

Never choose voice by default, and never spend credits on a guess.

## 4. Run the chosen parts in pipeline order

1. **Beats.** Hand off to [storyboard](../storyboard/SKILL.md), or [storyboard-editor](../storyboard-editor/SKILL.md) when the person wants the editor. For the pictures of an illustrated video ("redo the pictures", "reshoot beat 4"), hand off to [illustrate](../illustrate/SKILL.md) instead: it changes no `vo`, so the narration check passes unchanged. Render silent stills and open the review page by step 2 of [preview](../preview/SKILL.md), republishing to the review URL in `NOTES.md` when there is one, and get the person's approval before going on. This is the existing beat gate.
2. **Narration check.** Before every render, whatever was chosen, and after any beats change, compare the narration with the recording:

   ```bash
   node dist/cli.js check <folder>/short.json --words <folder>/words.json
   ```

   Use the transcript `NOTES.md` names when it is not `words.json`. Each `narration: beat N differs: said "…" / written "…"` line names a beat whose `vo` no longer matches what was recorded; `narration: recorded but in no beat, between beats N and M: "…"` (or `after the last beat`) quotes recorded words the script no longer has there: words cut from the end of beat N or the start of beat M, or a beat removed or moved. It exits 1 when any `narration:` line printed and 0 when every beat matches. Small transcription differences are allowed: numbers, percentages and prices spelled out or in digits, "OnCue" heard as "on cue", and one near-identical word ("plans" for "plan") in a beat of eight or more words. When it exits 1 and voice was not chosen, name those beats (both beats for a `between beats` line), say the transcript differs and what recording again costs, and ask: record again, or undo those `vo` edits. Never render a video whose narration no longer matches its audio. When they choose to undo, restore those lines and run the check again until it exits 0.
   When the video folder has a `motion/` folder, run `node <skills>/motion/scripts/motion.mjs check <folder> --engine <workspace's oncue-engine folder>` too, after any new recording and before every render, with `--words` and `--audio` for a take under another name. Name each motion scene that no longer matches and remake it with the [motion](../motion/SKILL.md) skill before rendering.
3. **Voice.** Hand off to [voiceover](../voiceover/SKILL.md), as for a new video (ElevenLabs makes two takes, pick one). Reuse the saved voice (`voice.use`, and the voice and model in `NOTES.md`) unless the person asks for a new one. Archive (section 5) before saving the new takes.

## 5. Archive before overwriting

Move each old output into `previous/<YYYY-MM-DD>/` inside the video folder just before the step that would overwrite it, never earlier, so a cancelled update moves nothing:

- Before saving a new voiceover: `voiceover.mp3`, `words.json`, and every unchosen `voiceover-take*.mp3` and `words-take*.json`.
- Before writing a new deck: `deck.pptx`, and `build/deck.pptx` where the engine wrote it without `--out`.
- Before writing a new video: `short.mp4`, and `build/short.mp4` where the engine wrote it without `--out`.

Move, never delete: paid takes are never lost. When `previous/<YYYY-MM-DD>/` already holds a file of the same name from an earlier update that day, add a suffix (`-2`) rather than overwrite it.

## 6. Render

As [animate-short](../animate-short/SKILL.md) does, with the chosen take:

1. `stills` with `--words` and `--audio`, then open the review page by step 2 of [preview](../preview/SKILL.md), at the same URL when it was published. Pass on any `warning:` lines.
2. `deck --out <folder>/deck.pptx`, only when a `deck.pptx` existed before this update.
3. `video --out <folder>/short.mp4` in the background, reporting progress at milestones; then verify and save it as animate-short step 4 does. Before step 1, for a series episode whose guide uses the faint cover background but whose `short.json` has no `theme.wash` (episodes made before the engine drew it), set `theme.wash` from the guide as section 4 of the [series](../series/SKILL.md) skill says, and tell the person; otherwise the re-render drops the background.

## 7. Record the update

- In `NOTES.md`: update the chosen take and voice when they changed, add the credits spent to the running total, and add a dated line under `## Updates` (make the heading when it is missing), such as `- 2026-12-08: beats 3 and 5 reworded, voice re-recorded (take 2), re-rendered; 2,800 credits`.
- In the project README's `## Videos` table, set this video's Status cell to `Updated YYYY-MM-DD`.

End with what changed, where the old outputs went, the credits spent, and the new video's path.
