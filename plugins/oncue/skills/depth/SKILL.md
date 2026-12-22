---
name: depth
description: Add real 3D to OnCue videos - lit, shadowed stills and exploded-view clips rendered from 3D Builds or STL models. Use for 3D explainers, depth, realism, turntables or "pull it apart" shots.
compatibility: 'Writable project files. Node.js 22+, npm, Playwright with a launchable Chromium (software WebGL is enough); ffmpeg for clips.'
---

# Depth

[threejs](../threejs/SKILL.md) tips the existing cards in 3D. This skill adds real objects: a model, studio light, soft shadows, an orbiting camera and an exploded view.

## What works today
- **Stills in a video:** a rendered PNG goes into a `picture` beat, and the engine's camera moves across it.
- **Moving clips in a video:** `--video` writes an MP4 that goes into a `clip` beat, which plays it behind a title, caption and cards.

## When 3D earns its place
Use it where the idea has a shape: layers, parts inside a whole, a flow between pieces, a physical product. One or two beats a video. Plain advice or lists stay as cards.

## 1. Model
- Build it in a 3D Builds artifact (beta), one part per thing the narration names, then export each part as STL (select the part, More, Export part). Or use an STL the person has the right to use.
- Simple, bold forms read at phone size. Fine detail disappears.
- STL has no color: set each part's color in `depth.json`, from the project's brand.

## 2. Describe the shot
Write `depth.json` beside the STLs (see `examples/depth.json`).

| Key | Meaning |
| --- | --- |
| `width`, `height` | 1080×1920 for a Short, 1920×1080 for YouTube |
| `background` | the video theme's ground color, so the picture blends in |
| `parts[]` | `stl`, `color`, `at` (assembled position, mm, Z up), `explode` (how far it moves), optional `roughness`, `metalness` |
| `camera` | `azimuth` [from, to] degrees, `elevation`, `zoom`, `lift` (0.08 keeps clear of captions) |
| `explodeAt`, `explodeFor` | seconds; set `explodeAt` to the time of the cue word within the beat |
| `duration`, `fps`, `stills` | clip length, frame rate, times to save as PNG |

## 3. Render
Needs Node 22+, Playwright with Chromium, and ffmpeg for `--video`. No GPU and no credits.

From this skill's folder:

```bash
cd scripts && npm install && npm run build
node dist/render.js /abs/path/depth.json          # stills
node dist/render.js /abs/path/depth.json --video  # also depth/clip.mp4, about 0.4 s per frame
```
If Playwright is installed globally, prefix `NODE_PATH=$(npm root -g)`.

Open every still and look: nothing cropped, text areas clear, colors distinct.

## 4. Put it in the video
Copy the PNG or MP4 beside `short.json` and set that beat's scene. Change no `vo`. A still:

```json
{ "kind": "picture", "src": "layers.png", "alt": "An app's screen, logic and data layers pulled apart",
  "camera": { "move": "in", "amount": "subtle" }, "title": "Three layers" }
```
A clip, with words on top (fields in the [spec](../storyboard/references/spec.md)). Make `duration` about the beat's length, and set the camera's `lift` so the model clears the cards:

```json
{ "kind": "clip", "src": "clip.mp4", "alt": "The layers turning and pulling apart", "title": "Three {layers}",
  "cards": [{ "title": "Screen", "cue": { "word": "screen" } }] }
```
Then run the engine's `check` and `stills`, and look at the beat.

## Code
Scripts are strict TypeScript. Keep every frame a pure function of time: no clocks, no `requestAnimationFrame`, no random numbers.
