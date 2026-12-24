---
name: series
description: Make OnCue videos as a series that look, sound and read alike. Start a series from a finished video, writing a series guide whose look, cover style, art style, voice, sound effects and music are copied from that video's files, or add the next episode to a named series, following its guide with a new cover picture in the series art style and an optional faint wash of that cover behind every beat. Use when the user says "start a series from 005", "make this video a series", "add an episode to Built on cue about X", "the next video in the series", "what series do I have", "another one like 011", or wants a video "like" an earlier one. Lists every series with its episode count and finds the series a video belongs to.
compatibility: 'Read and write access to the workspace and Node.js 22+ for the bundled scripts. Episodes need what the explainer-video, cover, voiceover, foley and music skills need; the faint cover background needs ffmpeg.'
argument-hint: '[series name] [episode topic] | start [video number or name]'
---

# Series

A series is a guide file plus a reference video. The guide is the recipe: the look, cover style, art style, narrator, sound kit, music and cost that every episode shares. This skill writes the guide from a finished video and then follows it for each new episode. The stage skills do the work; this one finds the guide, orders the stages and keeps the person in the loop.

Without file access, say what the request would run, in order, with its cost, and stop. Do not claim to have found a guide or written a file.

## Where a guide lives

```
projects/<project>/
  series/<series-slug>.md    one guide per series; its first heading is the series name
  videos/NNN-F-slug/         the reference video and every episode (new-project layout)
```

The guide's `Reference:` line names the reference video folder, relative to the project, or as an absolute path when the video is outside it. A workspace with its own layout may keep one `projects/<project>/SERIES.md` instead; it is found the same way.

## 1. Find the series

The workspace root is the folder holding `oncue-engine/` or `projects/`, as in the [update](../update/SKILL.md) skill.

```bash
node <skill folder>/scripts/guide.mjs find <workspace> "<series name>"
```

It matches the name, ignoring case and punctuation, against each guide's file slug, its project folder and its first heading.

| Exit | Meaning | Do |
| --- | --- | --- |
| 0 | One match, printed as JSON (`name`, `project`, `file`) | Say the series, its project and its reference video, and go on |
| 3 | Several or none; every series is printed | List them as `name (project)` and ask which. Never pick one yourself. With none at all, offer to start one (section 2) |
| 2 | Wrong arguments | Fix the command |

### List the series, or find a video's series

For "what series do I have" or "list my series":

```bash
node <skill folder>/scripts/guide.mjs list <workspace>
```

It prints every series as JSON, with its project, guide file, reference video and episode count: the reference plus each video in the project whose `story.md` names the series in its `series:` front matter. Show them as `name (project): N episodes`. An empty list means there is no series yet; offer to start one (section 2).

For "another one like 011" or "the next one after the last video", find that video's folder by number or name as the [update](../update/SKILL.md) skill's section 1 does, then:

```bash
node <skill folder>/scripts/guide.mjs of <video folder>
```

Exit 0 prints its series; go on as if the person had named it. Exit 3 with `"series": null` means a one-off: say so, and offer to start a series from it (section 2) or make a one-off like it. Exit 3 with `matches` means its story names a series that matches several guides: list them and ask.

A project may hold any number of series, each with its own guide; a video belongs to at most one, the one its `story.md` names.

## 2. Start a series from a finished video

For "start a series from 005", "make this video a series".

1. Find the video by number, name or path exactly as the [update](../update/SKILL.md) skill's section 1 does; several matches mean a question. It should be rendered, with its cover, voice, sound and music settled.
2. Ask for the series name. Suggest one from the video's title.
3. Write the guide:

   ```bash
   node <skill folder>/scripts/guide.mjs init <video folder> --name "<series name>"
   ```

   It writes `projects/<project>/series/<series-slug>.md` with values copied from the folder: `format`, `brand` (with `brand.art`) and `theme` from `short.json`, the scene kinds and the hook's `storyCover`, the cover's style, kicker, cta, formats and motion from `cover.json` (not its art or `art.focus`, which belong to that picture), the preset and each role's sound and level from `foley.json`, the track's Openverse id, page and credit line from `music.json`, the `Voice and model:` line from `NOTES.md`, and the story's front matter. A missing file is written as "Not recorded". It never writes the reference's art file into the guide, and it refuses to overwrite an existing guide (exit 1). Outside the `projects/<project>/videos/` layout, pass `--out <file>`.
4. Fill the sections marked "To be written with the person", in their words: what makes an episode part of the series, the story shape and length, the voice direction tags, whether to use the faint cover background and at what strength, and the cost per episode in credits. Never retype or edit a copied value; when a copied value is wrong, fix the reference video's file and write the guide again.
5. Add a line to the project README naming the series and its guide. Report the guide's path.

