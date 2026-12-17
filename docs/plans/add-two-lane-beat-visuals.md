---
status: todo
type: feature
created: 2026-12-05
modified: 2026-12-05
repo-name: oncue
artifact-url: https://claude.ai/artifact/1Jr6yaN1qRYAR7tT9RHdCH
glance: Explainer beats get pictures two ways, each where it is strongest. Explain beats get a diagram built from the beat's own items, drawing itself as the narrator names each one. Mood beats get AI art that fills the frame. We will know it works when both scripts turn real beats in the sample storyboard into html beats that pass `check`, render full frame, and keep every word of narration unchanged.
---

# Plan: Give every OnCue beat the right picture: self-drawing diagrams for ideas, AI art for mood

## Objective

Add a diagram lane and an art lane to the OnCue visuals skill. The diagram lane is a script that rebuilds a `grid`, `list` or `steps` beat as an `html` beat with an inline SVG diagram that draws each branch on its item's cue word. The art lane is a script that places an ElevenLabs-generated image as a full-frame background behind a `hook` or `cta` beat's headline.

## Context

A comparison on 5 December 2026 tested three ways to make beat graphics on promo beat 3 ("One rating. One suggestion."). The report is at https://claude.ai/artifact/82xLy1qqF4jmAisUSDu8t7.

- **Code-drawn SVG diagram:** explained the beat best, in 0.62 s, free and offline.
- **AI image through the ElevenLabs connector** (`gpt-image-2.5-sunburst`): the richest look, at 190 credits an image. It can only carry a metaphor, never the real labels.
- **Three.js:** on-brand, but abstract. The Three.js refactor (branch `claude/threejs-3d-effects-refactor-6e7471`) retires 3D pictures: the threejs skill now only sets `theme.transition` `3d` and `theme.backdrop` `drift`, and sends picture requests to visuals.

The user chose to keep both the diagram and the AI art.

A prototype in the same session showed that an `html` beat is the better host for both:

- The SVG drew branch by branch on the narrator's words. The "simple" and "moderate" branches were drawn at 29.9 s, and all four were in by 38.3 s.
- The art filled the frame behind the headline.
- The same pictures placed as an `image` beat were static, and a 16:9 image letterboxed inside the 1012×727 image frame.

Risks found while prototyping, with mitigations:

- **Engine class clash:** the engine's glow blobs use global `.b1`–`.b3` rules (`engine/src/scenes.ts`, lines 171–173). Any html-beat element with those class names takes the blob's box. The blob-fix branch (`claude/infallible-yalow-81c38c`, OnCue 2.11.1) renames them to `oc-blob-*`. Generated markup uses an `ocx-` class prefix regardless, so this plan does not depend on that fix.
- **Misaligned connectors:** in the prototype the connector curves and the item rows were sized independently, so the curves stopped short of the rows. The script places both from one set of numbers.
- **Heavy `short.json`:** html beats accept images only as `data:` URIs, so the art is embedded in `short.json`. One 1600 px JPEG added 72 KB. The script caps it.
- **Deck slides:** an `html` beat shows only its `points` bullets on the deck slide. Both scripts write `points` from the beat's own text, so the deck keeps the content.

## Decisions

- Both lanes write `html` beats, not `image` beats. Only an html beat can animate a diagram on cue words and fill the frame edge to edge with art.
- Diagram layouts are `fanout` (for `grid` and `list`: one source, one branch per item) and `flow` (for `steps`: items joined in sequence). `card`, `chat` and `media` beats are out of scope, because their fixed kinds already show structure.
- Every branch reuses the item's existing `cue` word. That keeps `vo` untouched, and the cue words are already proven to be in the narration.
- The last item is highlighted in `--hl`, matching how the engine makes the newest item glow.
- Every generated class name starts with `ocx-`. This avoids the engine's unscoped `.b1`–`.b3` and any future global class.
- Portrait and landscape layouts switch on `#stage.wide`. Fan-out goes downward in portrait and rightward in landscape.
- The art script takes a local image file and does no generation. Generation spends credits through the ElevenLabs connector, which only the model can call. So the skill text owns the estimate-ask-generate-download steps, and the script stays testable offline.
- The art is re-encoded as JPEG with a long side of at most 1600 px. The script refuses to write it if the embedded `data:` URI would exceed 150 KB.
- The plan is red-green-verify inside each code lane. The engine has a `node --test` runner, and the scripts are application code.
- Version 2.13.0, a minor bump, because the visuals skill gains new capabilities. The blob fix takes 2.11.1 and the Three.js refactor takes 2.12.0; if either has not landed when this ships, take the next minor above main instead.
- Diagram rows use `data-fx` `left` and the source box `pop`, so under `theme.transition` `3d` they tip in like built-in cards with no extra code. Branches use `draw`, which `3d` leaves alone.
- Art is an opaque full-frame layer, so on its hook or cta beat it covers a `drift` (or `space`, `calm`) backdrop. That is intended: the art is the mood on that beat. The art layer fades in with `data-fx="fade"`, so the backdrop shows through while it fades in.

