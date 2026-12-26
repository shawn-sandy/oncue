---
status: done
branch: feat/cover-art-choice
issue: https://github.com/shawn-sandy/oncue/issues/171
created: 2026-12-25
updated: 2026-12-26
repo: shawn-sandy/oncue
priority: Medium
difficulty: Small
artifact: ccfb160d-833a-467e-96e5-757621a6e6d0
published: 1987f8392a9a
---

# Implementation brief: Choose ElevenLabs or Opus 5.6 for cover art

**View:** [artifact page](https://claude.ai/artifact/SK6FA7U4vUd55NwEiScepF)

**Issue:** [#171](https://github.com/shawn-sandy/oncue/issues/171)

**Goal:** When someone makes a cover, OnCue asks who makes the picture, ElevenLabs or Claude Opus 5.6, and recommends the one that suits it. Making the picture never switches the session's model, and the token cost of a drawn cover is kept small and known.

**Scope:**

- **The question:** once the picture idea is agreed, the cover skill asks "ElevenLabs or Opus 5.6?" with the strength and cost of each. The person's own photo stays a third answer.
- **A recommendation that fits the picture:** Opus 5.6 is recommended only for inanimate objects, shapes and graphics. Any person, animal or character, even small or in the background, recommends ElevenLabs. If someone picks Opus 5.6 for one of those, OnCue says Opus does not draw living things well and offers ElevenLabs, a photo, or a version without them.
- **How each one runs:** ElevenLabs is a direct connector call from the current session; it makes the picture on its own servers and starts no Claude subagent. Opus 5.6 draws in one subagent set to that model, which saves the SVG and a PNG for the cover engine and returns only the file names and a one-line note.
- **Room for more engines:** the choices live in one short list (name, best for, cost, how it runs), so the next engine is one new entry.
- **Docs and release:** image routing, the cover skill and the changelog agree; version bump.

**Constraints:**

- Never switch the session's model or effort to make cover art. Only the Opus 5.6 path starts a subagent; the ElevenLabs path never does.
- The cover engine accepts only PNG or JPEG. The Opus SVG is converted with the visuals skill's existing step; ElevenLabs art is saved as a PNG or JPEG.
- Token limits for the drawing subagent: it gets only the picture idea, brand colours, art style, size and title area, never the conversation or whole skill files. One subagent per cover: one drawing, one look, at most one fix. A later change sends only the saved SVG and what to change.
- Say before drawing that Opus 5.6 uses Claude tokens but no ElevenLabs credits.
- Where the host cannot start a subagent on Opus 5.6, say which model would draw in the session and wait for an answer.
- ElevenLabs still shows its credit estimate and waits for a yes. If it is not connected, say so and offer the other choices; never swap silently.
- A choice named in the request skips the question. A revision reuses the cover's last choice.
- When OnCue runs inside ChatGPT or Codex, it keeps using their built-in image tool, since Opus is not available there.
- Assumed: director mode asks at kickoff, not midway; a free run keeps today's drawn cover.
- Not included: using ChatGPT or Codex as an engine from inside Claude (its own brief), any other new engine, story illustrations and other beat pictures, new cover styles, changes to the render engine.

**Acceptance criteria:**

- [x] A cover of an object, with no source named, gets the question with Opus 5.6 recommended, before any art is made (run in a test project).
- [x] A cover with a person, and one with an animal, each get ElevenLabs recommended with the reason given (two runs).
- [x] Choosing Opus 5.6 renders covers in all four formats with no ElevenLabs call, exactly one subagent on Opus 5.6, and no change to the session's model (run on a session using another model, tool log and PNGs).
- [x] Choosing ElevenLabs shows an estimate and generates nothing until a yes; after the yes, the picture is made with no subagent started (run with one paid picture, tool log).
- [x] The drawing subagent's token use is measured on one object cover and recorded in the pull request, and its handoff holds only the listed items (run, subagent log).
- [x] The repo's validation and engine tests pass (`npm run validate`, `npm run engine:test`).
- [x] After release: the installed plugin lists the `cover-artist` helper, and a cover drawn from a session on another model uses it once and keeps the session's model.

**Verification:** In a test project, ask "make a cover for this story" for a story about an object. Take Opus 5.6, then open the 9:16 and 16:9 covers and check the title is readable and the colours are the brand's. Then ask for a version with a dog in it, and check that OnCue now recommends ElevenLabs.

Ran: a Sonnet 5.6 session got "make a still cover for this story" for a story about a key and recommended Opus 5.6. The picture was then drawn by one Opus 5.6 subagent and rendered in all four formats; the title is clear and the colours are the brand's. The same request for stories with a dog and a runner recommended ElevenLabs. After a yes to the estimate, the runner picture was made by one direct ElevenLabs call with no subagent, for 548 credits, and rendered in all four formats from the preview copy, because this session's network blocks the full-size download.

Ran 2026-12-26, after release: in a Sonnet 5.6 desktop session with OnCue 2.67.0 installed, which lists the `oncue:cover-artist` helper, "make a still cover for this story" for a story about a kettle led to an Opus 5.6 recommendation; the answer was set in advance as Opus 5.6. The session log shows exactly one subagent, all its turns on Opus 5.6, no ElevenLabs call, and every turn of the session itself on Sonnet 5.6. The helper's first PNG conversion failed because the test's copy of the engine lacked Playwright; after installing it, the same helper was resumed to convert and check the picture. All four formats rendered; the title is readable and ground, text and accent are the test brand's colours. The gas flames are a muted blue outside the brand palette, as the shot asked for a blue flame. The helper used 41,189 tokens.

**Delivery:** One pull request on the OnCue repo with the rendered test covers attached.

**Approval:** Approved 2026-12-25.
