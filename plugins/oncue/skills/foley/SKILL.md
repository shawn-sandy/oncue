---
name: foley
description: Add sound effects to an OnCue explainer, a vertical Short or a 16:9 YouTube video. Renders a small kit with earshot (a whoosh, tick, pop, title hit and success sound, made in code on the CPU at no cost), writes foley.json, and has the engine place each sound on its cue word or scene change, over the voiceover and any music. Use when the user wants sound effects, SFX, foley, whooshes, UI sounds or "sound design" for a short or video, such as "add sound effects", "put a whoosh on the scene changes" or "make the cards tick when they appear".
compatibility: 'Python 3.10+ with earshot (pip install "earshot @ git+https://github.com/Leonxlnx/earshot") to render the kit; Node.js 22+, the bundled engine with Playwright Chromium, ffmpeg and ffprobe to mix it into the video. No network access, model download or account is needed once earshot is installed.'
argument-hint: '[path to short.json] [calm|lively]'
---

# Foley

Short sound effects that land on the same words the picture does. earshot renders each sound once, in code; the engine places them on every render, so a new voiceover or a moved cue moves the sounds with it. Nothing is downloaded and nothing costs credits.

Files beside `short.json`: `foley.json` (the kit and any changes to where sounds play) and `foley/<role>.wav` (one file per sound). Each render also writes `build/foley-takes.json`, every take with its beat, slot, role and time.

Effects change no narration, so they are safe at any stage, before or after the voiceover. Background music is the music skill's job (`../music/SKILL.md`); the two mix together.

## 1. Check earshot

```bash
earshot --help
```

If it is missing, say so and offer to install it: `pip install "earshot @ git+https://github.com/Leonxlnx/earshot"` (add `--break-system-packages` where pip asks for it). Install from GitHub: the name `earshot` on PyPI belongs to another project. The base install is about 350 MB and downloads no model; do not install its `listen` extra, which downloads 1.1 GB of models this skill does not use. The first sound of a fresh install takes longer while it compiles once.

## 2. Make the kit

Pick a preset from the story's tone when `story.md` has one (`calm` for calm, newsroom or document, `lively` for energetic, playful or promote), from what the person asks for, or `calm`, and say which:

```bash
node <skills>/foley/scripts/kit.mjs presets
node <skills>/foley/scripts/kit.mjs make --folder <folder> --preset calm
```

It renders five roles into `<folder>/foley/` and writes `foley.json`:

| Role | Plays on | calm | lively |
| --- | --- | --- | --- |
| `whoosh` | every scene change after the first, its peak in the middle of the fade | deep whoosh, low-passed at 3 kHz | soft swish |
| `tick` | a card, row, step, tile, list item, media moment or image landing | soft tick | key tick |
| `pop` | a chat message appearing | bubble pop | cork pop |
| `title` | the opening hook's headline | soft title hit | door-thud hit |
| `success` | the call to action's pill | shutter click | rising chime |

Subtitles, kickers, captions, the follow line and html beats get nothing by default. The same role never plays twice within `minGap` (0.25 s), so a grid whose tiles land together ticks once, not in a burst. It refuses to replace an existing `foley.json` unless `--force`; changes under `slots` and `beats` are kept, and so are roles added with `swap`.

## 3. Hear it in place

Render as the animate-short skill does (`../animate-short/SKILL.md`), adding `--foley <folder>/foley.json`, and `--music` when the video has music:

```bash
node dist/cli.js video <folder>/short.json --words <folder>/words.json --audio <folder>/voiceover.mp3 [--music <folder>/<music file>] --foley <folder>/foley.json --out <folder>/short.mp4
```

Without `--words` and `--audio`, drop `--out` too: it writes `build/preview-foley.mp4` (or `build/preview-music.mp4` with music), timed from an estimate, and never replaces a final `short.mp4`. The engine prints how many takes it placed; read `build/foley-takes.json` to say where they fall.

You cannot hear the result. Say so, send the video, and ask the person to listen for anything harsh, too loud, too busy or missing. Do not describe how it sounds.

## 4. Change it on request

Edit `foley.json` and render again. Beats are numbered from 1, as `check` prints them; slot ids are the cue slots (`headline`, `item0`, `tile2`, `row1`, `turn0`, `pill`, `card`, `step1`, `result` and so on, or a prefix such as `tile` for all of them).

| Request | Change |
| --- | --- |
| "too many ticks", "too busy" | raise `minGap` (0.6 to 1.0), or `"slots": { "tile": null }` for one kind |
| "no whooshes" | `"transition": null` |
| "nothing on beat 4" | `"beats": { "4": { "*": null } }` |
| "no whoosh into beat 3" | `"beats": { "3": { "transition": null } }` |
| "a pop on the subtitle" | `"slots": { "sub": "pop" }` |
| "the ticks are too quiet" | raise `kit.tick.gain` 2 to 3 dB at a time; lower it the same way |
| "the whoosh sounds harsh, scratchy or hissy" | lower `kit.whoosh.lowpass` (2000 to 3000) or its `gain`, or swap it (below) |
| "a different whoosh" | `node <skills>/foley/scripts/kit.mjs swap --folder <folder> --role whoosh --sound swish/soft` |

`earshot sounds --search <word>` lists other designs to swap in, such as `whoosh/airy`, `flick/paper`, `tick/key`, `receive/cork` or `complete/chop`. `swap` keeps the role's level, alignment and filters, and records the new take's peak. A role can be added the same way and named under `slots` or `beats`. Keep levels between -6 and -14 dB: the effects should sit under the narrator, and the mix's limiter is a safety net, not a level control; a scratch on loud hits is the limiter squashing them.

`check` errors from the engine name the field (`foley.json transition: "boom" is not in the kit`); fix that field.

## 5. Record and deliver

Follow the review and delivery steps of `../animate-short/SKILL.md`. Note the preset and any changes in the project notes beside `short.json`. earshot's sounds belong to whoever renders them; there is no credit line to add.

## What this skill does not do

- Make music or ambience beds (use the music skill), or edit the voiceover.
- Put sound on a hand-written html beat's cues unless the person names them under `beats`.
- Check how the mix sounds. earshot's listening tools need a 1.1 GB model download and are left out on purpose.
