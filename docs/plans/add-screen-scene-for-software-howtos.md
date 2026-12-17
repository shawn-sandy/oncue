---
status: completed
type: feature
created: 2026-12-17
effort: high
workflow: never
artifact-url: https://claude.ai/artifact/5jYAYfcxus4wiRVJbTEZMo
glance: The Serve513 "two Back buttons" test (media-projects PR 33) showed OnCue can make a software how-to today, but only by hand-cropping every screenshot and hand-writing html beats with SVG rings, which also hid the cover wash. A `screen` scene kind takes one real screenshot and, on cue words, zooms the camera to a named region and rings or taps the control there, in the video and the deck.
---

# Plan: Teach any software feature from one real screenshot with a `screen` scene

## Objective

A storyboard can show a real app screenshot as a `screen` beat that starts on the whole screen, then on each cue word moves the camera to a named region and draws a ring (or a tap) around the control there, readable in a 9:16 Short even when the screenshot is a wide desktop capture. Done when: rebuilding Serve513 episode 011's beats 2 to 6 as `screen` beats from the four uncropped screenshots renders, with no html, a video where each Back button fills at least a third of the frame width when its ring lands, and the cover wash shows around the screen.

## Context

The test video (shawn-sandy/media-projects#33, `projects/serve513/scripts/011-s-two-back-buttons/`) needed five hand-written `html` beats: a Python step cropped each screenshot, embedded the crop as a `data:` JPEG, and placed SVG rings by pixel coordinates measured by eye. Wide desktop screenshots letterboxed into a 1080-wide frame were unreadable until cropped. The html beats also painted an opaque `.st-frame`, hiding `theme.wash` until the CSS was patched.

The engine already has the parts: `picture` beats move a camera over a full-frame image as a pure function of time (`render.ts` `camera()`, `data-cam`), `image` beats letterbox a real picture with cue timing, `code` beats spotlight lines on `focusCue`, and `data-fx="draw"` strokes SVG. A `screen` beat combines them: an image beat whose camera targets regions instead of moving freely.

Risks: camera maths drifting from the ring overlay (mitigate: rings live in the same transformed layer as the image, so they share one transform); PII in screenshots (mitigate: a `blur` list applied by sharp at copy time, so nothing unblurred reaches `build/` or the deck); deck parity (mitigate: the deck shows the still for the last focus, not motion).

## Decisions

- New scene kind `screen`, not new fields on `image`: its layout fills the frame below the title and its camera needs regions, which `image` cannot express without changing its contract.
- Regions are in the screenshot's own pixels (`box: [x, y, w, h]`), so they can be read off the file in any image viewer; the engine scales them.
- Moves: each focus says how the camera gets there: `zoom` (default, an eased push in to the box) or `scroll` (the picture slides up at the current zoom, like a page scrolling, until the box is in view). A full-page screenshot taller than the frame starts at its top, so a `scroll` focus on a control below the fold reads as the volunteer scrolling down.
- Marks: `ring` (default), `tap` (a ring plus a short ripple at the box centre), `none` (zoom only).
- Blur boxes are applied when the engine copies the picture, never in the browser, so the deck and stills can never show the unblurred pixels.
- No video clips in this plan; recordings stay a follow-up.

## Files

- plugins/oncue/engine/src/spec.ts (modified) — `ScreenScene` type, `ScreenFocus`, `blur`; validation in `loadSpec`
- plugins/oncue/engine/src/cues.ts (modified) — cue slots `screen` and `focus0..n`
- plugins/oncue/engine/src/scenes.ts (modified) — `screen` markup, copy with blur, transparent frame
- plugins/oncue/engine/src/render.ts (modified) — region camera keyed to focus cues, ring and tap marks in the camera layer
- plugins/oncue/engine/src/deck.ts (modified) — still slide cropped to the last focus with its ring
- plugins/oncue/engine/src/scenes.ts (modified) — warn when an html beat paints an opaque full-frame background over a `theme.wash`
- plugins/oncue/engine/test/screen.test.ts (new) — spec validation, region maths, blur
- plugins/oncue/engine/examples/screen/ (new) — a small example spec and screenshot
- plugins/oncue/skills/storyboard/references/spec.md (modified) — `screen` row and fields
- plugins/oncue/skills/visuals/SKILL.md (modified) — screenshots of an app become `screen` beats; how to measure boxes and blur
- README.md, plugins/oncue/.claude-plugin/plugin.json (modified) — changelog and version

## Steps

1. [x] Add `ScreenScene` to `spec.ts`: `{ kind: "screen", kicker, title, src, alt, screenCue?, focus: ScreenFocus[] (1–6), blur?: [x,y,w,h][], caption?, captionCue? }` with `ScreenFocus = { box: [x,y,w,h], cue: Cue, mark?: "ring" | "tap" | "none", move?: "zoom" | "scroll", zoom?: "fit" | number, label? }`. Validate in `loadSpec`: PNG or JPEG like `image`, every box inside the picture's real size, focus cue words present in the beat's `vo` (same rule as other cues). Why: a storyboard can name regions on a real screenshot and `check` catches a bad box before any render. Verify: `npm run engine:test` passes new cases for an out-of-bounds box, a missing cue word and a valid spec.
2. [x] Copy the screenshot in `scenes.ts` with sharp, applying each `blur` box (Gaussian, strong enough to make text unreadable) before resizing, and write the `screen` markup: one camera layer holding the `<img>` and an SVG overlay sized to the picture, one ring path per focus, a transparent `.scene` background so `theme.wash` shows. Why: the screenshot reaches every output already blurred and the wash is never covered. Verify: `stills` on the example shows the blur in `build/` frames and the wash around the screen.
3. [x] In `render.ts`, drive the camera from the focus list: before the first focus cue the whole screenshot fits the area under the title; on each focus cue it eases (about 0.6 s) to a scale and offset that fit that box with margin; a `scroll` focus keeps the current scale and slides the picture vertically (about 0.8 s, eased like a page scroll) until the box sits in the area, and a screenshot taller than the area starts at its top rather than fitted whole (`zoom: "fit"`, or a fixed factor), capped so the box never exceeds the area; the ring draws 0.2 s after the move settles; `tap` adds a ripple. Keep it a pure function of time. Why: the control each line names is large and marked when the narrator says it. Verify: `stills --at` on each focus cue time shows the box filling the area and its ring drawn; two runs produce identical frames.
4. [x] In `deck.ts`, render a `screen` beat as the picture cropped to its last focus box with margin, the ring drawn as a shape, title and caption as on `image` slides. Why: the deck stays a faithful still of the video. Verify: `npm run example:deck` on the screen example opens with the crop and ring in place.
5. [x] Add a fit-guard warning in `scenes.ts`: when `theme.wash` is set and an html beat's frame or any element covering 90% or more of the frame paints an opaque background, print `warning: scene N (html) covers the cover wash`. Why: the 011 test hid the wash without any signal. Verify: a test spec with an opaque `.st-frame` prints the warning; one with a transparent frame does not.
6. [x] Document it: a `screen` row in `storyboard/references/spec.md` with fields, limits and an example; in `visuals/SKILL.md`, route a real app screen to a `screen` beat, explain measuring boxes in the screenshot's pixels, and require `blur` for emails, names and tokens. Add the example under `engine/examples/screen/`. Why: the skills pick `screen` without being told. Verify: `npm run validate` passes and the spec row matches `spec.ts`.
7. [x] Rebuild Serve513 episode 011's beats 2 to 6 as `screen` beats from the four uncropped screenshots (beat 3 zooms to the top Back; beat 5 scrolls down the Confirm screen to the bottom Back on "scrolls") on a scratch copy (not committed to media-projects) and render the video. Why: proves the objective on the case that motivated it. Verify: frames at each ring time show the Back button at a third or more of the frame width, ringed, with the wash visible; no beat is `html`.
8. [x] Bump `plugin.json` to the next minor version, add the changelog entry to `README.md`, run `npm run build` in the engine and commit `dist/`. Why: skills run without a build and the release workflow needs the entry. Verify: `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` all pass.

## Tests

Tier 1 — This plan changes application code
- Objective: episode 011 rebuilt with `screen` beats. File: plugins/oncue/engine/test/screen.test.ts; Type: smoke; Asserts: a spec with a 1280×727 screenshot and a focus box on the top-right Back button renders a frame at that cue where the box spans at least 360 px of the 1080 px width; Run: npm run engine:test
- Unit: spec validation. File: plugins/oncue/engine/test/screen.test.ts; Targets: loadSpec; Key cases: box outside the picture, zero-size box, focus cue not in vo, more than 6 focuses, SVG source rejected
- Unit: region camera. File: plugins/oncue/engine/test/screen.test.ts; Targets: the focus-to-transform function; Key cases: fit a small box, cap at the area size, scroll keeps the scale and only changes the vertical offset, a tall picture starts at its top, before first cue shows the whole picture, between cues eases monotonically
- Integration: blur. File: plugins/oncue/engine/test/screen.test.ts; Targets: the copy step; Key cases: pixels inside a blur box differ from the source, pixels outside match

## Acceptance Criteria

- [x] A `screen` beat with a wide desktop screenshot shows its first focus region at a third or more of a 9:16 frame's width when that cue lands, with a ring drawn round it.
- [x] A `scroll` focus on a control below the visible part of a tall screenshot slides the page up on its cue word until the control is in view, without changing the zoom.
- [x] Before the first focus cue the whole screenshot is visible, so the viewer sees where the control sits.
- [x] A box outside the picture, or a focus cue word missing from the beat's narration, fails `check` with a message naming the field.
- [x] Pixels inside a `blur` box are unreadable in the stills, the video and the deck.
- [x] `theme.wash` shows around `screen` beats, and an html beat that covers it prints a warning.
- [x] The deck's slide for a `screen` beat shows the last focus region with its ring.
- [x] Existing example specs render unchanged.

## Verification

Run `npm run validate`, `npm run engine:typecheck` and `npm run engine:test`. In the engine folder, render `examples/screen` with `stills` at each focus cue and open the frames, then `example:deck` and open the slide. Then rebuild episode 011 as in step 7, render the full video with its existing `words.json` and voiceover, and watch it: each Back button should be large, ringed on its word, and the cover wash visible throughout. Finally render the Gleaner example and compare its stills with the previous version to confirm nothing else moved.

## Next Steps

- Capture skill: walk a web app and save screenshots with element boxes
  Turns "make a tutorial for this flow" into screenshots plus `screen` beats with boxes filled in, the way Codecast reads a PR.
  ```text
  In shawn-sandy/oncue, plan a `capture` skill: given a URL and a list of steps, drive the page with Playwright or agent-browser, save a screenshot per step, record the bounding box of each named control, blur emails, names and tokens, and write `screen` beats into short.json. Use the `screen` scene kind from docs/plans/add-screen-scene-for-software-howtos.md.
  ```
- Clip beats for screen recordings
  Play a trimmed, muted, sped-up screen recording, stepped frame by frame so capture stays deterministic.
  ```text
  In shawn-sandy/oncue, plan a `clip` scene kind that plays a trimmed screen recording (mp4) inside a beat, seeking the video per frame so render stays a pure function of time, with optional speed and a focus box like `screen` beats.
  ```
- Cover layers that move separately
  Let a cover's screenshot layer fly in on the first frame while the art holds, as asked for in episode 011.
  ```text
  In shawn-sandy/oncue, plan letting cover.json carry a positioned, rotated `sheet` layer (a real screenshot drawn as paper) that enters on the opening with its own motion, separate from the art plate.
  ```
- Tutorial story shape (wish list)
  Numbered steps, a recap and a "now you try it" ending, on top of the explainer shape's how-to hook.

## Unresolved Questions

- Should `zoom: "fit"` leave the title on screen during a zoom, or let the screenshot take the whole frame while zoomed?
- Is six focuses per beat enough for longer flows, or should long flows always split into several beats?

## Resources

- shawn-sandy/media-projects#33 — the hand-built test episode this plan replaces with a scene kind.
- shawn-sandy/oncue#125 — the review-page gate added after the same test.