## 3. Add an episode

For "add an episode to Built on cue about X". Ask for the topic if none was given.

1. **Find and read.** Find the series (section 1). Read the guide in full, then the reference folder it names. When the two disagree, the reference folder is right: say so and fix the guide in the same change.
2. **Make the folder.** If the workspace has its own layout (as [new-project](../new-project/SKILL.md) describes), make the episode's folder by that repository's rules instead, and say so. Otherwise run the [new-project](../new-project/SKILL.md) script for the next numbered video in the guide's project, with the reference video's format letter: `node <new-project skill folder>/scripts/new-project.mjs <workspace> <project> <s|p> <slug>`.
3. **Copy the look.** Copy `format`, `brand`, `theme` and `voice` from the reference `short.json` into the new one unchanged. With no `voice` there, the guide's Voice section is the saved choice when it names one: set `voice.use` to match it.
4. **Story and beats.** Run the [explainer-video](../explainer-video/SKILL.md) skill for the brief, the story and the storyboard, following the guide's sections on what makes an episode part of the series and on the story. Name the series to the story skill, so its story records `series` and `series_guide` and its Visual notes and follow-up take the guide's art style and scene kinds as settled. Save the request as typed in `prompt.md`. The beats pass that skill's beat review gate, on the published or served review page, before step 5.
5. **Cover.** Run the [cover](../cover/SKILL.md) skill with the guide's cover fields. The art is a new picture of this episode's key moment, built with `node dist/cli.js art <folder>/cover.json --shot "<what it shows>"` so it carries the series style (`brand.art`). Never reuse another episode's art file. When the series voice is Kokoro, use the person's own picture or the drawn cover, and generate art only after a yes to its cost. Set `art.focus` where the subject is in the new picture; the reference's focus fits only its own picture. When the guide's hook opens on the cover, set `storyCover` as the cover skill's section 6 does.
6. **Voice.** Run the [voiceover](../voiceover/SKILL.md) skill with the guide's voice, model and direction tags. A voice the guide names is already chosen, so do not ask again; when it names none, the voiceover skill asks, and the answer goes in the guide too. Never change narrator partway through a series without asking. Kokoro drops the tags.
7. **Sound effects.** Run the [foley](../foley/SKILL.md) skill with the guide's preset, swap any role whose sound differs from the guide's (`kit.mjs swap`), then set each role's level to the guide's.
8. **Music.** Run the [music](../music/SKILL.md) skill. Offer the series track first, beside new search results; when the person picks it, fetch it with the guide's Openverse id (`openverse.mjs fetch <id> --folder <folder>`).
9. **Render.** Render as the [animate-short](../animate-short/SKILL.md) skill does, with `--music` and `--foley`. Render to `short.mp4`; with the faint cover background, set `theme.wash` first (section 4), since the engine draws it.
10. **Record.** Build the production record with the [record](../record/SKILL.md) skill. Do not upload or commit unless asked.

## The gates

Stop and wait for the person at each of these, even when they said to go ahead. The one exception is a [director](../director/SKILL.md) run. The director always makes the cover and music picks itself and logs them, and its ledger and ceiling govern spend instead of the cost per episode. The story and beats gates are passed by the director only with the person's handover from its kickoff, recorded in `NOTES.md`; without it, those two still stop for the person.

- **Story**: approved before any script.
- **Beats**: approved on the review page (the explainer-video skill's beat review gate, shown by the [preview](../preview/SKILL.md) skill) before any recording or cover generation. A contact sheet or beat list in chat does not count.
- **Cover pick**: the person picks among the generated options.
- **Music pick**: the person picks the track, even when it is the series track.
- **Spend**: any credits beyond the guide's cost per episode. State the cost before each paid call, and never repeat a generation to retry.

## 4. The faint cover background

Only when the guide says the series uses it: set `theme.wash` in the episode's `short.json` to the guide's value, `faint` (7%) or `light` (12%). A guide that gives a number instead, such as 0.07, means `faint`; above 0.1, `light`. The engine lays the episode's own cover art into the ground behind every beat after the hook, cropped around `art.focus`, in the stills, the deck and the video, so a re-render keeps it and nothing runs after the render. It needs the hook to open on the episode's cover (`storyCover`); `check` says so otherwise.

Cards, panels and picture beats stand over the wash, so text keeps its contrast. Still, look at one still from a content beat before delivering: the wash should read as texture behind the cards, never as a second picture.

## What this skill does not do

- Reuse an episode's cover art, or invent a value the reference video's files do not hold.
- Change the reference video.
- Publish or upload an episode.
