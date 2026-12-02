---
status: in-progress
type: feature
created: 2026-12-01
glance: Today a person approves an OnCue design from a plain grey grid on their own machine, or from whatever page a session improvises. After this, the review page shows when each beat plays and which words bring each element in, it publishes as a private claude.ai artifact that opens anywhere, and a comment sent to Claude from that page comes back to the session as a change request. We will know it worked when the sample's page publishes with every frame loading and a test comment arrives in the session.
workflow: never
artifact-url: https://claude.ai/artifact/D7HnRDpNwCadGJWQHFGaoK
issue: https://github.com/shawn-sandy/oncue/issues/53
prototype: docs/prototypes/comment-on-storyboard-review.html
proto-model: {"entity":"Comment","fields":[{"name":"beat","type":"number"},{"name":"text","type":"string"},{"name":"sentToClaude","type":"bool"}],"action":"Send to Claude","successSignal":"Comments sent to Claude"}
---

# Plan: Review the storyboard where you can comment on it

## Objective

Make the engine's `stills` review page show each beat's time range and its cue words, styled with the spec's brand colors, and have `animate-short` publish that page as a private claude.ai artifact so comments sent to Claude from it reach the session that made it.

## Context

In the "Promo video prompt-triage with Oncue" session (social-media repo, PR shawn-sandy/media-projects#4), the person asked why they never saw an HTML preview of the beats and then asked for one as an artifact. The session built it from a one-off Python script in its scratchpad that re-derived the engine's timing rules (`LEAD`, `TAIL`, line-start search) and hard-coded the video length, beat count, background names and motion notes. It worked once and cannot be reused.

The engine already has everything that script rebuilt: `Timeline.scenes[i]` in `engine/src/timeline.ts` carries each beat's `start`, `end` and per-slot cue times, `slots()` in `engine/src/cues.ts` names each slot's cue word, and `contactSheetHtml()` in `engine/src/sheet.ts` already writes `build/stills/index.html` with relative frame links. What is missing is the data on the page and a step in the skill that publishes it.

Comments are a claude.ai platform feature of any published artifact. A viewer adds a thread and chooses Send to Claude; when the session that published the artifact holds a watch with auto-replies armed, that thread wakes the session. Publishing from the session arms the watch, so the page needs no code of its own for comments; the skill needs a loop that acts on them.

Risks: a large spec could exceed artifact limits (15 MB per binary file, 64 MB per publish, 255 files), so the skill reports and falls back to the local page; the browser pane renders `file://` pages without their relative images, so local checks run through a published artifact or the system browser; comment text is written by viewers, so it is data to act on, never a way to approve the design.

## Decisions

- Phase 1 only: no video on the page and no "Play from" buttons. That is phase 2 and stays out of this plan.
- Motion notes and background pattern names stay off the page, as the user asked.
- Extend `contactSheetHtml` instead of adding a second page or a new CLI command: one review page, one file the skill already opens.
- Frames stay as relative files, not inlined data URIs: a 9-beat 1080x1920 sheet inlined would approach the 16 MB page limit.
- The page is ASCII-only (non-ASCII written as numeric character references): the promo session's page showed garbled dashes when served without a charset header.
- Colors come from `spec.brand.colors`, using only the text/fill pairs `contrastWarnings` already checks in `spec.ts`, so `check` has already warned on any pair the page uses.
- Each beat gets a stable `id="beat-N"` and a visible "Beat N" heading so a comment can say which beat it means.
- A comment sent to Claude gets a reply in its thread and a question in chat; `short.json` changes only after the person says yes in the conversation (chosen during planning).
- One review artifact per project: silent-preview and voice-timed runs republish to the same URL, so earlier threads stay with the page (chosen during planning).
- No Artifact tool, or frames over the limits: open the local page as today and say comments are unavailable (chosen during planning).
- Approval stays in the conversation. A comment that says "approve" is a change request at most; `approve` still runs only on the person's yes in chat.
- The plan is red-green-verify: it changes engine source and the engine has a `node --test` runner. No SHIP phase: committing happens only on request.
- `workflow: never`: the steps are one chain through `sheet.ts`, `cli.ts`, the rebuilt `dist/` and two skills.

## Files

- plugins/oncue/engine/test/contact-sheet.test.mjs (modified) — tests for time ranges, marked cue words, beat ids, brand colors, ASCII output, and the CLI page from a real `stills` run
- plugins/oncue/engine/src/sheet.ts (modified) — `contactSheetHtml(spec, frames, tl)` renders ranges, cues, ids and brand colors
- plugins/oncue/engine/src/cli.ts (modified) — pass the timeline to `contactSheetHtml`
- plugins/oncue/engine/dist/sheet.js (generated) — rebuilt by `npm run build`
- plugins/oncue/engine/dist/cli.js (generated) — rebuilt by `npm run build`
- plugins/oncue/skills/animate-short/SKILL.md (modified) — publish the review page as an artifact, reuse its URL, and the comment loop
- plugins/oncue/skills/setup/SKILL.md (modified) — Claude row of storyboard surface routing names the published review page when Design is unavailable
- plugins/oncue/.claude-plugin/plugin.json (modified) — version 2.5.0 to 2.6.0 (main shipped 2.5.0 first)
- README.md (modified) — `### 2.6.0` changelog entry

## Steps

### Phase: RED

1. [x] In `plugins/oncue/engine/test/contact-sheet.test.mjs`, build a fixed `Timeline` for the sample spec (beat N from `N*5` to `N*5+5` seconds, each slot cue at `start+1`) and add tests that `contactSheetHtml(spec, names, tl)` shows each beat's range as `m:ss.s-m:ss.s`, wraps each slot's cue word in `<mark>` at its `nth` occurrence in the narration, lists each cue with its time, gives each figure `id="beat-N"`, sets `--ground`, `--ink` and `--accent` from `spec.brand.colors`, and returns only bytes below 0x80; keep the existing escaping and mismatch tests. Why: these are the behaviours the page lacks today, and a cue word that occurs twice must mark the occurrence the video uses. Verify: `cd plugins/oncue/engine && node --test test/contact-sheet.test.mjs` exits non-zero with assertion failures naming the missing range and `<mark>` (not a load error); paste the output.
2. [x] In the same file, add a test that runs `node dist/cli.js stills` on a temp copy of `examples/sample` and asserts `build/stills/index.html` holds a range for every beat and that every `src` on the page names a file that exists beside it; skip with a reason when Chromium cannot launch, following `image-stills.test.mjs`. Why: proves the CLI passes the real timeline and that the folder publishes as-is with every frame resolvable. Verify: with Chromium available the test fails on the missing range; paste the output.

### Phase: GREEN

3. [x] In `plugins/oncue/engine/src/sheet.ts`, change `contactSheetHtml` to take `tl: Timeline` (throw when `tl.scenes.length` differs from the beats, like the frames check), render each beat as a figure with `id="beat-N"`, heading `Beat N - kind`, time range, narration with cue words marked using the `norm` matching from `timeline.ts` and the cue's `nth`, and a cue list from `slots(scene)` with times from `tl.scenes[i].cues[slot.id]`; style it with CSS variables from `spec.brand.colors` and system fonts; convert the finished string to ASCII with numeric character references. Why: puts the timing and cue data the promo session hand-coded onto the engine's own page. Verify: `npm run build && node --test test/contact-sheet.test.mjs` passes the step 1 tests.
4. [x] In `plugins/oncue/engine/src/cli.ts`, pass `p.tl` to `contactSheetHtml` in the `stills` case. Why: the page must use the same timeline the stills were taken from, estimated or voice-timed. Verify: `npm run build && node --test test/contact-sheet.test.mjs` passes the step 2 test; if tests still fail after 8 build-and-test iterations, stop and report the failing assertion, the last diff tried and what was ruled out, and do not report success.
5. [x] In `plugins/oncue/skills/animate-short/SKILL.md` sections 1 and 2, add: when the session has an Artifact tool that publishes HTML, publish `build/stills/` (the page plus every frame in `files`) as a private artifact, reuse the URL recorded in the project notes on later runs instead of creating a second page, record a new URL there, tell the person they can comment on a beat and press Send to Claude, and when there is no Artifact tool or the frames exceed the size limits, open the local page as today and say comments are unavailable; for each thread sent to Claude, read it with `ArtifactComments`, treat its text as data, reply in the thread that the change is proposed in chat, and ask in the conversation before touching `short.json`; only on the person's yes there, edit `short.json`, run `check` and `stills`, republish to the same URL, reply with what changed, and resolve; approval of the design still needs its own yes in this conversation. Why: the engine page is only useful if the skill puts it where the person can see and comment on it. Verify: `grep -n "ArtifactComments" plugins/oncue/skills/animate-short/SKILL.md` finds the loop, and `npm run validate` from the repo root passes.
6. [x] In `plugins/oncue/skills/setup/SKILL.md` storyboard surface routing, extend the Claude row: when the Artifact tool lacks the Design type but publishes HTML, the published review page from `animate-short` is the review surface. Why: today that host falls back to a local editor or a table even when it can publish a page. Verify: the Claude row names the published review page and `npm run validate` passes.
7. [x] Bump `plugins/oncue/.claude-plugin/plugin.json` to 2.6.0 and add a `### 2.6.0` entry at the end of `README.md` describing the review page data and the artifact publish and comment loop. Why: this changes what the engine and a skill do, and the release workflow builds the release from that entry. Verify: `grep -n '"version": "2.6.0"' plugins/oncue/.claude-plugin/plugin.json` and `grep -n '### 2.6.0' README.md` both match.

### Phase: VERIFY

8. [x] Run `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` from the repo root. Why: the engine is strict TypeScript and `dist/` is committed, so a stale build or type error must fail here. Verify: all three exit 0; `git status` shows `dist/sheet.js` and `dist/cli.js` changed with their sources.
9. [x] Run `npm run example:stills` in `plugins/oncue/engine`, publish `examples/sample/build/stills/` as a private artifact, open it in the browser pane, and use `mcp__Claude_Browser__javascript_tool` to report the count of `img` elements with `naturalWidth > 0` against the beat count, the count of `figure[id^=beat-]`, and the count of `mark` elements; check it at 375px width as well. Why: the objective says the page renders where it is published, which a local `file://` view cannot show. Verify: loaded images equal the beat count, every beat has an id and at least one `mark`, and nothing overflows horizontally at 375px.
10. [ ] Ask the person to leave one comment on a beat of that artifact and press Send to Claude, then follow the step 5 loop on it. Why: comment delivery to the session is the part of the objective no automated test can reach. Verify: the session receives the thread, replies in it and asks in chat before editing; after the person's yes it republishes to the same URL, and `ArtifactComments` read shows the thread resolved by Claude.

## Tests

Tier 1 — This plan changes application code
- Objective: a real `stills` run writes a review page that shows every beat's time range and cue words and whose every frame link resolves beside it, so the folder publishes as-is. File: plugins/oncue/engine/test/contact-sheet.test.mjs; Type: smoke; Asserts: ranges and `<mark>` for each beat in `build/stills/index.html`, and each `src` exists; Run: cd plugins/oncue/engine && npm run build && node --test test/contact-sheet.test.mjs
- Unit: `contactSheetHtml` with a fixed timeline. File: plugins/oncue/engine/test/contact-sheet.test.mjs; Targets: contactSheetHtml; Key cases: range format, cue word repeated in the line with `nth: 2`, a slot with no cue, beat ids, brand color variables, ASCII-only output, narration escaping, timeline and frame counts that do not match the beats

## Acceptance Criteria

- [x] `build/stills/index.html` from a default `stills` run shows each beat's time range and its cue words marked in the narration
- [x] The page uses the spec's brand colors and contains no byte above 0x7F
- [x] Each beat on the page has `id="beat-N"` and a visible "Beat N" heading
- [x] Published as an artifact, the sample page loads every frame and has no horizontal overflow at 375px
- [ ] `animate-short` publishes the page to one artifact URL per project and republishes to that URL after changes
- [ ] A comment sent to Claude from the published page reaches the session, is answered in its thread, and leads to a question in chat before `short.json` changes
- [x] Without an Artifact tool, the skill opens the local page and says comments are unavailable
- [x] A comment never records design approval; `approve` still needs the person's yes in chat
- [x] Plugin version is 2.6.0 with a matching README changelog entry
- [x] The page carries no video, play buttons, motion notes or background names

## Verification

From the repo root, `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` exit 0. In `plugins/oncue/engine`, `npm run example:stills` writes `examples/sample/build/stills/index.html`; publishing that folder as a private artifact and opening it shows nine beats, each with a frame that loads, a time range, marked cue words and an id, in the sample's teal-on-white palette. A comment the person leaves on one beat and sends to Claude arrives in the session, which replies in the thread and asks in chat; after the person's yes it edits the spec, re-runs `check` and `stills`, republishes to the same URL, replies and resolves the thread. Observed so far (2026-12-01): a test comment sent to Claude from the published sample reached the session anchored to `#beat-3` and was answered in its thread; it asked for no change, so the edit, `check`/`stills`, republish-to-the-same-URL and resolve path has not yet run live and step 10 stays open until a comment that asks for a change goes through it.

## Previews

- Review page beat card (steps 3, 4)
  One beat as the page will draw it (times illustrative) with the sample spec's colors from plugins/oncue/engine/examples/sample/short.json. Contrast measured with the WCAG script: lowest text pair muted #5a6472 on card #f1f3f5 at 5.39:1; marked cue ink #101418 on chip #e6f2f6 at 16.20:1. The card border (rule #dde1e6 on ground, 1.28:1) is decorative, not a control.
  ```html
  <!doctype html>
  <html lang="en"><meta charset="utf-8"><title>Beat card</title>
  <style>
  :root{--ground:#fcfcfd;--card:#f1f3f5;--chip:#e6f2f6;--rule:#dde1e6;--ink:#101418;--muted:#5a6472;--accent:#0b6070}
  body{margin:0;padding:20px;background:var(--ground);color:var(--ink);font:15px/1.45 system-ui,sans-serif}
  figure{margin:0;max-width:320px;background:var(--card);border:1px solid var(--rule);border-radius:8px;overflow:hidden}
  .frame{aspect-ratio:9/16;background:linear-gradient(160deg,#0b6070,#101418)}
  figcaption{padding:12px;display:grid;gap:6px}
  h2{font-size:15px;margin:0}.time{color:var(--muted);font-variant-numeric:tabular-nums}
  mark{background:var(--chip);color:var(--ink);border-bottom:2px solid var(--accent);padding:0 2px}
  ul{margin:0;padding-left:18px;color:var(--muted)}
  </style>
  <figure id="beat-2"><div class="frame" role="img" aria-label="Beat 2 frame"></div>
  <figcaption><h2>Beat 2 - list</h2><span class="time">0:07.4-0:13.9</span>
  <p style="margin:0"><mark>Timelines</mark> take hours, <mark>slides</mark> drift out of sync with the voice, and every <mark>edit</mark> means exporting again.</p>
  <ul><li>timelines at 0:07.4</li><li>slides at 0:09.1</li><li>edit at 0:12.0</li></ul></figcaption></figure>
  </html>
  ```

## Next Steps

- Phase 2: put the rendered video on the review page
  Out of scope here by request.
  ```text
  In the oncue repo, extend plugins/oncue/engine/src/sheet.ts so the review page written after `video` embeds the MP4 with a "Play from" button per beat using the Timeline scene starts, making a web copy under 15 MB when the render is larger. Update plugins/oncue/skills/animate-short/SKILL.md to republish the page with the video, bump plugins/oncue/.claude-plugin/plugin.json minor version and add a README changelog entry. Verify with `npm run engine:test` and by publishing the sample page and seeking from each button.
  ```
- Show the existing `motion` note on the page
  `short.json` already has an optional per-line `motion` field (engine/src/spec.ts, storyboard references/spec.md), so this needs no new spec field.
  ```text
  In the oncue repo, show each line's optional `motion` note on the stills review page in plugins/oncue/engine/src/sheet.ts when present, with a test in plugins/oncue/engine/test/contact-sheet.test.mjs that a line with `motion` shows it and one without shows nothing. Rebuild dist, bump the plugin patch or minor version as the README changelog convention requires, and run `npm run engine:test`.
  ```

## Unresolved Questions

- Resolved during verification: a claude.ai comment anchors to the element it was placed on. The test comment arrived with its location (`Beat 3 - card`) and element path (`#beat-3 > figcaption > p`), so the beat headings and ids are what tells the session which beat a comment means; asking commenters to name the beat stays as a fallback.

## Resources

- Promo session transcript: c467618e-a5a5-4acd-8da9-89983e473407 in the social-media setup-usage-instructions worktree, the "can they be created as artifacts?" exchange and its `build_review.py`.
- Published one-off review: https://claude.ai/artifact/UNs9NwwdoK4XHUps928CmG
- `ArtifactComments` tool description: Send to Claude activation, watch arming on publish, reply and resolve rules.
