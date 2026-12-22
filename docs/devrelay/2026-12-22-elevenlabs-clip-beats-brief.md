---
status: draft
created: 2026-12-22
---

# Implementation brief: generated video clips for clip beats (DRAFT)

> **Draft, not approved. Do not build from this yet.**

**Goal:** Ask for a video clip for a beat and have OnCue price it, make it with ElevenLabs and place it, so videos get real motion without leaving the workflow.

**Scope:**

- A skill that writes a prompt for a chosen beat, shows the price, generates on a yes and places the MP4 in a `clip` beat.
- A cheap draft model first, with a better model only when asked. The frame matches the video format, silent, with room left for the words on top.
- Optionally start from the video's own still (a depth render or illustration) so the clip matches the rest.
- An engine option to loop or slow a clip that is shorter than its beat (today it holds the last frame).

**Constraints:**

- Nothing is generated without a yes on the price, and a failed or slow generation is never retried on its own.
- Spend stays under the video's credit limit (2,000 by default).
- Videos without generated clips behave as they do today. JavaScript is type-safe.
- Not included: talking presenters, generated audio from the clip, or editing inside a clip.

**Acceptance criteria:**

- [ ] The price and model are shown before any generation, and saying no spends nothing.
- [ ] A yes produces one clip, saved beside `short.json` and played by its beat in a rendered video.
- [ ] A price above the remaining credit limit is refused by name.
- [ ] Words on the clip stay readable in a still from the finished video.
- [ ] A short clip loops or slows as chosen; with no choice it holds the last frame as today.
- [ ] `npm run validate` and the engine tests pass, covering the new clip options.

**Cost notes (estimates from 2026-12-22, list price in credits, may change):** LTX v2 fast 1,450; Veo 3.1 Lite 6s 1080p 1,818; Veo Fast 3,636; Veo 3.1 7,271; Seedance 2.5 5s 720p 16,800. One Veo Lite test clip was charged 909 credits with a launch discount.

**Open questions:** Which model is the default? Is this a new skill or part of an existing one? Is loop/slow in the first version?

**Delivery:** A branch and pull request in the OnCue repo with test results and one rendered example. You decide the merge.

**Notes (follow-up, as of 2026-12-22):**

- Decide the open questions above: default model, new skill or existing one, and whether loop/slow is in the first version.
- Approve or change this draft before building.
- It is in pull request #156, so merging that brings it in while still a draft. Add to the description: "Also includes a DRAFT, not approved, brief for generated video clips in clip beats."

**Approval:** Not requested yet. This is a draft for review.
