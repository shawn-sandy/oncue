---
status: approved
created: 2026-12-23
updated: 2026-12-28
repo: shawn-sandy/oncue
priority: Medium
difficulty: Medium
issue: https://github.com/shawn-sandy/oncue/issues/180
artifact: 6288f495-60bf-4b40-a85e-674dcc5b2658
published: eaf2430e2170
---

# Implementation brief: OnCam 3: Videos without a presenter

**View:** [published page](https://claude.ai/artifact/DAiY6Zw18YiPyMQZASkPkT)

**Issue:** [#180](https://github.com/shawn-sandy/oncue/issues/180)

**Goal:** Someone says what they want a video about, and OnCam makes it with OnCue's engine: no presenter, no paid engine, no terminal and nothing extra to install. It fills the gap between OnCue's explainers, which teach a topic, and OnCam's hosted videos, which have a person talking.

**Scope:**

- A `general-video` skill in OnCam for three kinds of video: a website or product tour, a top-five style list, and a numbers or results story.
- One short interview: what it is about, which kind, how long, and which voice. The kind is suggested from the request, so most people only confirm it.
- Pictures from what OnCue already draws: `screen` beats that move across real screenshots for a tour, list and chart scenes, and the `motion` skill for scenes that keep moving. For a public site, the skill takes the screenshots itself.
- A storyboard of still frames to approve before the full render.
- Word captions, two or three words at a time.

**Constraints:**

- OnCue's own setup is the only setup. There is no HyperFrames install, and a missing browser is handled by the shared search in "OnCue: Moving scenes".
- **Build first:** "OnCue: Moving scenes" (`2026-12-28-oncue-motion-skill-brief.md`), and the captions in step 6 of "OnCam 1: Videos with a presenter". Those captions need no host, so they do not wait for the presenter's look test. If this comes before the host, build them with it, and create the OnCam plugin itself: its manifest, README and changelog.
- The interview asks which voice to use, Kokoro or ElevenLabs. Kokoro comes from the free explainers brief, built once and shared.
- A site that needs a sign-in is not captured; OnCam asks for screenshots or a recording.
- Real screens and real numbers only: no invented product screens or results.
- Every video also writes the script, word timings and credits files that OnAir reads, so it can be published the same way as an OnCue video.
- Assumed: videos are vertical unless the person asks for widescreen.
- The $3 budget and estimate rules from OnCam 1 and 2 apply. This brief is step 3 of "OnCam 2: Choosing voice and video tools".
- Not included: presenters, 3D, music-led edits, and editing the person's own footage. The last two are the optional HyperFrames steps in OnCam 2, because OnCue's clips are silent and it does not find beats.

**Developer handoff:**

Before merging:

- [ ] Watch one video of each kind with sound and say which are good enough to ship.

**Acceptance criteria:**

- [ ] Each of the three kinds gives a finished 9:16 video with voice, readable captions and graphics, passes the engine's `check`, and OnAir can prepare it for posting.
- [ ] On a computer where OnCue already renders, the first request downloads nothing except the free voice, and only after a yes.
- [ ] A tour of a public site uses screenshots taken from it. One behind a sign-in asks for screenshots and makes nothing up.
- [ ] With the Kokoro voice, the estimate and the final record both show $0.
- [ ] A request that is really an explainer goes to OnCue, one that needs a presenter goes to the hosted video, and a missing number is asked for.
- [ ] `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` pass, and existing OnCue videos are unchanged.

**Verification:** Say "make a 30-second tour of our website, no presenter", pick Kokoro, approve the stills and render. The estimate is $0, the screens are the site's own, and the video plays with voice and captions. Anyone can repeat it with the same address.

**Delivery:** A branch and pull request in the OnCue repo, with one sample of each kind and its render time. You decide the merge.

**Approval:** Approved by Shawn on 2026-12-23. Revised on 2026-12-28 at Shawn's request: OnCue's engine replaces HyperFrames, and footage editing moved to the optional HyperFrames steps.
