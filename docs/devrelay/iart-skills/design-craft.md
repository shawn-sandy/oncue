# Lane: design-craft

Fifteen iArt skills from four packs, judged against OnCue on 2026-12-20: craft (colour, composition, editing,
logos, backgrounds), the freelance business side, WebGL, and a code-made soundtrack. One is worth porting as a
feature, one waits on an OnCue capability, and thirteen are skipped, most because OnCue already does the part that
fits a narrated explainer. Every overlap below was checked in `plugins/oncue/` in this repo.

## Pinned clones

Cloned on 2026-12-20 into the scratchpad (`design-craft/clones/`). `git -C <clone> log -1 --format='%H %cd'`:

- `motion-design-skills`: `1af52293e16d104cf95e2f56f8b13b73a1e5d476` Tue Dec 8 12:11:09 2026 -0400
- `freelance-motion-skills`: `fbee875e94fd2c8cbc499b7d259a1d228220516a` Tue Dec 8 12:09:46 2026 -0400
- `webgl-animation-skills`: `e4430a8537dbc7427941ba717a6af4b5e9ca8d32` Tue Dec 8 12:08:39 2026 -0400
- `javascript-animation-skills`: `096fc18e7db291ea4e00f124df5da370113156b6` Tue Dec 8 12:11:28 2026 -0400

## What `ls skills` shows

Counts are `ls <clone>/skills | wc -l`.

- `motion-design-skills` (9): after-effects, animation-principles, beat-sync-editing, color-motion,
  logo-animation, motion-art-direction, motion-background, remotion-video, shot-composition.
- `freelance-motion-skills` (5): brand-motion-guidelines, client-revisions, creative-brief, motion-pricing,
  video-delivery-specs.
- `webgl-animation-skills` (3): particle-system, shader-glsl, threejs-animation.
- `javascript-animation-skills` (2): javascript-animation, soundtrack.

That is 19 listed, 15 of them in this lane. The other four are allocated to `motion-recheck`, which judges them
from the hub `iart-ai/motion-skills` (`eaa7341`): animation-principles, motion-art-direction and remotion-video
(`diff -rq` against the hub clone finds the same `SKILL.md` and references; only the hub copy has a per-skill
`scripts/` folder, which the pack keeps once at its root), and javascript-animation (`diff -rq` finds the two
copies identical). No skill in these four packs is left without a lane.

## Verdicts

