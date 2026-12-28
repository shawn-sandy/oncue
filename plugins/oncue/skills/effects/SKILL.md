---
name: effects
description: Add or change effects in an OnCue explainer, a vertical Short or a 16:9 YouTube video, by editing short.json - scene transitions, a moving 3D backdrop, glowing background light, entrance motion, spotlight glows, hand-drawn arrows and notes, typing text, and timing an element to a word. Effects change no narration, so they are safe after the voiceover is recorded. Use when the user asks to add effects, transitions, animation, motion, a backdrop, glow, arrows or annotations, or to make a beat or the video more dynamic. A new scene that keeps moving (flow, count-up, camera, morph) is motion.
compatibility: 'Write access to short.json. Node.js 22+ and the bundled engine to check the spec; the preview skill (Playwright and launchable Chromium) to show the result; ffmpeg to re-render the video.'
argument-hint: '[effect, beat number, or path to short.json]'
---

# Effects

Turn a plain request ("blur between scenes", "make the arrow draw itself in beat 4", "more motion") into the smallest edit to `short.json` that does it. Every effect here is a pure function of time in the engine, so it renders the same in every frame and every run.

Without file access, return the edited `short.json` fragment in the reply and say it is unchecked.

## Rules

- **Never change a `vo` line here.** Effects only touch `theme`, `scene` fields and cues, so no re-recording is needed. A request that needs different words goes to [storyboard](../storyboard/SKILL.md), which names the re-record cost.
- **Cue on words that are said.** A cue word must be in that beat's `vo`. With a recording, check it against `words.json`: an unheard cue spreads elements evenly instead.
- **Say what changes where.** Before editing, name the beat numbers (1-based, as on the review page) and the fields you will touch, in one or two lines. Edit on the person's yes, unless they already named the exact change.
- **One change, then look.** After editing, run `node dist/cli.js check <folder>/short.json` from the engine copy, fix anything it names, then open the result with [preview](../preview/SKILL.md). Render only when asked, with [animate-short](../animate-short/SKILL.md).

## Whole-video effects (`theme`)

These apply to every beat and need no markup. Full values in [the spec reference](../storyboard/references/spec.md#theme).

| Ask | Edit | Notes |
| --- | --- | --- |
| Smoother or more cinematic scene changes | `"transition": "blur"` | Default `fade`. Video only. |
| 3D card entrances | `"transition": "3d"` | Scenes swing in on a hinge; cards tip up into place on their cue. See [threejs](../threejs/SKILL.md). Video only. |
| Moving 3D background, depth, "space" | `"backdrop": "space"` | Points react to every cue word. `calm` for long landscape videos; `drift` for a quiet field that only turns slowly. Renders slower (WebGL). |
| Soft moving light behind the cards | `"background": "glow"` | `subtle` at 40%; `flat` turns it off. |
| A different look for designed beats | `"htmlStyle": "neon"` | `basic`, `organic`, `indie`, `neon`, `corporate`, or a `.css` kit. Affects `html` beats only. |
| Bolder, punchier type | `"weight": "heavy"`, `"type": "large"` | `large` can shrink a crowded scene; check the preview for `shrunk` warnings. |

## Per-element effects

**Fixed kinds** (`hook`, `list`, `card`, `chat`, `steps`, `grid`, `media`, `image`, `cta`) have built-in motion that cannot be swapped: items slide or pop in, the newest glows, "you" chat turns type, step lines draw. What you control is **when**: give the element a `cue` (`{ "word": "...", "nth": 1, "offset": 0 }`) so it lands on the word that names it; `offset` in seconds nudges it.

**`html` beats** take any of these on any element. See [Custom html beats](../storyboard/references/spec.md#custom-html-beats) for the markup rules `check` enforces.

| Ask | Attribute |
| --- | --- |
| Slide up / in from a side | `data-fx="up"`, `"left"`, `"right"` |
| Pop or fade in | `data-fx="pop"`, `"fade"` |
| A line or bar grows | `data-fx="drawX"` (across), `"drawY"` (down) |
| Text types itself out | `data-fx="type"` |
| An arrow, circle or underline draws itself | `data-fx="draw"` on an SVG `<path>` with `fill="none"` and a `stroke` |
| Handwritten note | `class="st-note" data-fx="write"`, two or three words |
| Highlight glow after it lands | add `data-spot` |
| Stress something already on screen | `data-fx="pulse"`: it stays shown, then swells and settles on its cue (`data-dur` sets how long) |
| Land on a word | `data-cue="name"` plus `"cues": { "name": { "word": "...", "nth": 1, "offset": 0 } }`; `data-cue="start"` needs no entry |
| Stagger or slow down | `data-delay` (seconds after the cue), `data-dur` (entrance length) |

For an annotation, cue it on its target's word with `data-delay` of 0.3 to 0.5 and `data-dur` of 0.3 to 0.6, and draw an arrowhead as its own `<path>` with a later delay.

To give a fixed-kind beat motion it does not have, rebuild it as an `html` beat with the same `kicker`, `title` and `vo`, set `points` so the deck slide keeps its bullets, and write it with the style kit classes. Say this is a bigger change than an attribute and show the preview before and after.

## Not supported

The engine refuses CSS `transition`, `animation`, `@keyframes`, scripts and remote URLs, because they would make frames depend on wall-clock time. Say so instead of trying them, and offer the nearest `data-fx` or theme effect. There is no per-beat transition; say so plainly. Sound is not a visual effect: sound effects on cue words and scene changes come from the foley skill (`../foley/SKILL.md`), and background music from the music skill (`../music/SKILL.md`), both mixed in at render time.
