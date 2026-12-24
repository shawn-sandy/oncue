---
status: approved
created: 2026-12-23
repo: shawn-sandy/oncue
artifact: 6288f495-60bf-4b40-a85e-674dcc5b2658
---

# Implementation brief: general videos with HyperFrames, set up in one step

**View:** [published page](https://claude.ai/artifact/DAiY6Zw18YiPyMQZASkPkT)

**Goal:** Someone says what they want a video about, and OnCam makes it with HyperFrames: no presenter, no paid engine, and no terminal. It fills the gap between OnCue's explainers, which teach a topic, and OnCam's hosted videos, which have a person talking.

**Scope:**

- A `general-video` skill in OnCam for four kinds of video: a website or product tour, a top-five style list, a numbers or results story, and an edit of footage the person already has.
- One short interview: what it is about, which kind, how long, and which voice. The kind is suggested from the request, so most people only confirm it.
- A storyboard of still frames to approve before the full render.
- A one-step setup: the first video checks the computer, says in one message what it will download and how big it is, and after one yes installs what is missing and shows a 3-second test clip. A copy of HyperFrames already on the computer is found and used when its version is supported. Later runs skip setup, and "check my setup" repairs a broken one.
- A setup page in the docs, `docs/hyperframes-setup.md`, linked from OnCam's README. It covers the one-step way, the manual way below, checking, updating, removing and common problems.

**Setup and install:**

What a person needs: Node.js 22.19 or newer, and FFmpeg. OnCam's setup will fetch FFmpeg itself. To connect HyperFrames to Claude Code by hand, today:

```bash
claude plugin marketplace add heygen-com/hyperframes
claude plugin install hyperframes@hyperframes
npx hyperframes doctor
```

Then start a new Claude Code session, or run `/reload-plugins`, and ask for a video. On a Mac, `brew install ffmpeg` adds FFmpeg if the last command says it is missing. In the Claude chat app, HyperFrames is a connector instead: Customize, Connectors, Discover. It needs a HeyGen account and runs on HeyGen's servers.

**Constraints:**

- **What the setup can do by itself:** HyperFrames, FFmpeg (the program that saves the video) and a browser for rendering, all kept in OnCam's own folder. A test on Linux on 2026-12-23 installed HyperFrames and FFmpeg this way in 13 seconds and rendered a video.
- **What it cannot do:** install Node.js 22.19 or newer. If it is missing, setup gives one download link and carries on when the person says it is done.
- **Size:** about 540 MB for HyperFrames and FFmpeg as tested, plus about 355 MB if the person picks Kokoro, the free voice. Trim the first number if possible. The interview asks which voice to use, Kokoro or ElevenLabs, as the free explainers brief describes. Kokoro and its caption timing come from the free explainers brief, built once and shared.
- Nothing is installed without a yes, nothing needs an administrator password, and system programs are not changed.
- HyperFrames sends usage data unless told not to. Setup turns that off and says so.
- HyperFrames' version is fixed and tested before each update, because it changes often.
- Every video also writes the script, word timings and credits files that OnAir reads, so it can be published the same way as an OnCue video.
- If this is built before the host, it also creates the OnCam plugin itself: its manifest, README and changelog.
- The person's own footage is copied, never changed. A site that needs a sign-in is not captured; OnCam asks for screenshots or a recording.
- Assumed: videos are vertical unless the person asks for widescreen.
- Real screens and real numbers only: no invented product screens or results.
- The $3 budget and estimate rules from the OnCam blueprints apply. This brief replaces step 6 of the engines blueprint.
- Not included: presenters, music videos, 3D, Windows support, and HyperFrames' paid cloud or Studio app.

**Developer handoff:**

Before merging:

- [ ] Run the setup on a Mac that has never had HyperFrames or FFmpeg, following only the setup page, and say where you got stuck.
- [ ] Watch one video of each kind and say which are good enough to ship.

**Acceptance criteria:**

- [ ] On a clean Mac with Node.js, the first request reaches a playing test clip after one yes and no typed commands. On a Mac that already has HyperFrames, nothing is downloaded twice.
- [ ] With Node.js missing, a download refused or the internet off, setup stops with one plain next step, and running it again picks up where it left off.
- [ ] Each of the four kinds gives a finished 9:16 video with voice, readable captions and graphics, `npx hyperframes check` reports no errors, and OnAir can prepare it for posting.
- [ ] With the Kokoro voice, the estimate and the final record both show $0.
- [ ] A request that is really an explainer or needs a presenter is pointed to OnCue or the hosted video, and a missing screenshot or number is asked for, never made up.
- [ ] `npm run validate` passes, with tests for setup using fake downloads, the setup page's commands match what setup runs, and existing OnCue videos are unchanged.

**Delivery:** A branch and pull request in the OnCue repo, with one sample of each kind and the setup time measured on a Mac. You decide the merge.

**Approval:** Approved by Shawn on 2026-12-23.