| Skill                   | Pack                        | Licence                                       | Verdict      | OnCue overlap                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Cost to use                                                                                                                  | Evidence                                                                  |
| ----------------------- | --------------------------- | --------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| color-motion            | motion-design-skills        | MIT                                           | skip         | Already covered. Palette: `engine/src/art.ts` asks for a restrained palette (ground dominant, accent for the focal object, ink for depth, no other strong hues) and `storyboard/references/theme.md` derives tints and checks contrast. Render colour: measured, not assumed (see Evidence); OnCue's MP4 decodes within 0.5 to 1.0 mean RGB error of its source still, and a Rec.709-tagged re-encode did not beat it. OKLCH interpolation has little to act on: the engine has three `color-mix(in srgb, ...)` calls (`scenes.ts`) and animates opacity, not hue. Grading needs footage OnCue does not have. No rule or project-setting clash.                                                                                                                 | Free; text and CSS only.                                                                                                     | read only                                                                 |
| shot-composition        | motion-design-skills        | MIT                                           | skip         | Already covered. Safe areas: `engine/src/scenes.ts` portrait `.content` insets 90 px sides (8.3%), 230 px top (12.0%), 360 px bottom (18.75%), inside the skill's 9:16 row (sides 6%, top 12-14%, bottom 18-20%); landscape keeps 90 px sides (4.7%) against its ~5%. One focal graphic per beat: "Fill the frame" in `storyboard/references/spec.md`. Restack, not crop: the `.wide` layouts in `scenes.ts`. One camera move per beat: `picture` `camera.move` (`spec.ts`) and the Camera column of `illustrate/references/shot-list.md`. Off-centre framing: `art.ts` per-aspect framing and its "symmetrical centred stock composition" avoid line. No clash.                                                                                                | Free; text only.                                                                                                             | read only                                                                 |
| after-effects           | motion-design-skills        | MIT; needs Adobe After Effects (paid licence) | skip         | none: OnCue renders in its own engine (`engine/src/capture.ts`) and has no After Effects step; the skill delivers expressions and menu paths for a GUI app. Recorded, not run, because it needs a paid Adobe licence.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Adobe After Effects subscription; Media Encoder for H.264.                                                                   | read only                                                                 |
| beat-sync-editing       | motion-design-skills        | MIT                                           | skip         | `music` and `foley` skills; `engine/src/capture.ts` `audioGraph`. Its core move (cut the picture to the music) clashes with an OnCue rule: cue words time every entrance, so scene changes follow the narration. What transfers was measured on OnCue 007: the skill pack's own sync check finds all 3 cuts already within 40 ms of a strong onset of the Openverse track, so a start-offset rule has nothing to fix there. Its pacing arc needs new narration, and its tempo map is carried by the soundtrack port below.                                                                                                                                                                                                                                      | Free; text only.                                                                                                             | read only                                                                 |
| logo-animation          | motion-design-skills        | MIT                                           | skip         | `engine/src/scenes.ts` hook and `cta` beats: the logo is the raster `brand.logo` (`spec.ts`); it pops in as the beat starts and, on the hook, pulses on the headline cue, the word where `foley` plays its `title` hit, so the sound-logo sync the skill asks for holds by construction. Draw-on and morph need an SVG mark OnCue does not take. The Lottie recipe loads `dotlottie-web` from jsDelivr.                                                                                                                                                                                                                                                                                                                                                         | Free; Lottie path fetches from a CDN; GSAP MorphSVG for morphs.                                                              | read only                                                                 |
| motion-background       | motion-design-skills        | MIT                                           | skip         | Already covered: the CSS mesh gradient is `theme.background` `glow` (blurred blobs in `scenes.ts`, drifting in `render.ts`), and the constellation and particle fields are `theme.backdrop` `drift`, `calm` and `space` (`engine/browser/backdrop.mjs`). The aurora shader is shader-glsl's ground, below. Reduced-motion and offscreen pausing are web concerns with no place in a rendered MP4.                                                                                                                                                                                                                                                                                                                                                               | Free; Three.js for the shader recipe.                                                                                        | read only                                                                 |
| creative-brief          | freelance-motion-skills     | MIT                                           | skip         | `explainer-video/references/interview.md` already asks for subject and message, size, length, look, design system and ending, follows up on vague answers ("modern" with no reference) and marks assumed answers; `story` keeps a one-sentence Logline. Budget, air date, sign-off and the 30-day success metric are client paperwork with no effect on the render.                                                                                                                                                                                                                                                                                                                                                                                             | Free; text only.                                                                                                             | read only                                                                 |
| motion-pricing          | freelance-motion-skills     | MIT                                           | skip         | none: day rates, quotes and usage fees for a freelancer's client work; OnCue makes the video and spends no money except voice credits it already tracks.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Free; text only.                                                                                                             | read only                                                                 |
| client-revisions        | freelance-motion-skills     | MIT                                           | skip         | `update` (redo beats or voice, keeping old outputs) and `critique` (findings with redo lines) handle changes; the `effects` and `foley` skills already map vague requests ("too busy") to field changes. Revision caps, SOW clauses and change-order emails are client contracts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Free; text only.                                                                                                             | read only                                                                 |
| video-delivery-specs    | freelance-motion-skills     | MIT                                           | skip         | `storyboard` sets 9:16, 16:9, 1:1 and 4:5 sizes; `scenes.ts` keeps text clear of the Shorts UI; `critique` measures loudness, silence and music under voice. Broadcast, OOH, ProRes and handover folders do not apply. One open point, not a port: its map reserves about 120 px on the right for TikTok's buttons, wider than OnCue's 90 px side inset, and its own sheet says to confirm against each platform's docs, which this lane could not do.                                                                                                                                                                                                                                                                                                          | Free; text only.                                                                                                             | read only                                                                 |
| brand-motion-guidelines | freelance-motion-skills     | MIT                                           | blocked      | `storyboard/references/theme.md` maps a DESIGN.md's name, colours, typography, radius and spacing into `short.json`, but has no motion row, and `spec.ts` `theme` has no motion key: the fixed kinds hard-code entrance timing (0.55 s default in `render.ts`) and `pop` with a back-out overshoot. Waits on a theme motion setting (an entrance duration scale and an overshoot switch) that storyboard can fill from a brand's motion tokens. Serve513's "eases out, no entrance choreography" line is a project setting, recorded as "turn off for that project", not a reason to skip.                                                                                                                                                                      | Free; text only.                                                                                                             | read only                                                                 |
| shader-glsl             | webgl-animation-skills      | MIT                                           | skip         | `engine/browser/backdrop.mjs` already runs a Three.js layer that is a pure function of time with a seeded RNG; gradient and noise backgrounds overlap `theme.background` `glow`; image transitions overlap `theme.transition` `fade`, `blur` and `3d`. The skill's loops read `THREE.Clock`, which clashes with the OnCue rule that every frame is a pure function of time; easy to rewrite, but nothing here is a look a card explainer lacks, and `art.ts` already steers away from "generic sci-fi glow".                                                                                                                                                                                                                                                    | Free; Three.js.                                                                                                              | read only                                                                 |
| threejs-animation       | webgl-animation-skills      | MIT                                           | skip         | The `threejs` skill and `backdrop.mjs` already give hinge transitions, cards tipping in on cue words and a drifting point field, and that skill rules out decorative 3D objects. GLTF playback, scroll-linked cameras, React Three Fiber and GPU disposal are web-app concerns. Its `clock.getDelta()` loop clashes with the pure-function-of-time rule.                                                                                                                                                                                                                                                                                                                                                                                                        | Free; Three.js, optional R3F.                                                                                                | read only                                                                 |
| particle-system         | webgl-animation-skills      | MIT                                           | skip         | `theme.backdrop` (`backdrop.mjs`) already draws seeded point fields. Its integrator accumulates state with `Math.random()` and frame `dt`, which clashes with the OnCue rule that every frame is a pure function of time. A confetti burst is the only new look; Serve513's DESIGN.md also bans confetti, but that is a project setting (turn off for that project), not the reason for this skip.                                                                                                                                                                                                                                                                                                                                                              | Free; `simplex-noise` from npm for flow fields.                                                                              | read only                                                                 |
| soundtrack              | javascript-animation-skills | MIT                                           | port-feature | `music` skill (`plugins/oncue/skills/music/SKILL.md`) only finds Openverse tracks: it needs the network, warns that any track can draw a copyright claim, does not generate music, and always starts the track at 0 under `capture.ts` `audioGraph`. Port: a "made in code" music source whose score takes `build/timeline.json` scene starts as its tempo map, so every scene change lands on a downbeat with a chord change, rendered offline in the Chromium the engine already runs. Touches `music/SKILL.md`, a new `engine/browser/score.mjs`, `engine/src/capture.ts`, `engine/src/cli.ts`; its sync check's startle flag (over +6 dB at a cut) would add a row to `critique`. No rule clash: the score follows the narration's cuts, never the reverse. | Free and offline; Web Audio in Chromium. Its optional AI-music path (Lyria via OpenRouter) needs a paid key and was not run. | [soundtrack-oncue-compare.png](design-craft/soundtrack-oncue-compare.png) |

