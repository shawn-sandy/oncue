---
created: 2026-12-20
plan: ../../plans/test-iart-skills-against-oncue.md
---

# Roadmap: what OnCue's next version should take from iArt's skills

All 57 skills in iArt's 19 open-source packs were read and given one verdict each. This page collects every item
worth acting on. The detail, the licences and the costs are in the five lane docs:
[motion-recheck](motion-recheck.md), [short-form](short-form.md), [explainer-data](explainer-data.md),
[design-craft](design-craft.md) and [commerce-web](commerce-web.md).

| Verdict          | Skills | Meaning                                              |
| ---------------- | ------ | ---------------------------------------------------- |
| `use`            | 0      | Install the skill as it is                           |
| `port-feature`   | 7      | Build the capability in OnCue's engine               |
| `port-rule`      | 3      | Add a rule to an OnCue skill                         |
| `port-reference` | 8      | Add a reference file to an OnCue skill               |
| `blocked`        | 8      | Waits on a capability OnCue does not have            |
| `skip`           | 31     | Already covered, out of scope, or clashes with OnCue |

`node --test docs/devrelay/iart-skills/coverage.test.mjs` fails if any skill is missing, listed twice, or has a
verdict outside these six, or if the counts in this table stop matching the lane docs.

## How to read the evidence

Each image is a strip: the top row is the reference video as it is, the bottom row is the same beats with the
idea applied. No `port-feature` exists in OnCue yet, so no "after" row is a render from today's engine. Each item
says how its "after" was made:

- **Unmodified engine**: rendered by the engine as it is, from an edited copy of the video's `short.json`.
- **Patched scratch engine**: rendered by a scratch copy of the engine with a small change. The repo's engine
  was not touched.
- **Emulated**: each frame is a separate render from the unmodified engine, set to the value the feature would
  show at that moment.
- **Mock-up**: drawn over real engine stills by a scratch script.

Some strips use a test variant of a reference video (a beat changed to another kind first). The lane doc says so
where it applies.

## 1. Features to build (`port-feature`), ranked

Ranked by gain for the work: the cheapest changes with a clear visible gain come first. Paths are under
`plugins/oncue/`. Every engine change also needs `engine/dist/` rebuilt and committed.

