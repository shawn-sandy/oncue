---
name: illustrate
description: Turn an OnCue storyboard into an illustrated video, a vertical Short or a 16:9 YouTube video told mostly in full-frame pictures the camera moves across. Picks the beats that become pictures, writes and revises the shot list in shots.md, sources each picture (generated art within a credit budget, the person's photos, or a mix) and places it as a picture beat, without changing the narration. Use when the user says "illustrate this short", "make an illustrated short", "make it illustrated", "make the pictures for an illustrated short", "reshoot beat 4", "change the camera on beat 6" or "restyle the pictures".
compatibility: 'Read and write access to the project folder. Node.js 22+ and the bundled engine for check and stills; Playwright Chromium for stills. Generated pictures need an image-generation tool; photos need none.'
argument-hint: '[path to short.json] [beat numbers]'
---

# Illustrate

Tell a video mostly in full-frame pictures that the camera moves across (`picture` beats, spec reference `../storyboard/references/spec.md`, Scene kinds), between a presentation and a film. This skill owns the shot list, `shots.md` ([its format](references/shot-list.md)), from the first plan to the last placed picture.

**Only when asked.** Presentation beats are the default. Illustrate only when the person asks for it in their own words, such as "illustrate this short", "make an illustrated short" or "make it illustrated". Never pick illustrated mode yourself and never offer it unprompted.

**Never change the narration.** This skill changes a beat's `scene`, never its `vo`. Pictures are safe at every stage, after the voiceover and after a render too, because nothing is recorded again. When an idea needs different words, say so and leave the wording to the storyboard skill (`../storyboard/SKILL.md`) or the research skill (`../research/SKILL.md`).

Without writable files, return the planned beat changes and `shots.md` in the reply. Without the engine or a browser, keep the plan and the placed files, and report `check` and stills as not run. Never claim an unverified picture is placed.

## 1. Read the project

- `short.json` must exist. With no storyboard yet, stop here and load the storyboard skill first (the Skill tool with `oncue:storyboard`, or read `../storyboard/SKILL.md` and follow it in full), passing on the person's request: it writes the beats and narration, then hands back here. Do not write `short.json`, beats or `vo` from this skill, even for a quick plan.
- Without file access, Storyboard returns its draft `short.json` in the reply instead of a file. Work from that draft as the storyboard: do not send the work back to Storyboard, and return the planned beat changes and `shots.md` in the reply, with every `vo` copied from the draft unchanged.
- Read `story.md` when it exists: its people, places and turn are what the pictures show. When it has a `## Visual notes` section and there is no `shots.md` yet, run `node ../story/scripts/page.mjs visuals <folder>` first: on exit 4 the notes are out of date for the Story, so say so and ask before seeding from them (refresh them through the story skill, or plan the shots from the Story alone). Otherwise seed the shot list from it: each note with source `generated` for a beat you picked becomes a row, marked `planned`, its prompt the starting point for "What it shows" (rewritten where it breaks the rules below), and each note with source `own` goes to the visuals skill as the person's picture. A note is a suggestion; the beat pick in section 2 still decides. When `series_guide` is set, the art style is the series guide's: the engine builds every prompt from `brand.art` in `short.json` alone, so before the first generated shot compare the guide's `brand.art` with the episode's. When they differ, stop and ask which wins; with the person's answer, write the chosen value to `short.json`'s `brand.art` (its `style` one of `editorial-photo`, `flat-vector`, `clean-3d`, `line-art` or `print`). Never generate while they differ.
- Read `shots.md` when it exists. Then this is a revision (section 4), not a new plan.
- Work out the stage the way the research skill's stage table does (`../research/SKILL.md`, section 1): any `voiceover*.mp3` or `words*.json` means Voiced, and `short.mp4` or `build/short.mp4` means Rendered. At either stage, say that the narration stays exactly as recorded.

## 2. Pick the beats

Mix freely. Picture beats carry the story's people and moments; keep fixed kinds where they say it better:

- The `hook` stays the cover.
- A `steps` beat holding real commands, a `grid` of real options and the `cta` stay as they are.
- A beat whose point is a real screen stays an `image` beat with the person's own screenshot (visuals skill, `../visuals/SKILL.md`).
- Everything else that shows a person, a place or a moment is a candidate. Aim for at least half the beats as pictures.

Say which beats you picked and why, in one line each, and let the person change the list.

## 3. Plan the shots

For each picture beat, plan the shot and write it to `shots.md` ([format](references/shot-list.md)):

- **What it shows**: who, where, doing what. Draw people, places, objects and moments, never a screen's contents: no app, web page, terminal, slide or video playing on a monitor or phone. Show the person reacting, the desk, the room, the hands. The Truth rules (`../visuals/SKILL.md`, section 2) apply to every shot: no product interface, no real person, no logo.
- **The camera**: push `in` to focus, pull `out` to reveal, pan `left` or `right` to follow, tilt `up` or `down`, `still` to rest, and the word in that beat's `vo` it starts on.
- **The words**: a short `title` and `caption`, if any. Words are real text in the beat, never inside the picture.

`check` needs each picture's file, so until a picture exists, keep its beat a placeholder of another kind, such as a `card` holding the shot's description, and mark the row `planned`. Show the shot list and ask for changes before sourcing anything.

## 4. Revise shots

When `shots.md` already exists, change only what the person names: one shot ("reshoot beat 4 as a pull-out"), a range ("beats 3 to 5, warmer light") or the whole look ("restyle the pictures"). Match every shot to its beat first ([Matching a shot to its beat](references/shot-list.md#matching-a-shot-to-its-beat)). Leave every other row and beat as it is.

- **Camera or words only** ("as a pull-out", "start the move on 'hours'", "drop the caption"): keep the placed picture. Change only the beat's `camera`, `title` or `caption` and that row of `shots.md`; the row stays `placed`. No new picture, photo or credits are needed. Then run `check` and the stills in section 6.
- **What the picture shows** ("a different room", "warmer light", "restyle the pictures"): the shot goes back to `planned` and is sourced again (section 5). The old file stays in `images/` alongside the new version.

## 5. Source the pictures

1. **Ask where the pictures come from, every time.** Generated art, the person's own photos, or a mix (photos for real places and products, art for the invented people and moments). Do not assume. Record each shot's source in `shots.md`.
2. **Match each shot to its beat before placing anything** ([Matching a shot to its beat](references/shot-list.md#matching-a-shot-to-its-beat)).
3. **Photo shots: copy them in.** Copy each photo the person supplies into `images/` beside `short.json` as PNG or JPEG. No connector, budget or generation is involved.
4. **Generated shots only: budget and consistent style.**
    - Follow [image routing](../visuals/references/image-routing.md) for each generation or reference edit. Record provider, approved budget and usage in `shots.md`.
    - Every generated shot follows the project's art style (`brand.art`; the storyboard skill's theme reference, `../storyboard/references/theme.md`, Art style, says how to ask for one). When `brand.art` is unset, ask for a style before the first generation and save it there. Build each shot's prompt with the engine, from the shot's sentence in `shots.md`: `node dist/cli.js art <folder>/short.json --shot "<what it shows>"`. It adds the style, the brand colours, the framing for the video's shape and the list of things to avoid (text, logos, interfaces and the tells of careless generated art), so never trim that list. When one person appears in several shots, describe them the same way in each shot's sentence, and say that faces and clothes can still drift between pictures so the person should look at them side by side.
    - Review the chosen images together for consistency. Keep earlier versions when reshooting.

## 6. Place and check

Name each file `images/beat-<NN>.<ext>` by its beat number. Set each beat to `picture` with `src`, `alt` (what the picture shows, in one sentence), the shot's `camera`, and its `title` and `caption` if any, leaving its `vo` exactly as it is. Pictures at least 1920 px on the long side keep the camera's zoom sharp. Mark the row `placed: <src>`.

Then, from the engine folder (set up as in the explainer-video skill, `../explainer-video/SKILL.md`):

```bash
node dist/cli.js check <folder>/short.json
```

To see each camera move, `stills --at` a time just after each picture beat starts (about 0.05 s in, once it is visible) and one at its end. `stills --at` removes the review page, so finish with a plain `stills` run to rebuild it, and open it by step 2 of the preview skill (`../preview/SKILL.md`), republishing it when it was published. Pass `--words` and `--audio` for the chosen take when the video is voiced.

## 7. Deliver

Say which beats became pictures, where each picture came from, and the credits spent against the budget. An illustrated video is not finished while any row of `shots.md` says `planned`: the deck and the video wait for every picture, so name the missing shots rather than build with placeholders. Then offer the next step: the voiceover (`../voiceover/SKILL.md`) when there is none, or the deck (`../vertical-deck/SKILL.md`) and the video (`../animate-short/SKILL.md`). Pictures need no new recording.