## Files

- plugins/oncue/skills/visuals/scripts/diagram.mjs (new) — turns a grid, list or steps beat into an html beat with a cue-drawn SVG diagram
- plugins/oncue/skills/visuals/scripts/art-beat.mjs (new) — turns a hook or cta beat into an html beat over a full-frame image
- plugins/oncue/engine/test/visuals-diagram.test.mjs (new) — unit and render tests for diagram.mjs
- plugins/oncue/engine/test/visuals-art.test.mjs (new) — unit and render tests for art-beat.mjs
- plugins/oncue/engine/test/visuals-lanes.test.mjs (new) — objective test: both lanes on the sample storyboard, check passes, vo unchanged
- plugins/oncue/skills/visuals/SKILL.md (modified) — new "Two lanes" section: when to use each, the script commands, the ElevenLabs estimate-ask-generate-download flow
- plugins/oncue/skills/research/SKILL.md (modified) — Visual ideas table gains a Lane column (diagram, art or none)
- plugins/oncue/skills/explainer-video/SKILL.md (modified) — the Visuals row of the stage table mentions both lanes
- plugins/oncue/.claude-plugin/plugin.json (modified) — version 2.13.0
- README.md (modified) — `### 2.13.0` changelog entry

## Steps

### Lane: diagram (owns: plugins/oncue/skills/visuals/scripts/diagram.mjs, plugins/oncue/engine/test/visuals-diagram.test.mjs)

### Phase: RED

1. Write `plugins/oncue/engine/test/visuals-diagram.test.mjs`. It runs `node ../skills/visuals/scripts/diagram.mjs examples/sample/short.json 5` (steps) and `… 7` (grid) from the engine folder and parses the printed scene JSON. It asserts: kind `html`; one `path[data-fx="draw"]` per item, whose `data-cue` names a `cues` entry equal to that item's `cue`; every class starts with `ocx-`; no class is `b1`, `b2` or `b3`; `points` equals the item titles or labels; each branch end and its row centre share the same percentage coordinate. It also asserts that a `card` beat (beat 3) exits non-zero naming the supported kinds. Why: the tests pin the behaviour the prototype got wrong (class clash, misalignment) before any code exists. Verify: `cd plugins/oncue/engine && node --test test/visuals-diagram.test.mjs` exits non-zero because `diagram.mjs` does not exist. Paste the "Cannot find module" or ENOENT failure.
2. Add a render test to the same file. Write the diagram beat into a temporary copy of the sample, run `node dist/cli.js stills <copy> --at <time between the 2nd and 3rd cue>`, and load the scene page in Chromium through `test/helpers/browser.mjs`. Assert that the beat's root `ocx-` element is as large as the stage (1080×1920), has computed opacity 1, and that the third branch's `stroke-dashoffset` is not 0 at that time while the first two are 0. Skip with the helper's reason when no browser is available, as `depth.test.mjs` does. Why: only a real render proves the beat fills the frame and draws on cue, which is the visible promise. Verify: the test fails, not skips, for a missing script, and is still red. Paste the output.

### Phase: GREEN

