---
name: critique
description: Review a finished OnCue video, a vertical Short or a 16:9 YouTube video, and give the person a checklist of findings with recommended fixes. Judges the story against its story.md and its facts, whether each beat's picture matches its line, the music and the sound effects, the sound from free local measurements only. Each finding has what is wrong, why it matters, severity, timestamp, a suggested fix and a redo line to paste. Saves critique.md beside short.json and a private page, changes nothing in the video and makes no paid call. The director skill runs it after every render; otherwise only when asked, such as "critique this video", "review the render", "what should I fix in 008" or "give me notes on this Short".
compatibility: 'Node.js 22+ and ffmpeg with ffprobe for the bundled measure script. Reads images to see the beat frames. An HTML publishing tool (optional) for the private page; without one it keeps critique.md only.'
argument-hint: '[video folder]'
---

# Critique

A second look at a finished video, written as a checklist the person can act on. It finds what is wrong, says why it matters and how to fix it, and gives each fix a line the person can paste. It fixes nothing until the person chooses.

It runs in two ways only:

- **After a director run.** The [director](../director/SKILL.md) skill runs it after the final render, before showing the person the result.
- **When asked.** For a video made any other way, run it only when the person asks for a critique, review or notes on a rendered video. A finished render is not a request. Never start it unasked.

Without file access, say what the critique would check and stop. Do not claim a finding you could not see.

## Rules

- **It changes nothing.** It reads the video's files and writes only `critique.md`, its private page and `build/critique/`. No edit to `short.json`, the story, the audio or the render until the person chooses a fix.
- **It costs nothing.** No paid call of any kind: no transcription, no generation, no listening service. Music and sound effects are judged from the measurements below, and the critique says they were not judged by ear. When a director ledger (`budget.json`) exists, leave it untouched.
- **Evidence or nothing.** Every finding names what it rests on: a frame, a line of `story.md`, a narration line, a fact source, a measurement. No evidence, no finding. A section with nothing wrong says "No findings"; a clean video says so at the top. Never pad the list, never soften a real fault into a compliment, and never invent one to look thorough.
- **Private.** The page starts private to the person and is not shared, posted or uploaded anywhere else.

## 1. Find the files

The video folder holds `short.json`. Read `NOTES.md` first: it names where the voice, words, music and render were saved when they are not beside `short.json` (a project with `audio/` and `renders/` folders keeps them there).

| File | Used for | When it is missing |
| --- | --- | --- |
| `short.json` | Each beat's narration (`vo`) and scene | Stop: nothing to critique |
| the render (`short.mp4` or the one `NOTES.md` names) | Frames and sound | Stop: tell the person to render first |
| `build/timeline.json` | Beat times | Stop: it is written by the render |
| `story.md` | The story checks | Judge the story from the narration only, and say so in the critique |
| `voiceover.mp3`, `words.json` | Voice over music, sound effects against the voice | Those two checks say "Not measured" |
| `build/foley-takes.json` | Sound effect placements | The sound effects section says "No sound effects" |
| `music.json` | The track's license and credit line | The music section says "No music" |

## 2. Measure