| Rank | Feature                                         | From skill (pack)                                        | Files it would touch                                                                                                                                                                                                                    | Size   | Evidence                                                                                                                                                                           | How the "after" was made                                                                                    |
| ---- | ----------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1    | `dim` allowed in `html` beats                   | diagram-animation (explainer-video-skills)               | `engine/src/spec.ts` (`FX_NAMES`), `engine/test/html-scene.test.mjs`, `skills/effects/SKILL.md`, `skills/storyboard/references/spec.md`                                                                                                 | Tiny   | [diagram-animation-oncue-compare.png](explainer-data/diagram-animation-oncue-compare.png)                                                                                          | Patched scratch engine (one word added to `FX_NAMES`; `render.ts` already draws `dim`)                      |
| 2    | Count-up numbers, `data-fx="count"`             | chart-animation (motion-skills)                          | `engine/src/render.ts` (`Fx`, `FX_SET`, a `count` case), `engine/src/spec.ts` (`FX_NAMES`), `skills/storyboard/references/spec.md`, `skills/effects/SKILL.md`                                                                           | Small  | [chart-animation-serve513-compare.png](motion-recheck/chart-animation-serve513-compare.png)                                                                                        | Emulated                                                                                                    |
| 3    | `spotlight` focus mark on `screen` beats        | product-demo-video (ecommerce-video-skills)              | `engine/src/spec.ts` (the `mark` union and its check), `engine/src/scenes.ts` (`screenBody`), `engine/src/deck.ts`, `skills/storyboard/references/spec.md`, `skills/visuals/SKILL.md`                                                   | Small  | [product-demo-video-serve513-compare.png](commerce-web/product-demo-video-serve513-compare.png)                                                                                    | Patched scratch engine, on a test variant (a Serve513 beat made a `screen` beat, names blurred)             |
| 4    | Landscape `cta` that leaves room for end screen | youtube-intro-outro (youtube-video-skills)               | `engine/src/spec.ts` (`WIDE`), `engine/src/scenes.ts` (the `.wide` cta rules), `engine/src/deck.ts`, `skills/storyboard/references/spec.md`, `skills/storyboard/SKILL.md`                                                               | Small  | [youtube-intro-outro-serve513-compare.png](short-form/youtube-intro-outro-serve513-compare.png)                                                                                    | Mock-up (an `html` beat with YouTube's end-screen areas drawn over it)                                      |
| 5    | Opt-in burned-in captions from `words.json`     | caption-animation (tiktok-video-skills)                  | `engine/src/spec.ts` (a theme key), `engine/src/render.ts`, `engine/src/scenes.ts` (a caption band; content rises about 100 px), `skills/storyboard/references/spec.md`, `skills/explainer-video/references/interview.md`               | Medium | [caption-animation-serve513-compare.png](short-form/caption-animation-serve513-compare.png), [caption-animation-oncue-compare.png](short-form/caption-animation-oncue-compare.png) | Mock-up (caption pages laid over engine stills)                                                             |
| 6    | Music made in code, scored to the scene changes | soundtrack (javascript-animation-skills)                 | `skills/music/SKILL.md`, a new `engine/browser/score.mjs`, `engine/src/capture.ts`, `engine/src/cli.ts`, and a row in `skills/critique`                                                                                                 | Medium | [soundtrack-oncue-compare.png](design-craft/soundtrack-oncue-compare.png)                                                                                                          | Scratch render of the skill's own score in Chromium; the strip is a spectrogram with a line per cut         |
| 7    | `layers[]` on `picture` beats                   | generative-illustration (generative-illustration-skills) | `engine/src/spec.ts` (`PictureScene`, `loadSpec`), `engine/src/scenes.ts`, `engine/src/deck.ts`, `engine/src/art.ts`, `skills/storyboard/references/spec.md`, `skills/illustrate/SKILL.md`, `skills/illustrate/references/shot-list.md` | Large  | [generative-illustration-oncue-compare.png](motion-recheck/generative-illustration-oncue-compare.png)                                                                              | Unmodified engine, as an `html` beat holding cut-outs from the video's own cover art; nothing was generated |

Notes that change how to build them:

- **Rank 1** is a bug-sized fix as much as a feature: the checker refuses an effect the renderer already draws.
- **Rank 2 and Serve513.** That project bans celebratory counters. That is a project setting, so the feature ships
  and stays off for that project.
- **Rank 5** needs no transcription service. OnCue already has word timings, so the skill's Whisper step is not
  needed. Its per-word pop should be switchable, for projects that ban entrance motion.
- **Rank 6 is the least proven.** Nobody has listened to the score. The strip shows a chord change at each cut, not
  better timing: the existing Openverse track on 007 already passes the skill's own sync check. Only 007 was
  tested, because 006 has no music.
- **Rank 7** showed three things the feature must not do: leave the first frame empty, drop the brand mark, or
  lose the picture's edge bleed. Each layer is also one more generated picture in the `illustrate` budget.

## 2. Rules to add (`port-rule`), by target skill

| Target skill | Rule                                                                                                                            | File to edit                                                                          | From skill (pack)                        | Evidence                                                                                  | How the "after" was made                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `storyboard` | The first beat's main graphic is on screen from frame 0, whatever its kind. No more than about 4 s pass without a new entrance. | `skills/storyboard/SKILL.md` (section 2)                                              | short-form-video (tiktok-video-skills)   | [short-form-video-serve513-compare.png](short-form/short-form-video-serve513-compare.png) | Unmodified engine                                                            |
| `illustrate` | Adjacent picture beats do not move the same way: alternate in and out, and vary the pan direction.                              | `skills/illustrate/SKILL.md` (section 3), `skills/illustrate/references/shot-list.md` | photo-slideshow (ecommerce-video-skills) | [photo-slideshow-serve513-compare.png](commerce-web/photo-slideshow-serve513-compare.png) | Unmodified engine, on a test variant (two Serve513 beats made picture beats) |
| `story`      | In a promo, the CTA's words return the hook's promise.                                                                          | `skills/story/references/purposes/promote.md`, `skills/storyboard/SKILL.md`           | ad-creative-video (ad-video-skills)      | [ad-creative-video-oncue-compare.png](commerce-web/ad-creative-video-oncue-compare.png)   | Unmodified engine, from an edited copy of 007's `short.json`                 |

## 3. Reference files to add (`port-reference`), by target skill

Each file is adapted prose and keeps iArt's copyright and MIT notice at its foot. None needs an engine change.

| Target skill | New file                                          | What it holds                                                                                   | From skill (pack)                             | Evidence                                                                                              |
| ------------ | ------------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `effects`    | `skills/effects/references/motion-principles.md`  | Numbers for stagger, duration by size and how much may move at once                             | animation-principles (motion-skills)          | [animation-principles-serve513-compare.png](motion-recheck/animation-principles-serve513-compare.png) |
| `effects`    | `skills/effects/references/cue-timing.md`         | Structure leads its word by about six frames; a new fact lands on the word                      | talking-head-b-roll (motion-skills)           | [talking-head-b-roll-serve513-compare.png](motion-recheck/talking-head-b-roll-serve513-compare.png)   |
| `effects`    | `skills/effects/references/hand-drawn.md`         | Draw order for a sketch look: outline before fill, shaft before arrowhead, one wipe direction   | whiteboard-animation (explainer-video-skills) | [whiteboard-animation-oncue-compare.png](explainer-data/whiteboard-animation-oncue-compare.png)       |
| `effects`    | `skills/effects/references/motion-comfort.md`     | Which transitions and backdrops can make viewers feel sick, in three tiers (also for `threejs`) | accessible-animation (web-animation-skills)   | [accessible-animation-serve513-compare.png](commerce-web/accessible-animation-serve513-compare.png)   |
| `storyboard` | `skills/storyboard/references/motion-language.md` | One motion language per video, mapped to `theme.transition`, `data-fx` and `data-dur`           | motion-art-direction (motion-skills)          | [motion-art-direction-serve513-compare.png](motion-recheck/motion-art-direction-serve513-compare.png) |
| `storyboard` | `skills/storyboard/references/isometric.md`       | True isometric axes, one light, build bottom-up, for stack and architecture beats               | isometric-animation (explainer-video-skills)  | [isometric-animation-oncue-compare.png](explainer-data/isometric-animation-oncue-compare.png)         |
| `story`      | `skills/story/references/shapes/recap.md`         | A "by the numbers" story shape: context first, stats in rising order, the biggest held longest  | wrapped-video (explainer-video-skills)        | [wrapped-video-serve513-compare.png](explainer-data/wrapped-video-serve513-compare.png)               |
| `codecast`   | `skills/codecast/references/repo-source.md`       | How to read a whole repository as a source, with a facts file and real command output           | repo-launch-video (motion-skills)             | [repo-launch-video-oncue-compare.png](motion-recheck/repo-launch-video-oncue-compare.png)             |

All eight "after" rows came from an unpatched engine, from an edited copy of the video's `short.json`. Known
limits, from the lane docs:

- **talking-head-b-roll** and **wrapped-video**: the visible gain is small.
- **repo-launch-video**: a `code` beat does not grow to fill a portrait frame, so the "after" leaves the lower
  frame empty.
- **whiteboard-animation**: its pacing rule must be capped to the beat's length. Uncapped, the first render left
  the last shape half drawn.
- `skills/effects/` has no `references/` folder yet, and it would gain four files. `skills/effects/SKILL.md` needs
  a pointer to each.

## 4. Skills to use as they are (`use`)

None, so there are no install lines.

No iArt skill can be installed and used inside an OnCue video as it is. Each one either renders with its own
engine (Remotion, GSAP, a canvas page or Manim), which OnCue cannot place in a beat, or is prose guidance that
only helps once it is rewritten in OnCue's terms. The useful parts are the ports above.

## 5. Blocked, by the capability each waits on

| Missing capability                                                                  | Skills waiting on it                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A clip beat: a beat that plays a short MP4 or camera footage in place of a scene    | lower-thirds (motion-skills), remotion-video (motion-skills), javascript-animation (motion-skills), manim (manim-skills), lottie-animation (web-animation-skills), talking-head (talking-head-skills) |
| A map scene: places projected onto an openly licensed basemap, with a camera inside | map-animation (map-animation-skills)                                                                                                                                                                  |
| A theme motion setting: an entrance duration scale and an overshoot switch          | brand-motion-guidelines (freelance-motion-skills)                                                                                                                                                     |

- **The clip beat unblocks six skills.** It is the largest single capability gap this evaluation found.
- **talking-head also waits on a consent-and-disclosure gate**, and it clashes with an OnCue rule
  (`skills/visuals/SKILL.md`: never generate a real person). It was read only; no footage was made. The lane doc
  recommends not offering AI talking-head footage in the next version.
- **The theme motion setting** would also give projects such as Serve513 one switch for "no entrance
  choreography", which several ports above otherwise handle one by one.

## 6. Where OnCue is already ahead

These came out of the `skip` rows. Each is something an iArt skill teaches that OnCue already does, often more
strictly.

- **Timing from the real recording.** Entrances land on words from `words.json`. iArt's explainer estimates 2.3
  words a second.
- **Every frame is a pure function of time.** Several iArt skills (shader-glsl, threejs-animation,
  particle-system, launch-video, ascii-animation) animate from a running clock or random numbers, which would
  break OnCue's frame capture.
- **Safe areas.** The portrait insets in `engine/src/scenes.ts` already sit inside iArt's 9:16 numbers (measured
  in the design-craft lane).