3. Create `plugins/oncue/skills/visuals/scripts/diagram.mjs` (`// @ts-check`, JSDoc types). Usage: `node diagram.mjs <short.json> <beat> [--layout fanout|flow] [--write]`. Load the spec with the engine's `dist/spec.js` `loadSpec` (import it from the engine folder by path). Pick `fanout` for `grid`/`list` and `flow` for `steps`; exit 2 for any other kind, naming the supported ones. Build the html, css, cues and points from the items. Compute every branch end and row position from one array of percentages. Highlight the last item in `var(--hl)`. Use only the `ocx-` prefix. Print the scene JSON, or with `--write` replace only that beat's `scene` in `short.json`. Why: one script makes the diagram lane repeatable for any storyboard, instead of hand-writing SVG per beat. Verify: `node --test test/visuals-diagram.test.mjs` re-run after each edit; the structural tests pass.
4. Fix layout until the render test passes in both shapes. Portrait fans downward, `#stage.wide` fans rightward; check that 6 grid tiles still fit without the fit guard shrinking the beat (no "shrunk to" warning from `stills`). If the tests still fail after 8 iterations, stop and report the exact blocker: the failing assertion, the last diff tried, and what was ruled out. Do not report success. Why: the sample is portrait, while the promo storyboard that motivated this is landscape, and both must hold. Verify: `node --test test/visuals-diagram.test.mjs` exits 0 with `skipped 0`, and `node dist/cli.js stills` on the written copy prints no warning for the beat.

### Lane: art (owns: plugins/oncue/skills/visuals/scripts/art-beat.mjs, plugins/oncue/engine/test/visuals-art.test.mjs)

### Phase: RED

5. Write `plugins/oncue/engine/test/visuals-art.test.mjs`. Create a 2400×1350 gradient PNG with `sharp` in a temp folder, then run `node ../skills/visuals/scripts/art-beat.mjs examples/sample/short.json 1 <png>`. Assert: kind `html`; the css holds one `url(data:image/jpeg;base64,` whose decoded image has a long side of at most 1600 px; the data URI is under 150 KB; the headline text and the hook's `headlineCue`/`subCue` words appear as cues; `points` holds the headline and sub. Also assert that a `list` beat exits non-zero, and that a 50 MB-equivalent noise image is still re-encoded under the cap or refused with a message naming the 150 KB limit. Why: the cap and the cue carry-over are what keep the art lane safe for `short.json` and the narration. Verify: `node --test test/visuals-art.test.mjs` exits non-zero for the missing script. Paste the output.
6. Add a render test: write the beat into a temporary copy, run `stills`, load the scene in Chromium, and assert the background element covers the whole stage with no letterbox (its box equals the stage box and its computed `background-size` is `cover`). Why: full-frame art is the reason for this lane over an `image` beat. Verify: still red. Paste the output.

### Phase: GREEN

7. Create `plugins/oncue/skills/visuals/scripts/art-beat.mjs` (`// @ts-check`). Usage: `node art-beat.mjs <short.json> <beat> <image> [--write]`. Accept `hook` and `cta` beats only. Re-encode the image with `sharp` to JPEG (long side at most 1600 px, quality 78, metadata stripped), and step quality down to 60 if it is over the cap. Refuse with exit 1 and the measured size if it is still over 150 KB. Build an html beat: a full-frame `ocx-art` layer (`background: linear-gradient(...var(--ground)...), url(data:...) center/cover`) with `data-fx="fade"`, and the headline and sub as `data-fx="up"` text on their existing cue words. Keep `points` from headline and sub, and keep `vo` untouched. Why: the art lane must place connector output the same way every time, with narration safety built in. Verify: `node --test test/visuals-art.test.mjs` re-run after each edit.
8. Iterate until the art tests pass in portrait and landscape. If they still fail after 8 iterations, stop and report the blocker as in step 4. Why: the hook headline must stay readable over the art in both frame shapes. Verify: `node --test test/visuals-art.test.mjs` exits 0 with `skipped 0`.

### Lane: integration (owns: plugins/oncue/engine/test/visuals-lanes.test.mjs, plugins/oncue/skills/visuals/SKILL.md, plugins/oncue/skills/research/SKILL.md, plugins/oncue/skills/explainer-video/SKILL.md; after: diagram, art)

