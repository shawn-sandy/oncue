---
name: motion
description: Draw a moving scene for an OnCue video that keeps moving as the narrator speaks - steps flowing through a diagram, a camera moving through it, numbers counting up, or one shape changing into another - rendered to an MP4 for a clip beat. Use for "show the steps flowing", "animate the process", "count up the numbers", "zoom through the diagram" or "morph it". Entrances, glow and transitions on existing cards are effects, not this.
compatibility: 'Writable project files. Node.js 22+, the bundled engine with Playwright and a launchable browser (Playwright Chromium, or an installed Chrome or Edge), and ffmpeg and ffprobe. The voiceover and words.json time the cues.'
argument-hint: '[beat number, what should move, or path to short.json]'
---

# Motion

OnCue's scenes animate as things enter, then hold. This skill draws one that keeps moving: a small web page, photographed frame by frame, made into an MP4 that a `clip` beat plays. Narration and the engine's drawing do not change. Make one or two moving scenes a video, no more.

| The ask | Skill |
| --- | --- |
| Polish a beat that exists: cards pop in, glow, transitions | [effects](../effects/SKILL.md) |
| A new scene that keeps moving | this one |
| Real 3D objects | [depth](../depth/SKILL.md) |
| Tip the existing cards in 3D | [threejs](../threejs/SKILL.md) |

Without shell access or a browser, say so and leave the beat as a normal OnCue scene.

## 1. Pick the beat and the movement

Name the beat (1-based, as on the review page), what moves, and the word each movement starts on, in a few lines, and get a yes. Choose a beat whose line says a process, a path, a number or a change. Four movements work: **flow** along a path, a **camera** through a diagram, **count-up**, and one shape **morphing** into another.

## 2. Write the scene

In the video folder, `motion/<name>/scene.json`:

```json
{ "beat": 3, "cues": { "write": { "word": "write" }, "test": { "word": "test", "nth": 1, "offset": 0 } } }
```

Cue words must be in that beat's `vo`. No cue may land in the first 0.4 seconds (the scene is still fading in) or the last 0.5 (it has to settle).

`motion/<name>/scene.html` is a page that draws the frame for any time: `window.renderAt = (t) => { ... }`, `t` in seconds from the start of the beat. Read the [scene guide](references/scenes.md) and start from the matching sample in `examples/scenes/`.

## 3. Show it before rendering

`<motion>` is `<skills>/motion/scripts/motion.mjs`. Pass `--engine <workspace's oncue-engine folder>` to every command below: the plugin's own engine has no packages installed. When the chosen take is not `words.json` and `voiceover.mp3`, pass the same `--words <file> --audio <file>` to every command too, or the scene is timed to the wrong recording.

```bash
node <motion> stills <video folder> <name> --engine <engine>
node <motion> preview <video folder> <name> --engine <engine>
```

Fix every `layout:` line (text off the frame, crossed by a line, or where the Shorts captions and buttons sit, or movement that has not settled). Show the person the stills, the half-size preview with its voiceover (`motion/<name>/preview.mp4`) and the estimated render time, and wait for their yes. Without a voiceover the times are estimates; say so.

## 4. Render and put it in the video

```bash
node <motion> render <video folder> <name> --engine <engine>
```

It writes `motion/<name>/clip.mp4` and `record.json` (the beat length, size, colors, fonts and cue times it was made for). Set the beat's scene, and change no `vo`:

```json
{ "kind": "clip", "src": "motion/<name>/clip.mp4", "alt": "What moves, in a sentence" }
```

Give it no `startCue`, title or cards: the clip is the whole picture, and the engine darkens a clip that has words over it. Its last frame is what the PowerPoint deck shows. Then run the engine's `check`, render with [animate-short](../animate-short/SKILL.md), and play the result.

## Keeping scenes matched

A new recording, another size or new brand colors leave a scene timed or colored for the old video. Before any render:

```bash
node <motion> check <video folder> --engine <engine>
```

It names each scene that no longer matches and exits 1. Render those again (after their stills) before the video.