## The three `port-reference` candidates

The blueprint asks whether color-motion, shot-composition and beat-sync-editing should become reference files an
OnCue skill reads while it plans and renders. Each was checked for a reader and for what it would add.

- **color-motion.** The reader would be `storyboard`, as a section of `references/theme.md` (its folder holds
  `spec.md` and `theme.md`) beside "derive the rest as tints or shades". It would add hue-tinted neutrals and
  OKLCH mixing. Neither reference video has a palette it would change (Serve513's neutrals are its own DESIGN.md
  tokens, a project setting; OnCue 007's neutrals are already warm-tinted), and its render colour advice measured
  no gain (below). Not enough to change a video: skip.
- **shot-composition.** The readers would be `illustrate` (`references/shot-list.md`, the Camera column) and
  `storyboard` (`references/spec.md`, "Fill the frame"). Both already carry its rules, with safe-area numbers at or
  inside the skill's own. The one thing left, pushing in toward a subject on a thirds point, needs a focus point on
  the `picture` camera (`spec.ts` allows only `move`, `amount` and `cue`), and at the default 12% push a subject at
  one third moves about 2% of the frame width toward the edge. Skip.
- **beat-sync-editing.** The reader would be `music`, which has no `references/` folder yet; it would add a new
  `beat-sync.md` (choose a start offset so a downbeat lands on a scene change). Measured on 007, the cuts already
  land within 40 ms of a strong onset, and the pacing arc would need new narration. Its useful idea, a tempo map
  that puts each cut on a downbeat, is what the soundtrack port carries. Skip.

## Evidence

All rendering used copies in the scratchpad (`design-craft/ref/`) of each video's `short.json`, `words.json`,
`voiceover.mp3`, and 007's `foley.json` and music, with the media workspace engine read-only
(`node dist/cli.js stills|video`). `git -C ~/devbox/media-projects status --short` was empty afterwards.

**soundtrack, OnCue 007** ([soundtrack-oncue-compare.png](design-craft/soundtrack-oncue-compare.png)). Each row is a
spectrogram (40 Hz to 1.2 kHz, log scale, 21.02 s) of the music bed alone; the cyan lines are the three scene
changes from `build/timeline.json` (4.22 s, 8.78 s, 13.66 s).

- Top, before: the Openverse track 007 uses ("Little Tomcat", CC BY 3.0), from 0 s with the engine's 1 s fade in.
  Its chord changes fall where the track has them.
- Bottom, after: iArt's `templates/score.js`, rendered offline in the engine's Playwright Chromium with the three
  scene starts as cues, then mixed by the engine's own `--music` path with the voice and foley. The bass and pad
  bands step at every cyan line: each scene starts on a downbeat with a chord change.
- The pack's `sync-check.mjs` (run on each bed with the cue file) passes both: offsets -20, +40, +30 ms before
  and +10, +10, +20 ms after, no startle. On a busy track it does not separate the two, so the gain claimed is the
  chord change on each cut and a music bed with no download, licence or claim, not tighter onset timing.
- Both full mixes measure -18.0 LUFS integrated (ffmpeg `ebur128`), so the swap does not change the level.
- Caveats: the score flexes its tempo per scene (113.7, 105.3, 98.4 and 71.4 BPM for the four sections), and
  nobody has listened to it; the synthesized music box suits calm and playful tones, not every story.
- Serve513 006 has no music bed, by the maker's choice, so the port changes nothing there unless music is wanted;
  no 006 strip is made.

**color-motion, measured null.** One still from each video was encoded the engine's way (JPEG frames,
`format=yuv420p`, libx264 CRF 18), which reproduces the tags of the published 007 render (`yuvj420p`, full range,
`bt470bg`, transfer and primaries unset), and again converted to Rec.709 limited range. Decoded back and compared
with the source still, mean absolute RGB error was 0.47 (ffmpeg) and 0.50 (macOS Quick Look) for Serve513 and 0.70
and 1.01 for OnCue before, against 3.03, 1.19, 3.49 and 1.76 for the re-encode. The current output already decodes
accurately in both; YouTube's and Instagram's own ingest was not tested.

