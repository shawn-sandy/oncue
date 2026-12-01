---
status: completed
modified: 2026-11-30
type: feature
created: 2026-11-30
repo-name: oncue
workflow: never
artifact-url: https://claude.ai/artifact/GmQCatVGKseos22SPLDqAV
issue: https://github.com/shawn-sandy/oncue/issues/43
glance: OnCue videos look flat because the only background motion is three blurred lights drifting on a loop, unrelated to what is said. A Three.js layer that travels to a new place on every scene change and pulses on every cue word makes the video move with the voice. We will know it worked when a frame just after a cue word differs from the same frame with the layer off, the same frame renders identically twice, and the deck is unchanged.
---

# Plan: Add a beat-driven Three.js backdrop to OnCue videos

## Objective

Add `theme.backdrop` to `short.json`, `none` (default) or `space`. With `space`, the video draws a Three.js layer behind the cards: the camera travels to a new point in space at each scene start, every cue word fires a pulse (the scene's crystal swells, a ring expands, the particles brighten), and the visible scene tilts slightly with the camera. Every frame stays a pure function of time, and the deck and every spec without the key render exactly as today.

## Context

The person found OnCue videos bland and reading as AI-made. Today the only ambient motion is three blurred `.blob` lights that drift on sine loops (`render.ts` `setup`, the `blobs.forEach` block), with no link to the narration.

`docs/proposals/add-3d-video-effects.md` (and its authoritative prompt `docs/prompts/proposal-add-3d-video-effects.md`, 2026-11-09) proposed CSS 3D entrances first, then an ambient Three.js `particles`/`shapes` backdrop. Neither has shipped. On 2026-11-30 the person chose a different direction: a backdrop driven by the timeline (scene starts and cue times), not ambient drift. That replaces the proposal's phase 2. Its phase 1 (CSS entrances) is not part of this plan.

A spike on 2026-11-30 validated the approach on the Gleaner example (`examples/gleaner`, 1080x1920, three r187, Playwright Chromium with SwiftShader):

- 90 ms per frame with the layer, against about 52 ms without it (the proposal's measurement), so about 1.8x render time.
- The same `t` rendered twice gave byte-identical PNGs.
- Crystals placed 26 units apart collided with the camera path on scene changes. 40 units apart with the crystal at `(±5, -6, -12)` from its anchor cleared it.
- `three.module.js` imports `three.core.js` as an ES module, which Chromium blocks on `file://` unless launched with `--allow-file-access-from-files`.
- The spike source is at `/private/tmp/claude-501/-Users-shawns-work-repos-oncue--claude-worktrees-threejs-video-animations-b3a688/06962295-aeb8-4847-9587-62a20a4a200f/scratchpad/spike/backdrop.js`. The scratchpad can be cleared, so the plan restates what the module must do rather than depending on that file.

Risks:

- Software WebGL. Chromium deprecated the automatic SwiftShader fallback; `--enable-unsafe-swiftshader` keeps it working today. If a host has no WebGL, the page must fail fast with a clear message, not hang for the 15 s ready timeout.
- `--allow-file-access-from-files` relaxes a protection. It is passed only when the scenes page uses the backdrop, and the page loads nothing remote.
- Readability. Cards are opaque, so text contrast does not change, but a busy layer can distract. Particle opacity stays at or under 0.8 and the crystal sits off-centre.
- Render time grows about 1.9x (the full Gleaner video took 148 s with `space` against 77 s without, measured 2026-11-30), more on long 16:9 videos. The value is opt-in and the cost is documented.

## Decisions

- One value, `space`, besides `none`. A second look can be added later; shipping one keeps the module small. Chosen over the proposal's `particles`/`shapes` pair.
- Opt-in, default `none`. Specs without the key must render byte-identical scenes pages, the same rule every theme key follows.
- The layer is video only, like `theme.background`. `deck.ts` reads named fields only, so it needs no change.
- The pure timing math (which scene, how far through the camera move, pulse strength) lives in `engine/browser/beat.mjs`, an import-free `// @ts-check` module, so `node --test` can unit-test it without a browser or three.
- The Three.js drawing lives in `engine/browser/backdrop.mjs` (`// @ts-check`, JSDoc types), not `src/`, because `tsconfig.json` compiles `src/` to CommonJS and `render.ts` must stay a plain script with no imports. Both files are copied next to `scenes.html` with `three.module.js` and `three.core.js`, only when the value is `space`.
- `render.ts` owns frame order: its `renderAt` calls `window.drawBackdrop(t)` last, so the card tilt the backdrop appends lands after `render.ts` set each scene's transform. The fit guard already runs before the first `renderAt`, so the tilt never inflates it.
- Boot: `render.ts` waits for the backdrop's `oncue-backdrop` event (or a flag set before it was listening) when `scenes.html` carries the backdrop script, then sets `window.ready`. The backdrop sets `window.bootError` on any failure, and `capture.ts` throws it at once.
- `launchOptions(env, webgl)` adds `--allow-file-access-from-files` and `--enable-unsafe-swiftshader` only when `webgl` is true, so the default launch and its existing tests do not change. `open` passes `webgl` when `backdrop.mjs` sits beside `scenes.html`.
- `three` joins `dependencies` at `^0.187.0`: unlike Playwright, nothing preinstalls a matched version.
- No timers or `requestAnimationFrame` in either module. A seeded RNG places particles, and every position, rotation and opacity is computed from `t` and `window.TIMELINE`.
- The plan is red-green-verify: the engine has a `node --test` suite and this changes application source. No SHIP phase: committing and opening a pull request were not asked for.

## Files

- plugins/oncue/engine/test/backdrop.test.mjs (new) — validation, scenes-page, beat-math, browser determinism and boot-failure tests
- plugins/oncue/engine/test/capture.test.mjs (modified) — `launchOptions` cases with `webgl` true
- plugins/oncue/engine/browser/beat.mjs (new) — pure scene, move and pulse math for the backdrop
- plugins/oncue/engine/browser/backdrop.mjs (new) — the Three.js layer, the card tilt and `window.drawBackdrop`
- plugins/oncue/engine/src/spec.ts (modified) — `BACKDROPS`, `Theme.backdrop`, `Look.backdrop`, `checkTheme` choices
- plugins/oncue/engine/src/scenes.ts (modified) — copy the browser modules and three, add the module script when `space`
- plugins/oncue/engine/src/render.ts (modified) — call `drawBackdrop` last in `renderAt`, wait for the backdrop at boot
- plugins/oncue/engine/src/capture.ts (modified) — `launchOptions(env, webgl)`, fail fast on `bootError`
- plugins/oncue/engine/package.json (modified) — `three` in `dependencies`
- plugins/oncue/engine/package-lock.json (generated) — from `npm install three`
- plugins/oncue/engine/dist/spec.js (generated) — `npm run build`
- plugins/oncue/engine/dist/scenes.js (generated) — `npm run build`
- plugins/oncue/engine/dist/render.js (generated) — `npm run build`
- plugins/oncue/engine/dist/capture.js (generated) — `npm run build`
- scripts/validate.mjs (modified) — require `browser/beat.mjs` and `browser/backdrop.mjs` in the engine file check
- plugins/oncue/skills/storyboard/references/spec.md (modified) — a `backdrop` row in the theme table and the updated error text
- plugins/oncue/skills/storyboard/references/theme.md (modified) — map "3D", "depth", "cinematic", "space" to `backdrop: space`
- plugins/oncue/skills/animate-short/SKILL.md (modified) — describe the layer and its longer render in "What the animation does"
- plugins/oncue/skills/setup/SKILL.md (modified) — one check that a `space` still renders non-blank (WebGL available)
- plugins/oncue/.claude-plugin/plugin.json (modified) — version 1.13.0 to 1.14.0
- README.md (modified) — `### 1.14.0` changelog entry

## Steps

### Phase: RED

1. [x] Write `test/backdrop.test.mjs` with the validation and scenes-page tests: `theme.backdrop: "wobble"` fails `loadSpec` with `short.json theme.backdrop: must be one of none, space`; the Gleaner `scenes.html` is byte-identical with the key unset and set to `none`, and neither copies `three.module.js`; with `space`, `three.module.js`, `three.core.js`, `beat.mjs` and `backdrop.mjs` sit beside `scenes.html` and the page carries `<script type="module" src="backdrop.mjs">`. Why: these pin the opt-in contract before any code exists. Verify: `npm run build && node --test test/backdrop.test.mjs` fails on the `wobble` and `space` cases, not on a syntax or import error.
2. [x] Add the beat-math unit tests to `test/backdrop.test.mjs`, importing `../browser/beat.mjs`: on a hand-written timeline, `sceneAt` returns the last scene whose `start` is at or before `t`; `move` is 0 before `start - 0.35`, 1 at `start + 0.55` and strictly between in between, and 1 throughout scene 0; `pulse` is 0 before the first cue, above 0.9 at a cue, under 0.05 1.5 s after it, and never above 1.4 when cues stack. Why: the beat timing is the feature, and it must be provable without a browser. Verify: the run fails with a module-not-found error for `beat.mjs` and nothing else.
3. [x] Add the browser tests to `test/backdrop.test.mjs`, skipping with the reason when `launchBrowser` from `test/helpers/browser.mjs` cannot start, like `capture-smoke.test.mjs`: with `space`, a still at 0.1 s after a Gleaner cue differs from the same still with `none`; the same `t` rendered twice is byte-identical; a scenes page with `three.core.js` deleted makes `renderStills` reject with a message naming the backdrop in under 5 s. Add cases to `test/capture.test.mjs` asserting `launchOptions(env, true)` includes both flags with and without `ONCUE_CHROMIUM_PATH`, and `launchOptions(env)` is unchanged. Why: determinism and fast failure are the two properties capture depends on. Verify: the new browser and `launchOptions` cases fail, and every existing test in `test/capture.test.mjs` still passes.

### Phase: GREEN

4. [x] Add `BACKDROPS = ["none", "space"]` to `src/spec.ts`, `backdrop?: Backdrop` to `Theme`, `backdrop` to `Look` (default `none`), and `backdrop: BACKDROPS` to the `checkTheme` choices. Why: the key is validated like every theme key. Verify: the `wobble` test passes and `npm run engine:typecheck` from the repo root exits 0.
5. [x] Write `browser/beat.mjs` exporting `sceneAt(tl, t)`, `move(tl, t)` (ease-in-out over 0.35 s before to 0.55 s after a scene's start) and `pulse(cues, t)` (sum of `exp(-3.5 * age)` over cues within 1.5 s, capped at 1.4), with `// @ts-check` and no imports. Why: the browser module and the tests share one definition of the beat. Verify: the beat-math tests pass.
6. [x] Write `browser/backdrop.mjs` (`// @ts-check`), loading `./three.module.js` and `./beat.mjs` with dynamic `import()` inside a try, because a static import whose dependency fails to load stops the module before its error handler runs, and with `render.ts` setting `bootError` itself if the module never reports in within 10 s: a canvas inserted into `#stage` before `#progress` at the stage's design size, with its drawing buffer at output pixels; `WebGLRenderer({ alpha, antialias, preserveDrawingBuffer })` at pixel ratio 1; a seeded field of 5,000 points; one crystal per scene 40 units apart; three expanding rings for the latest cues; brand colours read from `--accent`, `--hl`, `--panel` and `--ground`; a `drawBackdrop(t)` that places the camera with `move`, pulses with `pulse`, renders, then appends `perspective(1800px) rotateY(..) rotateX(..)` to each visible scene's transform. On success it sets `window.drawBackdrop` and dispatches `oncue-backdrop`; on any error it sets `window.bootError` and dispatches the same event. Why: this is the layer the person chose, carried over from the spike with the collision fix. Verify: the file passes `npx tsc --noEmit --allowJs --checkJs --target es2022 --module es2022 --moduleResolution bundler --lib es2022,dom browser/backdrop.mjs browser/beat.mjs` with no errors other than missing three types.
7. [x] In `src/scenes.ts`, when `look(spec).backdrop` is `space`, copy `browser/beat.mjs`, `browser/backdrop.mjs` and `node_modules/three/build/three.module.js` and `three.core.js` beside `scenes.html`, and add `<script type="module" src="backdrop.mjs"></script>` after `render.js`; add `three` with `npm install three@^0.187.0` in the engine. Why: three and the modules ship only with pages that use them. Verify: the scenes-page tests from step 1 pass, including the byte-identical `none` case.
8. [x] In `src/render.ts`, call `w.drawBackdrop?.(t)` as the last line of the function `setup` returns, and in `boot`, when `document.querySelector('script[src="backdrop.mjs"]')` exists, await the `oncue-backdrop` event (or a `drawBackdrop`/`bootError` already set) before setting `w.ready`, then throw `bootError` if set. In `src/capture.ts`, add the `webgl` parameter to `launchOptions`, pass it from `open` when `backdrop.mjs` exists beside `scenes.html`, and wait for `ready === true || bootError`, throwing `Scenes page failed to start: <bootError>` at once. Why: frame order and boot order decide whether the layer is deterministic and whether failures are fast. Verify: `npm run build && npm run engine:test` from the repo root passes with the new browser cases not skipped.
9. [x] Update the docs: a `backdrop` row in `skills/storyboard/references/spec.md` (values, video only, about 1.8x render time) and the theme-key list in its error example; the word mapping in `theme.md`; the layer and its cost in `animate-short/SKILL.md` "What the animation does"; a WebGL check in `setup/SKILL.md`; the two browser files in `scripts/validate.mjs`; bump `plugin.json` to 1.14.0 and add a `### 1.14.0` entry to `README.md`. Why: `short.json` fields need a spec row, and the version bump ships the release. Verify: `npm run validate` from the repo root exits 0 and `grep -n "backdrop" plugins/oncue/skills/storyboard/references/spec.md` shows the row.

### Phase: VERIFY

10. [x] Run `npm run example:deck` and `npm run example:stills` in the engine unchanged, then copy `examples/gleaner/short.json` to a scratch folder with `theme.backdrop: "space"` and render its stills and a 20 s clip, and look at them. Why: CLAUDE.md requires looking at the example output, and pixel tests cannot judge collisions or readability. Verify: the plain stills match today's, the `space` stills show the field and crystal behind readable cards, no frame between 15.0 s and 15.8 s is filled by a crystal, and the clip log reports under 2x the plain page's ms per frame.

## Tests

Tier 1 — This plan changes application code
- Objective: a `space` backdrop reacts to cue words and renders deterministically, while `none` changes nothing. File: plugins/oncue/engine/test/backdrop.test.mjs; Type: smoke; Asserts: a still 0.1 s after a cue differs between `space` and `none`, the same `t` twice is byte-identical, and `none` writes a byte-identical scenes page; Run: npm run engine:test
- Unit: beat math. File: plugins/oncue/engine/test/backdrop.test.mjs; Targets: sceneAt, move, pulse in browser/beat.mjs; Key cases: before the first cue, exactly at a scene start, scene 0, stacked cues capped at 1.4, 1.5 s decay
- Unit: theme validation and asset copy. File: plugins/oncue/engine/test/backdrop.test.mjs; Targets: loadSpec, writeScenes; Key cases: unknown value, unset vs `none`, files present only for `space`
- Unit: launch options. File: plugins/oncue/engine/test/capture.test.mjs; Targets: launchOptions; Key cases: `webgl` true with and without `ONCUE_CHROMIUM_PATH`, default unchanged
- Integration: boot failure. File: plugins/oncue/engine/test/backdrop.test.mjs; Targets: render.ts boot, capture.ts open; Key cases: missing `three.core.js` rejects in under 5 s with the backdrop named

## Acceptance Criteria

- [x] `theme.backdrop: "space"` renders a Three.js layer behind the cards in stills and video.
- [x] The camera moves to a new position at every scene start and each crystal swells and rings on every cue word.
- [x] Rendering the same `t` twice with `space` gives byte-identical frames.
- [x] A spec without `theme.backdrop`, or with `none`, writes a byte-identical `scenes.html` and copies no three files.
- [x] `theme.backdrop: "wobble"` fails `check` with `short.json theme.backdrop: must be one of none, space`.
- [x] A page whose backdrop cannot start fails in under 5 s with a message naming the backdrop, not the 15 s timeout.
- [x] The deck built from a `space` spec is identical to the deck built without it.
- [x] `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` pass, with the browser cases run, not skipped.

## Verification

From the repo root, `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` exit 0, and the test output shows the browser cases in `backdrop.test.mjs` passing, not skipped. In the engine folder, `npm run example:stills` produces the same frames as before. A scratch copy of `examples/gleaner/short.json` with `"theme": { "backdrop": "space" }`, run through `node dist/cli.js video <copy> --words examples/gleaner/words.json --audio examples/gleaner/voiceover.mp3`, writes an MP4 whose frames at a scene change show the camera mid-move and whose frames just after a cue show a ring around the crystal; rendering one still twice with `--at 21` gives files with the same SHA-1.

## Next Steps

- Add a second backdrop look
  A calmer variant for long 16:9 videos, for example slow floating panels instead of crystals.
  ```text
  In the oncue repo, plugins/oncue/engine/browser/backdrop.mjs draws theme.backdrop "space". Add a second value with a calmer look for long landscape videos (fewer particles, no rings, slower camera), selected in src/spec.ts BACKDROPS and src/scenes.ts. Add its validation and determinism cases to test/backdrop.test.mjs, a row to skills/storyboard/references/spec.md, bump plugins/oncue/.claude-plugin/plugin.json and add a README.md changelog entry. Verify with npm run engine:test and by looking at stills of examples/gleaner with the new value.
  ```
- Let the storyboard editor pick the backdrop
  The editor exports short.json and may list theme keys.
  ```text
  In the oncue repo, check whether plugins/oncue/skills/storyboard-editor lists theme keys or values. If it does, add theme.backdrop (none, space) so a storyboard designed there can turn the layer on. Run npm run engine:test and the storyboard-editor test before reporting done.
  ```

## Resources

- docs/proposals/add-3d-video-effects.md — the earlier proposal, its spike timings and the file:// and SwiftShader findings
- Spike output from 2026-11-30: a 20 s clip and stills of the Gleaner example, sent in the planning session