- **Opening and sound.** The video opens on its cover from frame 0 and the title hit plays on the headline's cue
  (`cover`, `engine/src/foley.ts`).
- **Music sync.** On 007, all 3 cuts already land within 40 ms of a strong onset, by iArt's own sync check.
- **Colour.** OnCue's MP4 decodes within 0.5 to 1.0 mean RGB error of its source still; a Rec.709-tagged re-encode
  did not beat it.
- **Screen recordings.** `screen` beats already zoom to a region on a word, ring it, show a tap and blur private
  data. The iArt skill has no blur.
- **Honest content.** `story` already forbids invented quotes and takes prices and dates from sources.
- **Drawn lines and static-first design.** `draw` already draws strokes on a cue, and an `html` beat is already
  "design the still frame first, then decide when things arrive".

One idea from a skipped skill is worth keeping in mind: iArt's explainer-video carries an element from one beat
into the next. OnCue has nothing like it. It was not tested, so it is a note, not a verdict.

## Tools that are not MIT

Every pack's `LICENSE` is MIT, and every `port-*` item above is prose or code written for OnCue, so none of the
ports needs any of these. They matter only if someone runs an iArt skill as written.

| Tool                                | Terms                                                      | Skills that need it as written                                                                                                                                                                                              |
| ----------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Remotion                            | Company licence (free for individuals and small companies) | chart-animation, repo-launch-video, short-form-video, caption-animation, youtube-intro-outro, wrapped-video, product-demo-video, photo-slideshow, ad-creative-video; optional in diagram-animation and whiteboard-animation |
| GSAP                                | GSAP's own licence                                         | diagram-animation, whiteboard-animation, isometric-animation, youtube-intro-outro (web variant)                                                                                                                             |
| OpenRouter (image and music models) | Paid key                                                   | generative-illustration, soundtrack (optional AI-music path)                                                                                                                                                                |
| ElevenLabs                          | Paid key                                                   | talking-head-b-roll (or whisper.cpp), talking-head                                                                                                                                                                          |
| fal                                 | Paid key                                                   | talking-head                                                                                                                                                                                                                |
| Adobe After Effects                 | Paid                                                       | map-animation, after-effects                                                                                                                                                                                                |
| Google Earth Studio                 | Google's terms                                             | map-animation                                                                                                                                                                                                               |
| Lottie animation files              | Each file has its own licence                              | lottie-animation                                                                                                                                                                                                            |

No paid run was made in this evaluation, and nothing iArt was installed.

## Open points

- The word-timing check (`check --words`) already fails on both reference videos, because the recorded narration
  differs from the written text. It is not caused by this work; the lanes rendered with the plain check.
- TikTok's right-hand button column is about 120 px in iArt's map, against OnCue's 90 px side inset. It was not
  checked against TikTok's own documentation.
- One strip shows a real Serve513 app screen with names blurred
  ([product-demo-video-serve513-compare.png](commerce-web/product-demo-video-serve513-compare.png)). Swap it for
  a mock screen if client screens should stay out of this repo.
