---
created: 2026-12-20
lane: explainer-data
blueprint: ../../plans/test-iart-skills-against-oncue.md
---

# iArt skills against OnCue: explainer-data lane

Seven skills from four packs, judged against OnCue with OnCue's own rules and each project's settings kept
apart. One skill gets an engine change (`port-feature`), three become reference files an OnCue skill reads
(`port-reference`), two wait on an OnCue capability (`blocked`) and one is skipped.

## Verdicts

| Skill                | Pack                   | Licence                                                                                                                                                                                  | Verdict        | OnCue overlap                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Cost to use                                                                                                                                                                                                                          | Evidence                                                                                        |
| -------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| presentation-video   | data-animation-skills  | MIT; needs Remotion (company licence)                                                                                                                                                    | skip           | `explainer-video` and `storyboard` already rebuild content as beats whose reveals land on the spoken word (`engine/src/cues.ts`, `words.json`), which is this skill's "narration owns the clock"; `deck-to-video` keeps a deck's design on purpose ("Nothing is re-themed and nothing is animated"). Port-reference asked: its craft rules (one message per slide, fade and rise of 0.25 to 0.5 s, stagger) are already in `storyboard/SKILL.md` ("One idea per beat") and the `up` entrance in `engine/src/render.ts`. Its one new idea, a bigger transition at section dividers, needs a per-beat transition OnCue does not have (`effects/SKILL.md`: "There is no per-beat transition"). OnCue-rule clash: none. Project-setting clash: none.                                                                                                                                                                                                                                                                                                                                                                            | A second engine (Remotion) and one audio file per slide, against OnCue's single recorded take. Reason to skip: it duplicates OnCue's main route.                                                                                     | read only                                                                                       |
| wrapped-video        | explainer-video-skills | MIT; the skill needs Remotion (company licence); the port does not                                                                                                                       | port-reference | Target: new `plugins/oncue/skills/story/references/shapes/recap.md`, a "recap" or "by the numbers" story shape (no such shape among the 18 in `story/references/shapes/`). It carries the recap arc: context first, stats in rising order, the biggest one held longest, and a last frame that restates the result beside the ask and reads when frozen. Also touches `story/SKILL.md` (shape list) and `storyboard/SKILL.md` (last beat). The batch part (one template times a data table) is not taken: `series` makes episodes alike, and per-row videos would each need a paid voiceover. OnCue-rule clash: none (count-ups are frame-pure but OnCue has none). Project-setting clash: Serve513 bans "celebratory counters" and badges (serve513 `CLAUDE.md`), so its count-ups and "top 1%" personas are turned off for that project; the arc and share frame still apply.                                                                                                                                                                                                                                             | Free. Prose only; no engine change. The reference keeps iArt's copyright and MIT notice at its foot.                                                                                                                                 | [wrapped-video-serve513-compare.png](explainer-data/wrapped-video-serve513-compare.png)         |
| diagram-animation    | explainer-video-skills | MIT; the skill uses GSAP from a CDN (GSAP's own licence) and optionally Remotion (company licence); the port needs neither                                                               | port-feature   | Overlaps `effects` (`draw` for edges, `drawX`/`drawY` for bars, `data-spot` for the active element) and `html` beats. Missing: its focus-plus-context rule (dim what was already explained) cannot be written today, because `check` refuses `data-fx="dim"` in an `html` beat (`engine/src/spec.ts` `FX_NAMES` stops at `pulse`) although `engine/src/render.ts` already draws `dim` for code beats. Files: `engine/src/spec.ts` (add `dim` to `FX_NAMES`), `engine/test/html-scene.test.mjs`, `skills/effects/SKILL.md` (a `dim` row, and the reveal order nodes, then edges, then labels), `skills/storyboard/references/spec.md` (the `data-fx` list under Custom html beats), `engine/dist` rebuilt. Count-ups are judged with chart-animation in the motion-recheck lane. OnCue-rule clash: its looping marching-dash and `requestAnimationFrame` count-up depend on wall-clock time; only frame-pure ports qualify. Project-setting clash: Serve513 turns off count-ups and the `back.out` overshoot pop.                                                                                                            | Free. One allowlist word, a test and two prose rows.                                                                                                                                                                                 | [diagram-animation-oncue-compare.png](explainer-data/diagram-animation-oncue-compare.png)       |
| whiteboard-animation | explainer-video-skills | MIT; the skill uses GSAP plugins (GSAP's own licence) and Remotion for export (company licence); the port needs neither                                                                  | port-reference | Target: new `plugins/oncue/skills/effects/references/hand-drawn.md`, read when the person asks for a hand-drawn, sketch or whiteboard look, with a pointer from `effects/SKILL.md`. OnCue already has the core mechanic: `draw` is the same dash-offset draw-on, and `write` is the skill's clip-sweep handwriting (`engine/src/render.ts`). The reference adds: one tip at a time in the order a hand would draw, outline before fill (a fill fades in after its outline), the word written after its box, shaft before arrowhead, one wipe direction per video. Its pacing rule (draw time about the length of the spoken line) must be capped to the beat: on the first render it left the last node half drawn at the beat's end. The marker hand riding the tip is not taken; it needs an engine change in `render.ts` and suits a scribe style OnCue does not aim for. OnCue-rule clash: its `requestAnimationFrame` and `setTimeout` drivers are wall-clock; OnCue's `draw`/`write` are already frame-pure. Project-setting clash: Serve513's system-font-only rule turns the handwriting font off for that project. | Free. Prose only. The reference keeps iArt's copyright and MIT notice at its foot.                                                                                                                                                   | [whiteboard-animation-oncue-compare.png](explainer-data/whiteboard-animation-oncue-compare.png) |
| isometric-animation  | explainer-video-skills | MIT; the skill uses GSAP (GSAP's own licence) and Three.js (MIT) from a CDN; the port needs neither                                                                                      | port-reference | Target: new `plugins/oncue/skills/storyboard/references/isometric.md`, read when an `html` beat shows a stack, layers or an architecture, linked from Custom html beats in `storyboard/references/spec.md`. OnCue can already draw it: static SVG polygons in an `html` beat with `data-fx="up"` per layer, as the evidence shows with no engine change. The guidance OnCue lacks: true-isometric axes at plus or minus 30 degrees with no perspective, one light (top lightest, left mid, right darkest), build bottom-up by physical position, lift on Z and never scale. Overlap: `threejs` and `theme.transition: "3d"` tip cards in depth but draw no isometric objects. OnCue-rule clash: its looping camera drift and pointer parallax are web-only and wall-clock; leave them out. Project-setting clash: Serve513's `DESIGN.md` asks for "flat surfaces at rest", so iso depth is off for that project (not rendered there).                                                                                                                                                                                       | Free. Prose only. The reference keeps iArt's copyright and MIT notice at its foot.                                                                                                                                                   | [isometric-animation-oncue-compare.png](explainer-data/isometric-animation-oncue-compare.png)   |
| map-animation        | map-animation-skills   | MIT; needs Adobe After Effects (paid) and Google Earth Studio (Google's terms) for its photoreal path, Remotion (company licence) and d3-geo with downloaded GeoJSON for its vector path | blocked        | Blocked on a map scene in OnCue: lat/long projected onto an openly licensed basemap at build time, with a camera zoom or pan inside the beat. Overlap today: none for maps; pins and a drawn route could be hand-built in an `html` beat (`pop`, `draw`), but OnCue has no basemap source, no projection and no camera inside an `html` beat (`data-cam` belongs to `picture` beats). Port-reference asked: its guidance (labels stay upright, focus plus context on regions, routes draw in order, a 12 fps step on the graphic layer only) applies only once OnCue can draw a map, so it waits with the capability. Neither reference video has a geographic beat. OnCue-rule clash: Earth Studio frames carry Google's attribution text baked into the picture, against "no words baked into pictures"; the 12 fps step is still frame-pure. Project-setting clash: none.                                                                                                                                                                                                                                                | Photoreal path: an After Effects licence and a Google account. Vector path: free, plus a basemap download (Natural Earth) and d3-geo.                                                                                                | read only                                                                                       |
| manim                | manim-skills           | MIT; needs Python 3.9+, Manim Community Edition (MIT) and a LaTeX distribution (free; not installed)                                                                                     | blocked        | Blocked on a clip beat: Manim renders MP4 clips, and OnCue beats take only still pictures. Overlap: none; OnCue has no math typesetting. Port-reference asked: its strength is LaTeX equations and their term-by-term morphs, which no OnCue skill can show; its timing advice (`rate_func`, `LaggedStart`) is the motion-recheck lane's animation-principles material. OnCue-rule clash: a still from `manim -s` used as an `image` beat would bake the equation's words into a picture, against "no words baked into pictures". Project-setting clash: none.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Setup: Python 3.13 is on this machine; `manim` (pip) and `latex`/`pdflatex` are not (checked with `which` and `import manim`). Manim CE also needs Cairo and Pango system libraries. Nothing was installed and nothing was rendered. | read only                                                                                       |

## Clones

Each pack was cloned into the scratchpad on 2026-12-20 (`git clone`, then `git -C <clone> log -1 --format='%H %cd'`):

- `data-animation-skills`: `49b0d47ab08621292daaf61ef4074f8532b5535f`, Tue Dec 8 12:10:57 2026 -0400
- `explainer-video-skills`: `9daaea4699611882d85b250ac75a9ae28ffc399e`, Tue Dec 8 12:11:18 2026 -0400
- `map-animation-skills`: `b612231d0c3b084dca47cc244c6802728d68d4c1`, Tue Dec 8 12:09:15 2026 -0400
- `manim-skills`: `94205f2533c999da05ea5061ca1eb14ad7e89179`, Tue Dec 8 12:09:25 2026 -0400

`ls skills` in each pack, and which lane judges each skill:

- `data-animation-skills` (`ls skills | wc -l` = 3): animated-infographic and chart-animation (motion-recheck lane, hub skills), presentation-video (this lane).
- `explainer-video-skills` (6): explainer-video and repo-launch-video (motion-recheck lane), diagram-animation, isometric-animation, whiteboard-animation, wrapped-video (this lane).
- `map-animation-skills` (1): map-animation (this lane).
- `manim-skills` (1): manim (this lane).

No skill in these four packs is left without a lane.

## Cost per pack

Counts come from `ls skills | wc -l`, `grep -o 'iart\.ai' README.md | wc -l`, and
`grep -o -i <term> SKILL.md references/*.md | wc -l` per skill.

- **data-animation-skills.** Licence: MIT (`LICENSE`, Copyright 2026 iart.ai). Skills: 3. README `iart.ai`
  mentions: 6, in install and "full agent" links with tracking parameters. Keys: none in presentation-video.
  Network: `@remotion/google-fonts` named once. Paid: Remotion's company licence for larger companies
  (presentation-video names Remotion 34 times across its files).
- **explainer-video-skills.** Licence: MIT. Skills: 6. README `iart.ai` mentions: 6. Keys: none in the four
  skills judged here (`grep -iE 'api_key|_KEY'` finds 0 in each). Network: GSAP from `cdn.jsdelivr.net`
  (diagram-animation 2 links, isometric-animation 2, the latter also Three.js 0.160); wrapped-video loads fonts
  with `@remotion/google-fonts` (2 mentions). Paid: Remotion's company licence (wrapped-video 29 mentions,
  diagram-animation 10, whiteboard-animation 8, isometric-animation 2); GSAP under its own licence
  (diagram-animation 23 mentions, whiteboard-animation 15, isometric-animation 15).
- **map-animation-skills.** Licence: MIT. Skills: 1. README `iart.ai` mentions: 8. Keys: none. Network: Google
  Earth Studio in the browser (a Google account and its export terms) and basemap GeoJSON from Natural Earth or
  world-atlas. Paid: Adobe After Effects (16 mentions) and Remotion (18 mentions).
- **manim-skills.** Licence: MIT. Skills: 1. README `iart.ai` mentions: 8. Keys: none. Network: `pip install
manim` and a TeX distribution download. Paid: none; Manim CE and TeX Live are free.

Every pack ships the same three helper scripts (`seek-shot.sh`, `contact-sheet.sh`, `probe-mp4.sh`;
`diff -r` between the packs' `scripts/` folders printed nothing). They need `npx` with Playwright Chromium and
ffmpeg. No pack asks for an iArt account or the hosted MCP.

## How the evidence was made

- Copies of Serve513 `006-s-december-12-by-the-numbers` and OnCue `007-s-idea-to-video-codex` (`short.json`,
  `words.json`, `voiceover.mp3`, assets) were made in the scratchpad: one untouched `before` copy and one copy per
  skill. Each copy's change is a script in the scratchpad that edits `short.json` and asserts the beat's `vo`
  first, so no narration changed and no re-recording was needed.
- Stills came from the media workspace engine, used read-only: `node dist/cli.js check <short.json>` and then
  `node dist/cli.js stills <short.json> --words words.json --audio voiceover.mp3 --at <times>`, for the
  `before` copy and the skill's copy at the same times. ffmpeg joined them: top row before, bottom row after.
- `check --words` exits 1 on both reference videos as they stand, because the recorded narration differs from
  the written `vo` (006 beats 1 and 11, for example "serve513.app" against "serve five thirteen dot app"). The
  renders were therefore gated on `check` without `--words`, which passed for every copy.
- **diagram-animation** needed a prototype of its port: a scratch copy of the engine with `"dim"` added to
  `FX_NAMES` in `dist/spec.js` (the one-word change the row proposes). The media workspace engine refuses the
  copy with `data-fx "dim" must be one of up, pop, left, right, fade, drawY, drawX, type, draw, write, pulse`.
  The other three strips use the unmodified engine.
- `git -C ~/devbox/media-projects status --short` printed nothing after the renders, and nothing from iArt is
  under `~/.claude/plugins` or `~/.claude/skills`.

### What each strip shows

- `diagram-animation-oncue-compare.png`, 007 beat 2 at 5.2 s, 7.0 s and 8.5 s. Before: the `steps` beat. After:
  the same beat as an `html` flow, Idea, Words, Scenes, where each node appears on its word, its arrow draws in
  (shaft, then head) and its label fades in last; the step already explained dims to 40%, so the active one
  stands out. Side effects to know: an `html` beat drops the brand header the fixed kinds draw, and `check`
  warns the beat fills 85% of its safe area.
- `wrapped-video-serve513-compare.png`, 006's last beat at 78.6 s and 81.5 s. Before: the final frame repeats
  the January 9 date that is already in its headline. After: that line restates the day's result, "Dec 12: 80
  neighbors, 664 items", so a frozen last frame carries what the video showed beside the ask. A modest gain;
  the arc rules (rising order, hero stat held longest) change narration, so they belong to the story stage and
  were not rendered.
- `whiteboard-animation-oncue-compare.png`, 007 beat 2 at 4.75 s, 6.6 s and 8.62 s. After: the box outline is
  drawn before its fill appears, the word is written after its box, the arrow's shaft before its head, one
  stroke at a time, finishing inside the beat. The first render paced each node to the phrase as the skill says
  and ran out of beat, hence the cap in the reference.
- `isometric-animation-oncue-compare.png`, 007 beat 3 at 10.7 s, 11.9 s and 13.5 s. After: three isometric slabs
  shaded from one light, built bottom-up on "text", "layout" and "timing", labels kept as live text. The
  same side effect as above: the `html` beat has no brand header.

## Paid runs

None. No key, account, hosted MCP or paid service was used, nothing was installed, and Manim was not run.

## Where OnCue is already ahead

- Reveals land on the spoken word from the real transcript (`words.json`, `engine/src/cues.ts`). The skills
  here time reveals in code with fixed frame offsets or a speech-rate estimate (whiteboard-animation's 2.3
  words a second); diagram-animation's reference says to "gate each step on the VO line" but gives no way to.
- Every effect is a pure function of time inside one engine; these skills mix GSAP timelines, CSS keyframes,
  `requestAnimationFrame` and Remotion and add a seek harness afterwards to make stills.
- Serve513 006 beat 4 already grows its bars in narration order with `drawX`, which is diagram-animation's
  bar-grow recipe, cued per word rather than staggered by a fixed 0.06 s.
- `write` already is whiteboard-animation's "fast fake" handwriting, and `check` refuses scripts, keyframes and
  remote URLs, so a beat cannot drift between preview and render.
