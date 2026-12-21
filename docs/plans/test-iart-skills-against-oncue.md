---
status: done
type: docs
created: 2026-12-20
modified: 2026-12-20
repo-name: oncue
artifact: 402c9d26-ebd9-4f36-b51e-81519a4a57f5
artifact-url: https://claude.ai/artifact/8vd4YZDC2RjsRwM7L7h3fJ
published: 646e8f4370e0
---

# Blueprint: Find what OnCue's next version should take from iArt's 57 open-source skills

**View:** [published page](https://claude.ai/artifact/8vd4YZDC2RjsRwM7L7h3fJ)

## Objective

The OnCue maintainer gets one ranked roadmap for the next OnCue version. For every iArt skill, it says whether to use the skill beside OnCue, port its feature into the engine, port its rules into a skill's prose, add its guidance as a reference file OnCue's skills read while making a video, wait for an OnCue capability it needs, or skip it. Each verdict comes with its cost and with rendered evidence for anything worth taking. Done when: `node --test docs/devrelay/iart-skills/coverage.test.mjs` passes, which proves every skill in the 19 packs has exactly one verdict. `docs/devrelay/iart-skills/roadmap.md` must also list each "use" or "port" item with an evidence image and the OnCue files it would touch.

## Context

- **Why now.** The goal for the next version is to make OnCue the best agent skill for making videos. iArt publishes 19 MIT-licensed skill packs (https://www.iart.ai/skills, hub https://github.com/iart-ai/motion-skills). Some of their craft could raise OnCue's quality, and some of it OnCue already beats.
- **What is already known.** PR shawn-sandy/oncue#148 evaluated the 10 hub skills: no-go. A generative-illustration evaluation was started on branch `claude/sweet-mendeleev-f0e4c9` but was never saved: on 2026-12-20 the branch was clean and held no such file, so that skill is evaluated fresh here. That work found two things that change how the first pass should be read:
  - Serve513's `DESIGN.md` rules (no count-ups, no overshoot, system fonts only) are **project settings**, not OnCue rules. PR #148 treated them as OnCue rules.
  - Several "no" verdicts were really **"blocked on OnCue"**. OnCue takes only still pictures in its beats, so a skill's motion has no way in. There is no clip beat.
- **The count.** The site says 56 skills. Its explainer pack shows 5, but the hub's `skills.sync.json` lists `repo-launch-video` in that pack too, so this plan expects **57**. Step 1 of each lane confirms its share from GitHub.
- **Risks and mitigations.**
  - Judging by one brand. Mitigation: two reference videos with different looks (below).
  - Counting by guess. Two counts in PR #148 were wrong at first. Mitigation: every count comes from `grep -c`, `ls | wc -l` or the coverage test.
  - Funnel cost. The README links push the paid iArt app. Mitigation: free paths first, and paid runs only within the small test budget, after asking; see Decisions.
  - Stale clones. The hub syncs daily. Mitigation: record the commit hash and date of every clone.

### Roadmap layout

`roadmap.md` has six parts:

1. The `port-feature` items, ranked by impact on video quality, then cost, then effort. Each names the OnCue files it would touch.
2. The `port-rule` items, grouped by target skill.
3. The `port-reference` items, grouped by the OnCue skill whose `references/` folder each would join, with the file name.
4. The `use` list, with install lines.
5. The `blocked` items, grouped by the capability they wait on (for example a clip beat).
6. A short "where OnCue is already ahead" list.

### Allocation (57 skills, 5 working lanes)

| Lane             | Packs and skills                                                                                                                                                                                                                                                                                                                                                           | Count |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `motion-recheck` | Hub `iart-ai/motion-skills`: animation-principles, motion-art-direction, chart-animation, lower-thirds, explainer-video, repo-launch-video, animated-infographic, talking-head-b-roll, remotion-video, javascript-animation. Plus generative-illustration, evaluated fresh from `iart-ai/generative-illustration-skills`.                                                  | 11    |
| `short-form`     | tiktok-video-skills (short-form-video, caption-animation, countdown-video, lower-thirds), text-message-video-skills (text-message-animation), youtube-video-skills (audiogram, youtube-intro-outro), kinetic-typography-skills (kinetic-typography)                                                                                                                        | 8     |
| `explainer-data` | data-animation-skills (presentation-video), explainer-video-skills (wrapped-video, diagram-animation, whiteboard-animation, isometric-animation), map-animation-skills (map-animation), manim-skills (manim)                                                                                                                                                               | 7     |
| `design-craft`   | motion-design-skills (color-motion, shot-composition, after-effects, beat-sync-editing, logo-animation, motion-background), freelance-motion-skills (creative-brief, motion-pricing, client-revisions, video-delivery-specs, brand-motion-guidelines), webgl-animation-skills (shader-glsl, threejs-animation, particle-system), javascript-animation-skills (soundtrack)  | 15    |
| `commerce-web`   | ecommerce-video-skills (product-demo-video, promo-video, photo-slideshow), ad-video-skills (ad-creative-video, launch-video, testimonial-video), web-animation-skills (gsap-web, 60fps-animation, page-transition-animation, accessible-animation, micro-interaction, glassmorphism, svg-animation, lottie-animation, ascii-animation), talking-head-skills (talking-head) | 16    |

Skills that also appear in a pack (for example chart-animation in data-animation-skills) are reviewed once, in `motion-recheck`. The tiktok pack's `lower-thirds` is a separate listing from `lower-thirds-skills`. Check whether the two are the same file before judging it twice.

## Decisions

- **Six verdicts, no others:**
  - `use`: install the skill beside OnCue as is.
  - `port-feature`: build the capability into OnCue's engine or a skill.
  - `port-rule`: copy its rules into an OnCue skill's prose.
  - `port-reference`: adapt its guidance (for example animation principles, colour in motion, shot composition, art direction, beat syncing) into a reference file under an OnCue skill's `references/` folder, so the model reads it while it plans and renders. Name the target skill and file. The maintainer added this verdict on 2026-12-20. Every skill is checked for it, in every lane: before a skill gets `skip` or `blocked`, ask whether its guidance would still help OnCue make better videos. If it would, the verdict is `port-reference`, even when the skill itself cannot be used.
  - `blocked`: worth it, but needs an OnCue capability first. Name the capability.
  - `skip`: one-line reason.

  This is because the maintainer has to act on each row, and "maybe" is not an action.

- **OnCue rules and project settings are judged apart.** OnCue's own rules:
  - every frame is a pure function of time;
  - the always-on progress bar;
  - cue words time every entrance;
  - no words baked into pictures;
  - the image routing rules in `plugins/oncue/skills/visuals`.

  A clash with a project's `DESIGN.md` is recorded as "turn off for that project", never as a rejection. That fixes PR #148's error.

- **Two reference videos.** Serve513 `006-s-december-12-by-the-numbers` (light, data, strict brand) and OnCue `007-s-idea-to-video-codex` (OnCue's own brand, with music and sound effects). Both live in `~/devbox/media-projects/projects/`, with `short.json`, `words.json` and `voiceover.mp3`. This is because one brand biased the first pass. The maintainer chose these on 2026-12-20.
- **MIT-licensed skills only.** A skill can get `use`, `port-feature`, `port-rule` or `port-reference` only if its pack's own `LICENSE` file, read in the pinned clone, is MIT. A pack with any other licence, or none, gets `skip` with "licence" as the reason, whatever its quality. A non-MIT tool that a skill needs to run (Remotion's company licence, GSAP's standard licence, Adobe After Effects) is recorded in the Licence column and flagged in the roadmap, because adopting the skill means adopting that tool. A `port-reference` file keeps iArt's copyright and MIT notice at its foot, as the MIT licence requires. The maintainer set this rule on 2026-12-20.
- **Free first, with a small test budget.** Every skill is tested on its free, local path first. A paid run is allowed only where a skill's main value sits behind a key or plan (OpenRouter, Gemini, ElevenLabs, the iArt app, an Adobe licence), and only after asking the maintainer, naming the skill, the service and the expected cost. Record every paid run's actual cost in the lane doc. Never use iArt's hosted MCP. The maintainer chose this on 2026-12-20.
- **Isolation.** Clones, copies and renders go in the scratchpad. The media workspace engine (`~/devbox/media-projects/oncue-engine`) is used read-only, because the plugin's engine lacks the Roboto font Serve513 uses. Use no `rm`; put multi-step shell work in a script file.
- **Talking-head is read only.** No footage is generated and no paid call is made; the lane records its keys and its consent, likeness and disclosure risk. The maintainer chose this on 2026-12-20.
- **Only `use` and `port-*` need renders.** `skip`, and a `blocked` verdict with a clear reason, can rest on a full read of `SKILL.md` and its references. This keeps cost proportional.

## Files

- docs/plans/test-iart-skills-against-oncue.md (new): this blueprint.
- docs/devrelay/iart-skills/motion-recheck.md and docs/devrelay/iart-skills/motion-recheck/ (new): lane `motion-recheck`.
- docs/devrelay/iart-skills/short-form.md and docs/devrelay/iart-skills/short-form/ (new): lane `short-form`.
- docs/devrelay/iart-skills/explainer-data.md and docs/devrelay/iart-skills/explainer-data/ (new): lane `explainer-data`.
- docs/devrelay/iart-skills/design-craft.md and docs/devrelay/iart-skills/design-craft/ (new): lane `design-craft`.
- docs/devrelay/iart-skills/commerce-web.md and docs/devrelay/iart-skills/commerce-web/ (new): lane `commerce-web`.
- docs/devrelay/iart-skills/coverage.test.mjs (new): the objective test.
- docs/devrelay/iart-skills/roadmap.md (new): the ranked roadmap.
- docs/devrelay/2026-12-20-motion-skills-evaluation-proposal.md (modified): a pointer to the recheck.

Every lane doc uses one table, `| Skill | Pack | Licence | Verdict | OnCue overlap | Cost to use | Evidence |`, with one row per skill, followed by a per-pack cost list: licence, keys, network fetches, paid plans, and Remotion's company licence where it applies.

## Steps

### Lane: motion-recheck (owns: docs/devrelay/iart-skills/motion-recheck.md, docs/devrelay/iart-skills/motion-recheck/**)

1. [x] Re-clone `iart-ai/motion-skills` into the scratchpad. Record the hash, and diff each `SKILL.md` against commit `eaa7341` from PR #148. Why: "every skill has exactly one verdict" needs current text, and the hub syncs daily. Verify: `git -C <clone> log -1 --format='%H %cd'` is written in the lane doc, with a line per skill saying "changed" or "unchanged".
2. [x] Re-judge all 11 skills with OnCue rules and project settings kept apart, and ask of each "no" whether it is really `blocked`. Judge animation-principles and motion-art-direction as `port-reference` candidates for `effects` and `storyboard`. Why: moves "every skill has one verdict", and fixes PR #148's premise. Verify: the lane table has 11 rows, each with one of the six verdicts (`grep -c '^| ' motion-recheck.md` counts 11 skill rows plus the header lines).
3. [x] Render before and after on both reference videos for each skill now marked `use` or `port-*`, and save the comparison strips to `motion-recheck/`. Why: moves "every use or port verdict links rendered evidence". Verify: every Evidence cell for those rows names a file that `ls docs/devrelay/iart-skills/motion-recheck/` lists, and `npx prettier --check docs/devrelay/iart-skills/motion-recheck.md` passes.

### Lane: short-form (owns: docs/devrelay/iart-skills/short-form.md, docs/devrelay/iart-skills/short-form/**)

4. [x] Clone the four packs and write the cost list. Count each pack's skills with `ls skills | wc -l`, and iArt links with `grep -o 'iart\.ai' README.md | wc -l`. Why: moves "every pack's cost is listed from a tool count". Verify: each pack's skill count in the doc equals the `ls` output, and the lane table has 8 rows.
5. [x] Read each `SKILL.md` and its references in full, and give a verdict. Compare caption-animation with OnCue's word timings (`words.json`, `cues.ts`), text-message-animation with OnCue's `chat` scene kind, kinetic-typography with `type`/`write` effects, and youtube-intro-outro with `cover` and `cta`. Why: moves "every skill has exactly one verdict". Verify: each row names the OnCue skill or engine file it overlaps, or "none".
6. [x] Render before and after for each `use` or `port-*` skill on both reference videos. Why: moves "every use or port verdict links rendered evidence". Verify: every Evidence cell names an existing file in `short-form/`, and Prettier passes on `short-form.md`.

### Lane: explainer-data (owns: docs/devrelay/iart-skills/explainer-data.md, docs/devrelay/iart-skills/explainer-data/**)

7. [x] Clone the four packs and write the cost list, with counts from tools. Manim needs Python, Manim CE and LaTeX: list them as setup cost. Why: moves "every pack's cost is listed from a tool count". Verify: the skill counts equal `ls skills | wc -l`, and the lane table has 7 rows.
8. [x] Read and judge each skill. Compare presentation-video with `deck-to-video`, diagram-animation and whiteboard-animation with `effects` (`draw`, `write`) and `html` beats, and wrapped-video with `series`. Why: moves "every skill has exactly one verdict". Verify: each row names its OnCue overlap or "none".
9. [x] Render before and after for each `use` or `port-*` skill. Why: moves "every use or port verdict links rendered evidence". Verify: the Evidence files exist in `explainer-data/`, and Prettier passes on `explainer-data.md`.

### Lane: design-craft (owns: docs/devrelay/iart-skills/design-craft.md, docs/devrelay/iart-skills/design-craft/**)

10. [x] Clone the four packs and write the cost list, with counts from tools. Note after-effects needs a paid Adobe licence. Why: moves "every pack's cost is listed from a tool count". Verify: the skill counts equal `ls skills | wc -l`, and the lane table has 15 rows.
11. [x] Read and judge each skill. Compare beat-sync-editing and soundtrack with `music` and `foley`, motion-background and shader-glsl with `theme.backdrop`, threejs-animation with the `threejs` skill, shot-composition with the safe areas in `scenes.ts`, and brand-motion-guidelines with how `storyboard` reads a `DESIGN.md`. Judge color-motion, shot-composition and beat-sync-editing as `port-reference` candidates too: which OnCue skill would read each, and what in its current `references/` it would replace or add. Why: moves "every skill has exactly one verdict". Verify: each row names its OnCue overlap or "none".
12. [x] Render before and after for each `use` or `port-*` skill. Why: moves "every use or port verdict links rendered evidence". Verify: the Evidence files exist in `design-craft/`, and Prettier passes on `design-craft.md`.

### Lane: commerce-web (owns: docs/devrelay/iart-skills/commerce-web.md, docs/devrelay/iart-skills/commerce-web/**)

13. [x] Clone the four packs and write the cost list, with counts from tools. talking-head makes AI footage of real people from photos, so record its keys and its consent and likeness risk. Why: moves "every pack's cost is listed from a tool count". Verify: the skill counts equal `ls skills | wc -l`, and the lane table has 16 rows.
14. [x] Read and judge each skill. Compare product-demo-video with `screen` beats, photo-slideshow with `picture` beats and `illustrate`, launch-video and promo-video with the promo story shape in `story`, and svg-animation and lottie-animation with `draw` effects and `image` beats. Most web-animation skills are site UI, not video: say so in one line each. Why: moves "every skill has exactly one verdict". Verify: each row names its OnCue overlap or "none".
15. [x] Render before and after for each `use` or `port-*` skill. Why: moves "every use or port verdict links rendered evidence". Verify: the Evidence files exist in `commerce-web/`, and Prettier passes on `commerce-web.md`.

### Lane: lead (after: motion-recheck, short-form, explainer-data, design-craft, commerce-web)

16. [x] Write `docs/devrelay/iart-skills/coverage.test.mjs`. It holds the 57 expected skill names, parses the five lane tables, and asserts four things: each pack and skill pair appears exactly once (`lower-thirds` is listed in two packs, so the name alone is not unique), each verdict is one of the six, each `use`/`port-*` row's Licence cell starts with `MIT`, and each `use`/`port-*` row's evidence file exists. Why: this is the objective test behind "every skill in the 19 packs has exactly one verdict". Verify: `node --test docs/devrelay/iart-skills/coverage.test.mjs` passes. Removing one row from any lane doc makes it fail; try that on a scratch copy.
17. [x] Write `docs/devrelay/iart-skills/roadmap.md` with the six parts listed under "Roadmap layout" in Context. Why: moves "the roadmap lists every use or port item with evidence and touched files". Verify: every `use`/`port-*` row in the lane docs appears in the roadmap, and Prettier passes.
18. [x] Add a "Superseded by" line under the title of `docs/devrelay/2026-12-20-motion-skills-evaluation-proposal.md`, pointing to `motion-recheck.md`. Why: the PR #148 verdict rested on the corrected premise, so readers need the newer one. Verify: the line is present, and `npm run validate` exits 0.

## Tests

### Objective verification (Tier 2: docs only)

- `docs/devrelay/iart-skills/coverage.test.mjs`, run with `node --test docs/devrelay/iart-skills/coverage.test.mjs`. It fails if any of the 57 skills has no verdict, has two, has an unknown verdict, or is a `use`/`port-*` row that is not MIT-licensed or has no existing evidence file.

## Acceptance Criteria

- [x] `node --test docs/devrelay/iart-skills/coverage.test.mjs` passes: all 57 skills have exactly one verdict from the six.
- [x] Every `use` or `port-*` skill comes from a pack whose `LICENSE` file is MIT, and every non-MIT tool it needs is flagged in the roadmap.
- [x] Every pack lists its licence, keys, network fetches and paid plans, and each skill and link count matches a tool's output.
- [x] Every `use` or `port-*` verdict links a before/after image rendered from at least one of the two reference videos.
- [x] Each verdict keeps OnCue-rule clashes apart from project-setting clashes, and no skill is rejected only for a project setting.
- [x] `roadmap.md` ranks every `port-feature` item and names the OnCue files each would touch.
- [x] Nothing outside the scratchpad changed during testing: `git status` is clean in `~/devbox/media-projects`, nothing iArt is under `~/.claude/plugins` or `~/.claude/skills`, and every paid run was approved first, with its cost recorded in a lane doc.
- [x] `npm run validate` exits 0, and `npx prettier --check docs/devrelay/iart-skills` passes.

## Verification

Run `node --test docs/devrelay/iart-skills/coverage.test.mjs` and `npm run validate`. Open `roadmap.md`, pick its top `port-feature` item, follow its evidence link and look at the strip: the after row should show the gain the row claims. Then pick one `skip` row at random, open that skill's `SKILL.md` in its pinned clone, and check that the one-line reason holds.

## Next Steps

- **Build a clip beat in OnCue.** Several skills are likely to land as `blocked` on it.

  ```text
  Using docs/devrelay/iart-skills/roadmap.md, write an implementation brief for a clip beat in OnCue: a beat that plays a short pre-rendered video or a frame-by-frame HTML canvas segment, keeping every frame a pure function of time. Name the short.json fields, the engine files (spec.ts, scenes.ts, render.ts, capture.ts) and the checks.
  ```

- **Build the top port items.**

  ```text
  Take the top three port-feature items from docs/devrelay/iart-skills/roadmap.md and write one implementation brief per item for OnCue, each with acceptance checks that render a before/after on the two reference videos.
  ```
