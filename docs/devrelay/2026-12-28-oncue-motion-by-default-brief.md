---
status: approved
created: 2026-12-28
updated: 2026-12-28
repo: shawn-sandy/oncue
priority: Medium
difficulty: Medium
issue: https://github.com/shawn-sandy/oncue/issues/182
artifact: C4EoCB1zsAvkEeAMza3iKj
published: 950d1fedd988
---

# Implementation brief: OnCue: Motion in every video

**View:** [published page](https://claude.ai/artifact/C4EoCB1zsAvkEeAMza3iKj)

**Issue:** [#182](https://github.com/shawn-sandy/oncue/issues/182)

**Goal:** A new OnCue video feels like a real video instead of a slideshow, because its key moments keep moving. Claude picks those moments, the person can change them, and it costs no extra money. This makes OnCue more appealing to people who want explainers.

**Scope:**

- One question in the opening interview: "How much motion: none, a few key scenes, or most of the video?" A few key scenes is the default. One line under it says what motion costs: "Motion takes longer to make and uses more of your AI plan, or costs more if you pay per use." The answer is saved with the video, `director` uses it without stopping, and a series keeps it for each episode.
- Claude's picks on the review page, before the voice is recorded or anything is drawn. Each motion scene has a label and a one-line reason, such as "Scene 4 moves: it shows a process", and a rough estimate of the added time and AI use. The person can add, remove or change motion there.
- Motion shapes that work like OnCue's story shapes. Each is a short guide, not a fixed template: when it fits, what moves, how it starts and ends, and its rules. Claude draws the scene for this video from the guide, so no two have to look alike. The first six are below, and a new shape is added as one file.
- Custom motion whenever the person asks, such as "have the logo unfold like a map", or when no shape fits. It follows the same scene rules and gets the same preview.
- Changes to a finished video in plain words: "make scene 4 move", "take the motion out of scene 2", "use Loop here instead", "slow scene 4 down". Only that scene is redrawn, with a short preview to approve before the new render.

**Constraints:**

- **The first six shapes:**
  - **Flow:** steps travel along a path. For a process or a handoff.
  - **Journey:** the camera moves through a bigger picture. For a system or an overview.
  - **Count:** a number climbs and its chart fills. For results and amounts.
  - **Change:** one thing becomes another. For before and after.
  - **Loop:** steps go around and start again. For habits and cycles.
  - **Compare:** two sides grow or shift against each other. For choices and trade-offs.
- **Build first:** "OnCue: Moving scenes" (`2026-12-28-oncue-motion-skill-brief.md`, issue 174). Its scene rules, layout check, preview with sound and out-of-date check all apply here. This brief adds the default, the picks, the shapes and the changes.
- The shapes share a small set of drawing parts, such as paths, counters, the camera and timing. Claude reuses those instead of writing them again, which is what keeps its work down.
- **Telling people the cost:** OnCue cannot see how someone pays, so everyone gets the same line, and it names no exact price. Before drawing "most of the video", it shows a rough estimate and waits for a yes. If the person says they pay per use, the estimate is also given in dollars, from the model's published price and its date. `director` never picks "most" on its own.
- A few key scenes means two or three a minute, one in a video under 30 seconds, and never two in a row. Lists, quotes and calls to action stay as they are. Most means every scene except those.
- Where the video cannot be rendered, such as a chat with no computer access, the question is skipped.
- A logo or product picture in a motion scene comes from the person's own file. It can move, fold or split, but is never redrawn.
- Every planned motion scene keeps its normal scene underneath. If drawing fails or no browser can start, the video uses the normal scene and says so.
- A project whose design rules forbid an effect, such as counting numbers, does not get that shape unless the person asks for it by name.
- Existing videos and decks turned into videos do not change unless the person asks. Any new field in `short.json` is optional.
- Changing motion never changes the narration or records the voice again. The old video is kept.
- Not included: a visual motion editor, sound effects for motion, and motion in OnCam.

**Cost, tested on 2026-12-28:** Estimates for a one-minute Short, on a small Linux computer with no graphics card.

- **Money:** none added. The free voice still makes the whole video $0.
- **Render time:** about 2.5 minutes today, 3 minutes with two motion scenes, and 5 minutes with motion throughout.
- **Claude's work:** a custom motion scene took about 25 times more writing than a normal one. The shared drawing parts are there to bring that down, so the build measures it.
- **What it buys:** in the same short script, something visibly moved about half the time today, and nearly all the time with one motion scene.

**Developer handoff:**

Before merging:

- [ ] Watch the same Short with none, a few and most, with sound, and say whether a few is the right default.
- [ ] Look at two samples of each shape, and say which are good enough to ship and whether each pair looks different enough.

**Acceptance criteria:**

- [ ] With no answer to the question, a new one-minute video gets two or three motion scenes. None gives today's video, and most moves every scene that allows it. The cost line is always shown with the question, and "most" draws nothing before its estimate gets a yes. Proven by tests on the three answers.
- [ ] The review page labels each motion scene with its reason and added time, and removing one there means it is never drawn.
- [ ] Each of the six shapes, used for two different subjects, gives two scenes that look different, pass the layout check at 1080×1920 and 1920×1080, and use the video's own words, colors and timing. A custom request is drawn as asked and passes the same check. A shape file added in a test is found and offered.
- [ ] A scene made from a shape needs at most half the writing of a custom one drawn without the shared parts, measured on one sample of each shape. The measured numbers replace the estimates people are shown.
- [ ] "Slow scene 4 down" on a finished video redraws only scene 4, keeps the voice recording and the old video, and shows a preview first.
- [ ] A video made before this change renders the same frames as before, a failed motion scene falls back to its normal scene, and `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` pass.

**Verification:** In a new project, ask for a one-minute explainer about how a recipe goes from idea to dinner and give no answer about motion. The review page shows two or three labelled scenes. Remove one, approve, and watch the finished video with sound. Then say "make scene 2 move": only scene 2 changes. Anyone can repeat it with the sample's saved files.

**Delivery:** A branch and pull request in the OnCue repository, with a sample of each shape, the same Short at all three levels, their render times, and the README, version and changelog updated. You decide the merge.

**Approval:** Approved by Shawn on 2026-12-28. Decided with him: a few key scenes by default, picks shown on the review page, changes by asking, and motion shapes that guide like story shapes, with custom motion always allowed.
