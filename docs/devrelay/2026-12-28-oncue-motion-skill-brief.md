---
status: approved
created: 2026-12-28
updated: 2026-12-28
repo: shawn-sandy/oncue
priority: Medium
difficulty: Medium
issue: https://github.com/shawn-sandy/oncue/issues/174
artifact: 3e7e6b54-1b31-43e3-83f1-afb415b291c2
published: 96270258e4a5
---

# Implementation brief: a motion skill for OnCue

**View:** [published page](https://claude.ai/artifact/8ib15TtTk38sW2aqH2nxQy)

**Issue:** [#174](https://github.com/shawn-sandy/oncue/issues/174)

**Goal:** An OnCue explainer can include a scene that keeps moving, such as steps flowing through a diagram, with each movement starting on the word the narrator says. Today OnCue only animates things as they enter.

**Scope:**

- An optional `motion` skill that makes one or two moving scenes per video with HyperFrames, and places each one with the existing `clip` beat.
- Four kinds of movement: flow along a path, one shape changing into another, numbers counting up, and a camera moving through a diagram.
- Timing from the finished voiceover, and colors and fonts from the video's own brand.
- Stills and an estimated render time to approve before the full render. The scene's source is kept beside `short.json`, so it can be changed later.
- A one-time setup that installs a fixed HyperFrames version after one yes, and an optional Motion row in the `explainer-video` stage table.

**Constraints:**

- The engine and the `short.json` format do not change. Narration never changes.
- Every frame depends only on time: no clocks, unseeded random numbers or files loaded from the internet.
- HyperFrames stays out of OnCue's own dependencies, its usage tracking is turned off, and videos without motion never need it.
- No GSAP, because its license does not clearly allow shipping it in an MIT plugin. Nothing is copied from the Unlimited kit, which has no license we could find.
- If HyperFrames is refused or cannot install, the beat stays a normal OnCue scene.
- This follows up the OnCam engines blueprint of 2026-12-23, which left HyperFrames motion graphics inside OnCue for later. The motion review of 2026-12-20 turned down a second engine; here HyperFrames makes single scenes only.
- Assumed: the first build step is one real HyperFrames render placed in a `clip` beat. Only a stand-in animation has been tried so far. If the real one fails, stop and report.
- OnCue owns the HyperFrames setup, and OnCam reuses it later (decided 2026-12-28).
- Not included: whole videos in HyperFrames, characters, transparent overlays, live animation inside OnCue's page, and Windows.

**Developer handoff:**

Before merging:

- [ ] Watch one vertical and one widescreen sample with sound, and say whether the movement helps the explanation.

**Acceptance criteria:**

- [ ] With HyperFrames not installed, the skill states the download size and installs nothing until there is a yes. Proven by a test with a fake download.
- [ ] A sample scene for each of the four movements passes `npx hyperframes check` and renders to an MP4.
- [ ] In a voiced sample, stills taken just before and just after each cue word show that word's movement starting on it.
- [ ] A vertical and a widescreen sample each pass the engine's `check` and render with `video`, with no change under `engine/`.
- [ ] After the voiceover is recorded again, the skill names each motion scene that no longer matches before the video is rendered. Proven by a test with changed word times.
- [ ] `npm run validate` and `npm run engine:test` pass.

**Verification:** In a new project, ask for a short explainer about a three-step process and accept a motion scene for the middle beat. Approve the stills, render the video, and play it: the scene moves on the narrator's words and matches the video's colors. Anyone can repeat it with the sample's saved files.

**Delivery:** A branch and pull request in the OnCue repository, with both samples, their measured render times, and the README, version and changelog updated. You decide the merge.

**Approval:** Approved by Shawn on 2026-12-28.
