---
status: built
branch: feat/oncue-motion-build
created: 2026-12-28
updated: 2026-12-28
repo: shawn-sandy/oncue
priority: Medium
difficulty: Medium
issue: https://github.com/shawn-sandy/oncue/issues/174
artifact: 3e7e6b54-1b31-43e3-83f1-afb415b291c2
published: 08553a5c02e3
---

# Implementation brief: OnCue: Moving scenes

**View:** [published page](https://claude.ai/artifact/8ib15TtTk38sW2aqH2nxQy)

**Issue:** [#174](https://github.com/shawn-sandy/oncue/issues/174)

**Goal:** An OnCue explainer can include a scene that keeps moving, such as steps flowing through a diagram, with each movement starting on the word the narrator says. It uses the browser and FFmpeg OnCue already needs, so there is nothing new to install. Today OnCue only animates things as they enter.

**Scope:**

- An optional `motion` skill in the OnCue plugin. Claude draws one or two moving scenes per video as a small web page, Playwright photographs it frame by frame, FFmpeg makes the MP4, and the existing `clip` beat plays it. An optional Motion row joins the `explainer-video` stage table.
- Four kinds of movement, built in this order: flow along a path, a camera moving through a diagram, numbers counting up, and one shape changing into another.
- A record beside each scene with its cue times, beat length, size and brand colors. `motion`, `update` and `animate-short` check it before any render and name each scene that no longer matches.
- Approval from stills and a short, low-resolution preview with the voiceover, plus an estimated render time, before the full render. The skill's own layout check first looks for text off the frame, crossed by a line, or in the area Shorts buttons cover.
- One shared way to find a browser, used by the engine, `motion` and `depth`: the person's `ONCUE_CHROMIUM_PATH` if set, then Playwright's own browser, then the Chrome or Edge already on the computer. If none starts, the message says what was tried and the one next step.

**Constraints:**

- Times count from the start of the beat, not the video. No cue lands in the first 0.4 seconds, while the scene is still fading in.
- Movement can run to the end, but the last frame is a finished picture, because the PowerPoint deck shows it. Let it settle for about half a second.
- A scene is made at the video's exact size, so nothing is cropped, with the video's own colors and fonts.
- Every frame depends only on time: no clocks, unseeded random numbers or files loaded from the internet.
- The MP4 names its color standard, so brand colors look the same in every player. `depth` clips get the same fix.
- `short.json` and how the engine draws a video do not change; only its browser search does. Narration never changes.
- **Which skill:** `effects` polishes beats that already exist (entrances, glow, transitions). `motion` draws a new scene that keeps moving. `depth` is for real 3D objects, and `threejs` tips existing cards in 3D.
- If no browser can start, the beat stays a normal OnCue scene.
- No HyperFrames and no GSAP. Nothing is copied from the Unlimited kit, which has no license we could find.
- Not included: whole videos made this way, characters, transparent overlays, live animation inside OnCue's page, and a count-up effect for ordinary beats, which stays on the roadmap.

**Tested before building (2026-12-28):** The same 15-second vertical scene, with all four movements, was rendered with Playwright and with HyperFrames 0.10.80. Shawn watched them side by side and saw no real difference.

- Playwright took 35 seconds and HyperFrames 45 to 49, on a 2-core Linux machine.
- With Playwright's own browser hidden, the installed Chrome rendered the whole scene in 38 seconds.
- The scene played in a `clip` beat with no engine change. The test was silent and used estimated word times, so real narration is still to be proven.
- HyperFrames' layout check found a line through a label and captions set too low. That is why this skill has its own check.

**Developer handoff:**

Before merging:

- [ ] Run OnCue's setup on a computer where Playwright gave you trouble, and say whether a still renders.
- [ ] Watch one vertical and one widescreen sample with sound, and say whether the movement is smooth and helps the explanation.

**Acceptance criteria:**

- [x] With Playwright's browser missing and Chrome installed, the engine, `motion` and `depth` each render a still. With no browser at all, each stops with one clear next step. Proven by tests.
- [x] A sample scene for each of the four movements renders at 1080×1920 and 1920×1080, passes the engine's `check`, and plays in a `clip` beat with a finished last frame.
- [x] In a sample with a real voiceover, frames just before and just after each cue word show that word's movement starting on it.
- [x] After changed word times, size or brand colors, `update` and `animate-short` name each motion scene that no longer matches before rendering. A cue in the first 0.4 seconds is refused. Proven by tests.
- [x] Test requests reach the right skill: "make the cards pop in" goes to `effects`, and "show the steps flowing through a diagram" goes to `motion`.
- [x] The layout check catches a line through a label and text set too low, a brand color measured in the finished MP4 matches the brand, and `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` pass.

**Verification:** In a new project, ask for a short explainer about a three-step process and accept a motion scene for the middle beat. Watch the preview with sound, approve it, render the video, and play it: the scene moves on the narrator's words and matches the video's colors. Then record the voiceover again and ask for a new render: the scene is named as out of date first. Anyone can repeat it with the sample's saved files.

Ran: 2026-12-28, on the saved samples with the free Kokoro voice (macOS, Apple M4 Max). Rendered both samples; frames just before and after all 10 cue words show each movement starting on its word. Re-recorded a copy of the vertical sample: the motion check, and live `update` and `animate-short` runs, named the `flow` scene as out of date before rendering. Not run: asking for a brand-new explainer from scratch, and watching with sound (the developer task above).

**Delivery:** A branch and pull request in the OnCue repository, with both samples, their measured render times, and the README, version and changelog updated. You decide the merge.

**Approval:** Approved by Shawn on 2026-12-28. Revised and approved again the same day, after the comparison: Playwright replaces HyperFrames, and the browser search, color fix and five review gaps were added. Added by Shawn on 2026-12-28, after the build: a one-time `npm run setup:browser` installs Playwright 1.48 or newer and downloads Chromium during setup, so neither is installed in the middle of a test or render.