Run the bundled script (in this skill's folder) once. It saves one frame per beat from the render, taken just before the next transition, when every element has entered, and measures the sound with ffmpeg:

```bash
node <skills>/critique/scripts/measure.mjs <video folder> [--video <render>] [--voice <voiceover.mp3>] [--words <words.json>]
```

It writes `build/critique/measurements.json` and `build/critique/beat-NN.jpg`, and prints the path. Exit 1 names a missing file; exit 2 is wrong arguments.

`flags` in the JSON are the sound findings to consider. Each has its kind, beat, time and value against its limit:

| Flag | Measured | Limit |
| --- | --- | --- |
| `quiet` / `loud` | Integrated loudness of the whole render | Under -18 or over -10 LUFS; Shorts, Reels and YouTube play back near -14 and do not turn a quiet video up |
| `peak` / `clipping` | True peak | Over -1 dBTP / at or over 0 dBTP |
| `silence` | Near silence (under -50 LUFS) between the lead-in and the tail | 1.5 s or longer |
| `music-over-voice` | The voice over the music bed while the narrator speaks (median); 15 means 15 dB or more, as far as the measurement can tell | Under 10 dB |
| `effect-over-voice` | A sound effect over the typical speaking voice, the voice taken out of the mix first | More than 3 dB over |

A measurement is not a verdict. A silence the story asks for (a pause before the punchline) is not a fault: check the beat's line before writing it up.

## 3. Judge, in this order

### Story

Check the narration as rendered (`vo` in each beat) against `story.md` and [the story format](../story/references/story-format.md):

- **Facts.** Every claim the video makes is in `Facts used`, or plainly true of the story's own world. A claim with no source, a number that differs from its source, or an `Open questions` item (`[YOUR FACT]`) spoken as fact is a finding.
- **The ask.** The video ends on `The ask`, with its exact link, command or name, once.
- **The logline.** The change the logline promises happens on screen and in the narration, and the shape's ending is kept.
- **What the run already knows.** A fault `NOTES.md` records as known (a "Known simplification", a word the transcript changed) is still a finding while it is in the video; cite the note.

### Pictures

Look at each `beat-NN.jpg` beside its narration line. A finding when the picture shows something other than what the line says (a different step, a wrong name, a number that differs), when text is cut off, overlapping or too small to read on a phone, when a placeholder or an empty slot shows, or when the picture contradicts the story. A beat whose picture says something related, in fewer words, is fine. Time each finding at the beat's start.

### Music

From `music.json` and the measurements: the license allows the post and the credit line is present; the track is at least as long as the video (`seconds` in `music.json` against `duration` in the measurements); and the `music-over-voice`, `silence`, loudness and peak flags. Say once, in this section: "Music was judged from measurements, not by ear."

### Sound effects

From `build/foley-takes.json` and the measurements: the `effect-over-voice` flags, each timed at its placement. Say once: "Sound effects were judged from measurements, not by ear."

## 4. Write each finding

Six fields, all required:

| Field | What it holds |
| --- | --- |
| What is wrong | One sentence, with the evidence: the frame, the line or the number |
| Why it matters | What a viewer loses: a false claim, a missed ask, words drowned out |
| Severity | **High**: false or harmful to the viewer or the brand, or the ask is lost. **Medium**: a viewer is likely to notice or be confused. **Low**: polish |
| Timestamp | `m:ss` of the beat start or the measured moment, with the beat number; `whole video` for a whole-render measurement |
| Suggested fix | The change, in plain words |
| Redo line | A line the person can paste into a new session, as below |

The redo line must work in a session that has none of this conversation. Write it as one instruction that names the video folder by its full path (a new session may start in another folder), the OnCue skill to use, the beat, the exact change, and what must not change:

| Fix | Skill in the redo line |
| --- | --- |
| Scene text, a picture, an icon | [visuals](../visuals/SKILL.md), or [storyboard](../storyboard/SKILL.md) for scene text; then re-render |
| Narration wording | [update](../update/SKILL.md) "redo its voice"; the line must say what a new take costs: nothing with Kokoro, otherwise a paid call whose cost is shown before recording |
| A sound effect | [foley](../foley/SKILL.md), naming the role and the gain change |
| The music | [music](../music/SKILL.md) |
| The whole video's loudness | ffmpeg, writing a normalized copy beside the render and keeping the original; OnCue's engine has no loudness control |

For example:

```text
In /Users/me/videos/projects/oncue/scripts/008-s-hand-it-over, use the OnCue foley skill to lower kit.whoosh.gain by 3 dB, keep every other sound and the narration unchanged, then re-render the video.
```

Number the findings across the whole critique, most severe first within each section.

## 5. Save critique.md

Write `critique.md` beside `short.json`. Re-running replaces it.

```markdown
# Critique: <title>

<date> · <render file>, <length> · <N> findings (<high> high, <medium> medium, <low> low), or "No findings: nothing to fix."

Tick the findings to fix, then say "work through the ticked items", or paste the redo lines yourself.
Music and sound effects were judged from measurements, not by ear. This critique made no paid call and changed nothing in the video.

## Story

- [ ] **1. <What is wrong>** · <Severity> · <Timestamp>
  - Why it matters: <…>
  - Suggested fix: <…>
  - Redo line: `<…>`

## Pictures

No findings.

## Music
## Sound effects

## Measurements
<integrated loudness, true peak, voice over music, silences, count of effects measured>
```

## 6. The private page

1. **Build and publish (preferred).** Build the page from `critique.md` with the OnCue page template: `node <skills>/story/scripts/page.mjs critique <video folder>` writes `build/critique.html`, the same content in order with each finding a checkbox heading. Do not write the page by hand. When the session has a tool that publishes HTML pages, publish that file. It starts private to the person: do not share it further. Reuse the URL on the `Critique:` line of `NOTES.md`, so a new critique updates the same page, and write the line when it is new.
2. **No publishing tool, or the publish fails.** Keep `critique.md`, tell the person the page was not published and why, and put its path on the `Critique:` line instead.

## 7. Ask, then stop

Show the findings as the checklist, with the page link, and ask one question: **work through the ticked items, or will you paste the redo lines yourself?** The person ticks findings in `critique.md` or on the page, or names their numbers. Then stop. Change nothing until they answer.

When they ask you to work through them, run each ticked item's redo line in order, through its skill, with that skill's own gates. A fix that costs credits (a new voice take) stops to show its cost first; in a director run it goes through the ledger with a new id. Mark each finding done in `critique.md` as it lands, and offer one fresh critique of the new render at the end.

## What this skill does not do

- It does not run unasked on a video the director did not make.
- It does not change the video, buy anything or listen to the audio through a paid service.
- It does not fix timing (when an element enters on its word) or compare the video with other videos.
- It does not share, post or upload the critique beyond the private page.