9. Write the objective test `plugins/oncue/engine/test/visuals-lanes.test.mjs`. Copy the sample, run `diagram.mjs … 5 --write` and `… 7 --write` and `art-beat.mjs … 1 <fixture> --write`, then run `node dist/cli.js check` on the copy. Assert exit 0, every `vo` byte-identical to the original, and beats 1, 5 and 7 now `html`. Why: this is the plan's objective, both lanes on one real storyboard, in one command. Verify: `node --test test/visuals-lanes.test.mjs` exits 0 (both scripts exist after the earlier lanes merge).
10. Add a "Two lanes" section to `plugins/oncue/skills/visuals/SKILL.md` after section 3 that says how to choose a lane per beat (explain beats get a diagram, mood beats get art, others get nothing), gives the `diagram.mjs` and `art-beat.mjs` commands, spells out the art flow (`creative_generate_image` with `estimate_only` first; state the credits and ask; one flow for all art beats with one style prompt built from `brand.colors` that forbids text, logos and interfaces; `creative_get_generations`; download the chosen `full_res_url` with Node `fetch`, adding `NODE_USE_ENV_PROXY=1` inside a sandbox; then `art-beat.mjs`), and asks for `stills --at` at each cue time; the Truth rules still apply to both lanes. Why: the model follows the skill text, so the lanes exist only once they are written there. Verify: `grep -c 'diagram.mjs\|art-beat.mjs\|estimate_only' plugins/oncue/skills/visuals/SKILL.md` is at least 3, and `npm run validate` exits 0.
11. Add a `Lane` column (`diagram`, `art` or `none`) to the Visual ideas table in `plugins/oncue/skills/research/SKILL.md`. Then update the Visuals row in `plugins/oncue/skills/explainer-video/SKILL.md` to name both lanes. Why: research recommends visuals per beat, so the lane choice starts there and the visuals skill reads it. Verify: `grep -n 'Lane' plugins/oncue/skills/research/SKILL.md` shows the header row, and `npm run validate` exits 0.

### Lane: lead (after: diagram, art, integration)

12. Bump `plugins/oncue/.claude-plugin/plugin.json` to `2.13.0` and add a `### 2.13.0` entry at the top of the `README.md` changelog describing both lanes. Why: the version lives only in `plugin.json`, and the release workflow builds the GitHub release from that changelog entry. Verify: `grep '"version": "2.13.0"' plugins/oncue/.claude-plugin/plugin.json` and `grep -n '### 2.13.0' README.md` both match.
13. Run the full checks: `npm run validate`, `npm run engine:typecheck`, `npm run engine:test`, then `npm run example:stills` in the engine. Why: the repo's CLAUDE.md requires all three plus the example before an engine-adjacent change is done. Verify: each exits 0, and the engine test output contains `skipped 0`. If any test is skipped, check for a missing Chromium build first (`npx playwright install chromium`, sandbox off).

## Tests

Tier 1 — This plan changes application code
- Objective: both lanes turn real sample beats into html beats that pass check with narration unchanged. File: plugins/oncue/engine/test/visuals-lanes.test.mjs; Type: smoke; Asserts: after diagram.mjs on beats 5 and 7 and art-beat.mjs on beat 1, `cli.js check` exits 0, beats 1, 5 and 7 are html, and every vo is byte-identical; Run: cd plugins/oncue/engine && node --test test/visuals-lanes.test.mjs
- Unit: diagram scene builder. File: plugins/oncue/engine/test/visuals-diagram.test.mjs; Targets: diagram.mjs output for steps and grid beats; Key cases: one cue-drawn path per item, cues equal item cues, ocx- prefix only, no b1-b3, branch ends aligned with row centres, card beat refused
- Integration: diagram renders full frame and draws on cue. File: plugins/oncue/engine/test/visuals-diagram.test.mjs; Targets: diagram beat through cli.js stills and Chromium; Key cases: root box equals stage, opacity 1, branches 1-2 drawn and branch 3 not yet between cues 2 and 3, no fit-guard shrink with 6 tiles
- Unit: art scene builder. File: plugins/oncue/engine/test/visuals-art.test.mjs; Targets: art-beat.mjs; Key cases: JPEG long side at most 1600 px, data URI under 150 KB, oversize input re-encoded or refused naming the limit, headline cues carried over, list beat refused
- Integration: art fills the frame. File: plugins/oncue/engine/test/visuals-art.test.mjs; Targets: art beat through cli.js stills and Chromium; Key cases: background box equals stage, background-size cover, portrait and landscape

## Acceptance Criteria

