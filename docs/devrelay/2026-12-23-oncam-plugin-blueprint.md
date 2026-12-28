---
status: approved
type: feature
created: 2026-12-23
updated: 2026-12-28
repo: shawn-sandy/oncue
priority: Medium
difficulty: High
issue: https://github.com/shawn-sandy/oncue/issues/178
artifact: aeeee8f1-ec53-4032-993c-bb37d3310ddb
published: afb96b520c15
---

# Blueprint: OnCam 1: Videos with a presenter

**View:** [published page](https://claude.ai/artifact/NbtTMcDPY3hgNXMBUq21wQ)

**Issue:** [#178](https://github.com/shawn-sandy/oncue/issues/178)

## Objective

A creator with one idea gets a vertical Short in which an AI presenter opens, hands over to graphics and demos, comes back at key moments and closes. Done when: starting from one sentence, OnCam produces a finished 9:16 MP4 with the presenter on screen for about 15 seconds, her lips matching the voice, word captions on screen, and the host priced and approved before any credits were spent on it.

## Context

- **Why now:** Shawn wants a third plugin for videos that are not explainers. OnCue explains, OnCam presents, OnAir publishes.
- **The reference:** a 58-second Short, "5 Claude Code Plugins That Feel Like CHEAT CODES" (youtube.com/shorts/4_IUOP-OuXM). It runs a cinematic hook (0-5s), the presenter's promise (5-12s), five items (12-54s) and a call to action (54-58s). Each item has a title card, then a split screen: demo on top, presenter below, one or two caption words where they meet. It was reviewed from frames and auto-captions; the audio was not heard.
- **What it is not:** a copy of that video. OnCam borrows the structure, not the presenter, script or footage.
- **What exists:** paused PRs 99 (host skill) and 100 (host drawn in the video) were stopped because of cost. The engine has since gained `clip` beats, which unpack an MP4 into frames.
- **Cost, priced 2026-12-23 on Shawn's ElevenLabs account, before the launch discount, one take:**
  - HeyGen Avatar 6 Turbo: about 302 credits ($0.055) a second. 15 seconds is about 4,500 credits ($0.83); 58 seconds is about 17,500 ($3.19).
  - HeyGen Avatar 6: twice that.
  - A generated 5-second cinematic clip (Seedance 2.5, 720p): about 16,800 credits ($3.06).
- **Risks:**
  - The presenter looks fake. Mitigation: the look test runs first, and nothing else is built until Shawn accepts it, except the captions that need no host.
  - Lips drift from the voice. Mitigation: a recorded map ties each stretch of the clip to the voiceover, and a changed voiceover makes the clip stale.
  - Existing videos change. Mitigation: every new field is optional, and a test compares output without them.
  - Scenes do not fit the top panel. Mitigation: the existing fit guard measures them there, and stills are checked.
  - ElevenLabs file downloads are refused in cloud sessions. Mitigation: ask the person to attach the file, or run on their own computer.

## Decisions

- Key moments is the default, because it costs about a quarter of a full-time presenter.
- A full-time presenter runs only when the person asks for it. The interview never offers it, and the skill's docs say how to ask.
- The host's lines are joined into one short audio file and lip-synced once, because one take keeps her performance consistent and needs one upload and one charge.
- The host is drawn inside the page from unpacked frames, the way `clip` beats are, instead of PR 100's ffmpeg overlay, because that overlay would cover the captions and the frames keep rendering a pure function of time.
- PRs 99 and 100 are sources, not merges: the host design steps, portrait guide, stale-clip check and roles move over. Shawn closes them once OnCam ships.
- The engine stays in OnCue. OnCam calls OnCue's skills by name and has no engine, because a second renderer means every fix lands twice.
- The interview asks which voice to use, Kokoro (free) or ElevenLabs (paid), with a short description of each (decided by Shawn on 2026-12-23). The host is lip-synced to that recording either way.
- The default model is HeyGen Avatar 6 Turbo, because it was the cheapest talking-head model priced. The better model needs its own yes.
- The budget for an average one-minute Short with the defaults is $3 (set by Shawn), about 16,500 ElevenLabs credits at his plan's rate. A key-moments Short needs about $1.37 of it, counting OnCue's 20% reserve and an ElevenLabs voiceover and transcript. With Kokoro it needs less.
- OnCam estimates the whole video before anything paid is made. When the estimate is over $3, it says so, shows what drives the cost and asks before going on. A full-time Turbo host is about $4.07 with the reserve, so it always asks.
- $5 is the hard stop: nothing goes past it unless the person raises it. New portraits are made once per project and priced separately.
- The hook uses an OnCue picture with a camera move. A generated cinematic clip is made only when asked for, because it costs more than the presenter.
- Hosts are invented people. No real, named person is imitated, in the presenter or in the hook. A person may use their own photo.
- `assemble` writes `short.json` and hands it to OnCue to render.

## Files

- docs/devrelay/oncam-look-test/** (new) — notes and stills from the look test
- plugins/oncue/engine/src/spec.ts (modified) — `host`, `role` and `captions` fields and their validation
- plugins/oncue/engine/src/clips.ts (modified) — unpacks the host clip by its map
- plugins/oncue/engine/src/scenes.ts, render.ts, deck.ts, cli.ts (modified) — host layer, split layout, captions, deck notes
- plugins/oncue/engine/dist/** (generated) — committed build
- plugins/oncue/skills/storyboard/references/spec.md (modified) — rows for the new fields
- plugins/oncam/skills/** (new) — `presenter`, `script`, `b-roll`, `perform`, `assemble`, `produce`
- plugins/oncam/scripts/host-audio.mjs, host-clip.mjs, ledger.mjs (new) — host audio and map, stale check, spend record
- scripts/test/oncam-*.test.mjs (new) — tests for those scripts
- plugins/onair/skills/youtube/** (modified) — the altered-content answer
- plugins/oncam/.claude-plugin/plugin.json, README.md, CHANGELOG.md (new) — plugin manifest and docs
- .claude-plugin/marketplace.json, README.md, CLAUDE.md, plugin versions (modified) — registration and release

## Developer Handoff

### Before starting

- [ ] Approve one 15-second look test on ElevenLabs: about $0.83, or about $0.42 while the launch discount lasts, plus about $0.28 for a 5-second Kokoro lip-sync check if you pick the ElevenLabs voice, and one set of portraits, priced first. Why you: it spends your credits. Blocks: step 1. Confirm: say "run the look test".
- [ ] Pick the test presenter from four generated portraits. Why you: it is your taste, and the face sets the look. Blocks: step 2. Confirm: name the portrait you chose.
- [ ] Watch the look test and accept or reject it. Why you: only you can say whether she meets your "no AI slop" bar. Blocks: steps 3 to 15, except the captions that need no host. Confirm: say "go" or what is wrong.

### Before merging

- [ ] Watch the finished example Short on a phone, with sound. Why you: lip-sync and caption size need a real ear and a real screen. Blocks: the merge. Confirm: her lips match and the captions are readable.

### After merge

- [ ] Close PRs 99 and 100. Why you: they are your parked work. Confirm: both show as closed.

## Steps

### Lane: look-test (owns: docs/devrelay/oncam-look-test/**)

1. Record about 15 seconds of host lines with the voice Shawn picks, plus one 5-second Kokoro line if he picks ElevenLabs, and generate four portraits with the prompt rules in PR 99's `references/portrait.md`, showing the price first. Why: moves "the presenter is accepted before the build"; the test needs a real face and voice. Verify: four portraits, the chosen voice file and a Kokoro recording exist (one file if he picks Kokoro), and the credits charged are in `docs/devrelay/oncam-look-test/notes.md`.
2. Lip-sync the chosen portrait once with HeyGen Avatar 6 Turbo, and lip-sync the 5-second Kokoro line too if ElevenLabs was picked, then lay out one full-frame shot and one split-screen shot by hand with ffmpeg, captions included. Why: moves "the presenter is accepted before the build"; it proves the look and the price for about a dollar, and Kokoro is the voice used when nobody answers, so her lips must match it whichever voice is picked. Verify: a test MP4 plays with sound, the host's lips match a Kokoro recording, `notes.md` records estimated and charged credits, and Shawn has said go or no-go.

### Lane: engine (owns: plugins/oncue/engine/**, plugins/oncue/skills/storyboard/references/spec.md; after: look-test)

3. Add optional `host` (`clip`, `map`), per-line `role` (`host` or `split`) and `captions` (`word`) to `src/spec.ts`, with validation in `loadSpec` and rows in `spec.md`. Why: moves "existing videos are unchanged"; `short.json` is the contract between the skills and the engine. Verify: `npm test` passes new cases for a missing clip, a role with no host and a beat the map does not cover, each naming the field.
4. Unpack the host clip in `src/clips.ts` by its map: each host beat gets the frames for its own words, holding the first and last frame around them. Why: moves "her lips match the voice"; the clip holds only her lines, so its time is not the video's time. Verify: a test clip with a visible frame counter shows the expected number at the first and last word of two separate host beats.
5. Draw the host in `src/scenes.ts` and `src/render.ts`: full frame for `host`, and for `split` the scene in a top panel of about 38% with the host below. Why: moves "one Short holds full-frame, split and graphics-only beats". Verify: stills of `list`, `clip`, `screen` and `html` beats in the panel all report `fits: true`, and two runs produce identical frames.
6. Draw word captions from `words.json` above every other layer, two or three words at a time: on the seam in split beats, and above the platform's button area elsewhere. The `captions` field from step 3 and every caption outside a split beat need no host, so they can be built before the look test, with "OnCam 3: Videos without a presenter". Why: moves "each caption shows on its word". Verify: stills at ten word times show the right word, inside the safe area, over both light and dark scenes.
7. Mark host beats in the deck's speaker notes in `src/deck.ts`, rebuild `dist/`, and measure render time with and without a host. Why: moves "existing videos are unchanged" and the ship gates. Verify: `npm run engine:typecheck`, `npm run engine:test`, `example:deck` and `example:stills` pass, the sample's frames match those from `main`, and the two render times are in the pull request.

### Lane: skills (owns: plugins/oncam/skills/**, plugins/oncam/scripts/**, scripts/test/oncam-*.test.mjs; after: look-test)

8. Write `scripts/host-audio.mjs`: cut the host beats out of `voiceover.mp3` using `words.json`, join them with short silences and write `host-map.json`; move `host-clip.mjs` over from PR 99. Why: moves "her lips match the voice" and "key moments is the default"; this is what keeps the bill near 15 seconds. Verify: tests confirm the map's times to within one frame, warn above 20 seconds of host, and report a clip as stale after the voiceover changes.
9. Port the budget rules of the director's `ledger.mjs` (20% margin, minimum charges, refuse and stop) with a $3 budget (16,500 credits) and a $5 hard stop (27,500 credits), and add an `estimate` command that totals the whole video from its script, leaving out its decisions page, which imports a file from OnCue's story skill. Why: moves "no paid call without a price and a yes". Verify: tests show the margin and minimums match OnCue's, a call above the remaining ceiling is refused by name, a key-moments Short stays under $3, a 58-second Turbo host is reported as over $3 and waits for a yes, and the same host on the better model is refused.
10. Write the `presenter` and `perform` skills: design a reusable host per project (face, voice, setting), then price and make one talking clip. Why: moves "a project's host is reused" and "no paid call without a price and a yes". Verify: following `perform` with no approval ends with a price and no clip; a second video finds the saved host and generates no portrait.
11. Write the `script` and `b-roll` skills: hook, promise, items and call to action with a role on every beat, then a visual for each beat from screenshots, screen recordings, repo cards or OnCue graphics. Why: moves "key moments is the default"; the script decides when she appears. Verify: a five-item script gives her the promise, one or two hand-overs and the close, about 15 seconds in all, and every other beat has a named visual or is listed as missing.
12. Write the `assemble` and `produce` skills: build `short.json` for OnCue to render, and run the whole job from one idea with a single interview. `produce` first checks that OnCue is installed at a version with host support. Why: moves "one sentence in, one Short out" and "full-time only on request". Verify: a dry run with a stand-in clip reaches a rendered MP4; without OnCue it stops and says what to install; the interview never mentions full-time, and "keep her on screen the whole time" switches to it with its own price.

### Lane: onair (owns: plugins/onair/skills/youtube/**; after: look-test)

13. Have OnAir's `youtube` skill answer YouTube's altered-content question from the video's `host-clip.json`, and update the page landmarks. Why: moves "the upload says the presenter is AI"; OnAir has no such step today. Verify: an Unlisted test upload of a host video shows the disclosure as Yes, and one of a video with no host is unchanged.

### Lane: lead (after: look-test, engine, skills, onair)

14. Add the OnCam manifest, README and changelog, register it in `marketplace.json`, bump OnCue and OnAir, and update `README.md` and `CLAUDE.md`. Why: ship gates; the repository checks every version against a changelog entry. Verify: `npm run validate` exits 0 and the release dry run lists all three plugins.
15. Make one real Short end to end with `produce`. Why: moves "one sentence in, one Short out"; it is the only check that uses every part together. Verify: the MP4 plays with sound, and its ledger shows every paid call approved and the total under the ceiling.

## Acceptance Criteria

- [ ] The presenter is accepted before the build: Shawn's go is recorded in `notes.md` before any work on the host starts.
- [ ] One sentence in, one Short out: `produce` turns an idea into a finished 9:16 MP4 after one interview, the price approvals and a review.
- [ ] Key moments is the default: with no mention of screen time, the host is on screen for 20 seconds or less of a 60-second Short.
- [ ] Full-time only on request: it is never offered, and asking for it shows its own price before anything is made.
- [ ] The whole video is estimated first: a default one-minute Short comes in under $3, and one that would go over says so and waits for a yes.
- [ ] No paid call without a price and a yes: saying no spends nothing, and a failed generation is never retried on its own.
- [ ] Her lips match the voice at the first and last word of every host beat, and a changed voiceover stops the old clip from being used.
- [ ] One Short holds full-frame, split and graphics-only beats, and each caption shows on its word without covering her face.
- [ ] A project's host is reused: a second video in the same project generates no new portrait.
- [ ] The upload says the presenter is AI: YouTube's altered-content answer is Yes for host videos.
- [ ] Existing videos are unchanged: OnCue's sample renders the same frames as before, and explainers get no captions or host unless asked.
- [ ] Ship gates pass: `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` exit 0.

## Verification

1. In a clean project with OnCue and OnCam installed, say: "Make a Short about three keyboard shortcuts in our app."
2. Answer the interview. Confirm it does not mention a full-time presenter, and that an estimate for the whole video, under $3, appears before anything is made.
3. Decline the host price. Confirm nothing was charged and no clip exists.
4. Run it again, approve the price and let it finish. Watch the MP4 with sound: lips, captions, split screen, close.
5. Compare the ledger with the credits ElevenLabs reports.
6. Say "keep her on screen the whole time". Confirm a new, higher price appears before anything is made.
7. Change one word of a host line and re-record. Confirm the old clip is refused as stale.
8. Upload through OnAir as Unlisted. Confirm the altered-content answer is Yes.
9. Render OnCue's own sample. Confirm its frames match those from `main`.

## Follow-ups

- The free puppet host from PR 100, as a no-cost presenter.
- Recording yourself as the presenter.
- The round corner bubble from PR 100.
- A widescreen split layout, with the presenter beside the demo.
- A host for OnCue's vlog shape, using the same engine fields.
- Generated hook clips through the draft clip-beats brief of 2026-12-22.
- An OnCam page and example on oncuemotion.com.
