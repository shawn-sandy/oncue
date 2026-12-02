---
name: threejs
description: Make Three.js 3D illustrations and effects for OnCue storyboard beats and video screens, a vertical Short or a 16:9 YouTube video. Ready recipes (hero object, connected network, layer stack, data bars, particle burst, rolling wave) take their shape from the beat they illustrate (one node or slab per item, the newest highlighted) and render in the storyboard's own style (brand colours, background glow, line strength, read from short.json) to a PNG that becomes an image beat, and one scene rendered at several times gives consecutive beats a moving 3D sequence. Use when the user asks for a 3D illustration, a Three.js scene, a 3D graphic or effect for a beat or screen, or WebGL visuals for an explainer.
compatibility: 'Writable project files. Node.js 22+ and the bundled engine copy with three installed; Playwright with a launchable Chromium (software WebGL is enough) to render PNGs.'
argument-hint: '[recipe or description] [beat numbers] [path to short.json]'
---

# Three.js scenes

Turn a beat ("show how the pieces connect", "a 3D hero for the hook") into a Three.js scene rendered to a PNG, placed as an `image` beat. The engine runs no scripts inside a beat, so a 3D scene always reaches the video as a picture; for 3D motion behind every scene, use the `space` or `calm` backdrop from [effects](../effects/SKILL.md).

Without shell or a browser, write the scene file, return the proposed beat, and say the PNG is not rendered. Never claim an unrendered scene is verified.

## Rules

- **Change no `vo`.** A 3D picture changes only a beat's `scene`, so it is safe after the voiceover. `imageCue` must be a word in that beat's `vo`.
- **Truth rules from [visuals](../visuals/SKILL.md) apply.** No product interfaces, real people or logos in 3D either. `bars` takes real, sourced numbers only; put the source in the caption or `research.md`.
- **No text in the scene.** Words go in the beat's `title` and `caption`, which stay sharp in the deck and video.
- **Pure function of time.** A scene draws from `t` alone: no `requestAnimationFrame`, timers or `Math.random` (use the seeded `rnd`). The same `t` gives the same PNG on every run.
- **Match the storyboard.** Always pass the absolute path to `short.json` as the last argument, as written (no URL encoding). The script reads it with the engine's own loader and styles the scene from it:

  | short.json | Scene |
  | --- | --- |
  | `brand.colors.card` | Background (`bg`), the colour image beats sit on, so the picture is flush with its frame |
  | `brand.colors.ink`, `accent`, `highlight` | `ink`, `accent`, `hl`: objects in `accent`, the standout one in `hl` |
  | `theme.background` | `glow`: a soft `highlight` glow behind the subject; `subtle` at 40%, `flat` none |
  | `theme.stroke` | `lines`: wireframe and link lines strong for `bold`, light for `hairline` |

  `theme.radius` and `theme.weight` have no effect: the shapes are geometric and carry no text. A key given in the query wins over `short.json`, such as `bg=0b1a20` for a dark scene on a light theme. Restyling the storyboard means rendering its 3D PNGs again with the same command.

## Recipes

The sample scene, [assets/scene.html](assets/scene.html), holds every recipe; pick one with `recipe=`.

| Beat or screen | Recipe | What it shows | Good `t` |
| --- | --- | --- | --- |
| Hook, CTA, title screen | `hero` | A faceted object in a wireframe shell | 1.5 to 3 |
| "How it connects", integrations, a system | `network` | `n` nodes linked to their neighbours: a ring up to 8, a sphere above | 2 or later |
| Architecture, layers, "built on" | `stack` | `n` slabs (1 to 12) dropping into a stack | 1.7 or later (all landed) |
| A number or comparison | `bars` with `values=12,30,21` | Bars sized from the values; the largest in `hl` | 1.5 or later |
| The reveal, "and then", a result | `burst` | Particles bursting from a glowing core | 0.4 (mid-burst) to 1.2 |
| Section break, calm or ambient screen | `wave` | A rolling terrain of points | any |

**Shape to the beat.** Pass `beat=N` (the 1-based beat number, as on the review page) with `short.json`, before that beat becomes an image beat, and the scene takes its shape from the beat:

| Beat kind | Recipe | Count `n` | Stands out (`pick`) |
| --- | --- | --- | --- |
| `list`, `grid`, `chat` | `network` | items, tiles or turns | the last one |
| `steps`, `card` | `stack` | steps or card rows | the last one, on top |
| `hook`, `cta` | `hero` | | |
| `media` | `wave` | | |
| `image`, `html` | give `recipe=` | give `n=` | |

A three-item list becomes three linked nodes with the third in `hl`, matching how the engine makes the newest item glow. `recipe=`, `n=` and `pick=` in the query override the beat (`pick=0` highlights nothing). The script prints the shape it used, such as `shape: recipe=network n=3 pick=3`. Record that line, with `t`, under Visual ideas in `research.md` beside `short.json`: once the beat is an image beat its items are gone, so restyled re-renders pass those values instead of `beat=`. Scenes carry no labels; the beat's words stay in its title and caption.

**Moving sequence across beats.** Render one recipe at rising `t` (for example 0.3, 0.8, 1.5 for `stack`) into consecutive beats: each beat shows the next stage, so the build-up plays out as the narration moves on. Keep `t` increasing so nothing runs backwards.

**A new recipe.** Copy `scene.html` beside `short.json` (as `images/3d/scene.html`) and add an entry to `RECIPES`: build the objects, return `(t) => { ... }` that sets positions, scales and opacity from `t`. Keep the `window.draw` / `window.ready` / `window.bootError` contract, import three only from `three.module.js` in the same folder, and load nothing remote. Ease entrances with `easeOut((t - delay) / duration)` so objects settle rather than stop.

## Render

From the engine copy (set up as in [explainer-video](../explainer-video/SKILL.md)), with absolute paths; quote the query:

```bash
node <skill-folder>/scripts/render.mjs <skill-folder>/assets/scene.html /abs/path/images/beat-03.png 1080 1080 "beat=3&t=2" /abs/path/short.json
```

The script copies the scene folder and three into a temporary folder, renders frame `t` (default 2; it must be 0 or more) with software WebGL, and removes the folder. Use 1080×1080 for a portrait Short and 1920×1080 for a landscape video. An unknown recipe, a scene error or a `short.json` that fails the engine's checks exits non-zero with the reason.

Look at the PNG before placing it: the subject is centred, nothing is clipped, and it reads at phone size.

## Place it

Write it as an `image` beat, keeping `kicker`, `title` and `vo`:

```json
{ "kind": "image", "kicker": "How it works", "title": "Every tool {connects}", "src": "images/beat-03.png",
  "alt": "Illustration: glowing nodes on a sphere linked by thin lines", "imageCue": { "word": "connects" }, "caption": "Illustration" }
```

Then run `node dist/cli.js check <folder>/short.json` and `node dist/cli.js stills <folder>/short.json` from the engine copy, and open the result with [preview](../preview/SKILL.md). Report which beats changed and which recipe and `t` each used, so the person can ask for a different moment.