## Cost per pack

- **motion-design-skills.** Licence MIT (`LICENSE`, Copyright 2026 iart.ai). Keys: none (`grep` finds no API-key
  mention in `skills/`). Network: logo-animation's Lottie recipe loads `@lottiefiles/dotlottie-web` from
  jsDelivr; recipes import Three.js. Paid: after-effects needs Adobe After Effects; remotion-video (motion-recheck's
  row) needs Remotion's company licence for larger companies. README names `iart.ai` 6 times; `skills/` has none.
- **freelance-motion-skills.** Licence MIT. Keys: none. Network: none. Paid: none. README names `iart.ai` 6
  times; `skills/` has none.
- **webgl-animation-skills.** Licence MIT. Keys: none. Network: Three.js (6 files in `skills/` import `three`) and
  `simplex-noise` from npm in particle-system's recipes. Paid: none. README names `iart.ai` 8 times; `skills/` has
  none.
- **javascript-animation-skills.** Licence MIT. Keys: soundtrack's optional AI music needs `OPENROUTER_API_KEY`
  (Lyria, paid per call); the code score needs none. Network: none for the code score. Paid: only the optional
  OpenRouter path. README names `iart.ai` 6 times; `skills/` has none.

## Paid runs

None. No API key was used, no iArt hosted MCP was called, After Effects was not run, and soundtrack's OpenRouter
path was not tried. Nothing was installed outside the scratchpad.

## Where OnCue is already ahead

- Safe areas are built into every layout (`scenes.ts`), not a checklist the model has to remember.
- The backdrop is seeded and a pure function of time (`backdrop.mjs`); iArt's WebGL and particle recipes run on
  clocks and `Math.random()` and would not render the same frame twice.
- Sound effects land on cue words and scene changes by construction (`foley`), which is the sync beat-sync-editing
  and logo-animation ask the editor to do by hand.
- Art prompts already carry a restrained palette and off-centre framing (`art.ts`).