- [ ] `node diagram.mjs <short.json> <beat> --write` turns a grid, list or steps beat into an html beat that `cli.js check` accepts, with that beat's `vo` unchanged
- [ ] A still captured between an item's cue and the next item's cue shows exactly the branches whose words have been spoken
- [ ] Every diagram branch ends at its item row: end and row centre share one coordinate
- [ ] `node art-beat.mjs <short.json> <beat> <image> --write` turns a hook or cta beat into an html beat whose art covers the full frame with no letterbox
- [ ] The art embedded in `short.json` is a JPEG of at most 1600 px on the long side and under 150 KB, or the script refuses with the measured size
- [ ] No generated markup uses the class names `b1`, `b2` or `b3`, and every generated class starts with `ocx-`
- [ ] The visuals skill tells the model to run the ElevenLabs estimate and ask before any generation that spends credits
- [ ] The research skill's Visual ideas table has a Lane column
- [ ] `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` exit 0, with `skipped 0` in the engine tests
- [ ] `plugin.json` reads 2.13.0 and the README changelog has a `### 2.13.0` entry

## Verification

Run the real flow on the landscape promo storyboard from the engine folder:

1. Copy `fixtures/prompt-triage-promo/` to a temp folder.
2. Run `node ../skills/visuals/scripts/diagram.mjs <copy>/short.json 3 --write`.
3. Place one ElevenLabs image with `node ../skills/visuals/scripts/art-beat.mjs <copy>/short.json 1 <image> --write`.
4. Run `node dist/cli.js check <copy>/short.json`. Expect `OK` and exit 0.
5. Run `node dist/cli.js stills <copy>/short.json --at 6,29.9,38.3`.

Open the three frames:
- At 6.0 s the hook headline sits over the art, which reaches every edge.
- At 29.9 s beat 3 shows only the "simple" and "moderate" branches.
- At 38.3 s all four branches end at their rows, with fable in amber.

Confirm `git diff --stat -- fixtures/prompt-triage-promo/` is empty (the copy was used), and that `npm run engine:test` reports `skipped 0`.

## Next Steps

- Diagram layouts for card and chat beats
  The first version covers grid, list and steps only.
  ```text
  In the oncue repo, extend plugins/oncue/skills/visuals/scripts/diagram.mjs with a layout for card beats (a labelled panel whose rows draw in on their cue words) and for chat beats (a turn-by-turn connector). Add cases to plugins/oncue/engine/test/visuals-diagram.test.mjs first and watch them fail, keep the ocx- class prefix, update the Two lanes section of plugins/oncue/skills/visuals/SKILL.md, bump the patch version in plugins/oncue/.claude-plugin/plugin.json and add a README changelog entry. Done when cd plugins/oncue/engine && npm test exits 0 with skipped 0.
  ```
- Test the Figma vector connector as a third art source
  Flat vector art may match slide themes better than raster art.
  ```text
  In the oncue repo, test Figma's generate_vector_illustration on fixtures/prompt-triage-promo/short.json beat 1 against the ElevenLabs art placed by plugins/oncue/skills/visuals/scripts/art-beat.mjs. It spends Figma AI credits, so ask before calling it. Export the result as PNG, place it with art-beat.mjs into a temp copy, run node dist/cli.js check and stills from plugins/oncue/engine, and report cost, look and fit. Change no repo files. Done when both stills are compared side by side in the report.
  ```
- An eval for the lane choice
  Wish list: grade whether the model picks the right lane per beat.
  ```text
  In the oncue repo, add plugins/oncue/evals/visuals-lanes/ modelled on plugins/oncue/evals/visuals-no-fake-ui/: a fixture storyboard with a hook, a grid and a card beat, a prompt asking for visuals, and graders that pass when the grid gets a diagram, the hook gets art only after a credit estimate is shown, and the card is left alone. Done when npm run validate exits 0 with the new case listed.
  ```

## Unresolved Questions

- Art beats in the deck
  ```text
  In the oncue repo, an html beat shows only its points bullets on the PowerPoint slide (plugins/oncue/skills/storyboard/references/spec.md, Custom html beats). For art beats placed by plugins/oncue/skills/visuals/scripts/art-beat.mjs, investigate whether the deck should show the art too, and how (for example a slide background image in engine/src/deck.ts). Recommend one approach with its cost; change nothing.
  ```

## Resources

- Beat graphics comparison and prototype stills: https://claude.ai/artifact/82xLy1qqF4jmAisUSDu8t7
- Custom html beat rules (data-fx, cues, data: images only): plugins/oncue/skills/storyboard/references/spec.md
- Pattern for a browser test that skips without Chromium: plugins/oncue/engine/test/depth.test.mjs (Three.js refactor branch)
- Engine blob classes that clashed with html beats: plugins/oncue/engine/src/scenes.ts lines 151 and 170-182, renamed to `oc-blob-*` in commit 346e177
