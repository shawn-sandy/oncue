---
status: approved
type: feature
created: 2026-12-23
repo: shawn-sandy/oncue
artifact: 8a3130c0-5645-4804-8f18-8f6f33507bdc
published: 279924794748
---

# Blueprint: OnCam picks the right engine for each job

**View:** [published page](https://claude.ai/artifact/J4kAcwqQyPFVchjCsTqcbV)

## Objective

A creator making an OnCam Short picks a voice, Kokoro or ElevenLabs, and can keep ElevenLabs for the host, or name HyperFrames, HeyGen or Higgsfield for the job each does best, without changing the script. Done when: the same script is made once with the defaults and once with each other engine doing its job, every result plays with matching lips and captions, and every price was shown in dollars before any spending.

## Context

- **Kokoro, the free voice.** Best for a clear, steady narration at no cost. It runs on the person's computer and gives exact word timings. Cost: free.
- **ElevenLabs, the default host.** Best for everyday Shorts: a key-moments host and simple clips, from an account you already have. It is also the paid choice for the voice, for people who want its expression and range. Cost: $0.94 for a 17-second host or $3.19 for 58 seconds, taken from your current plan's credits.
- **HyperFrames.** Best for videos with no host, and for putting a hosted video together: animated type, charts, app and website walkthroughs, music-led edits, split screens and captions. It has about 450 ready-made pieces to start from. It cannot make a presenter. Cost: free on your own computer.
- **HeyGen.** Best for a full-time host, many Shorts a month, or a digital twin of yourself. It is poor value for a few Shorts a month. Cost: $29 a month, which works out to about $0.27 of credits for 17 seconds or $0.93 for 58.
- **Higgsfield.** Best for cinematic hooks and b-roll with the same character across shots. It costs more than the others for a host. Cost: $59 a month (Plus), which works out to about $1.70 of credits for a 5-second clip at 720p.
- **HyperFrames was tested on 2026-12-23.** A 9-second vertical video with no host, using its free voice, word captions and three scenes, rendered in 17 seconds at no cost. What the test showed:
  - The free voice is made on the computer. An ElevenLabs voice for the same job costs about 15 cents a minute.
  - Its layout check warned that single-word captions pass too quickly to read, so captions should show two or three words.
  - Two renders matched by eye but not exactly, because the fast capture mode was not available.
  - Its own word timing could not be tested, because its download was blocked where the test ran. A later test got exact word timings from the free voice itself, so it is not needed.
- **Where OnCue still fits:** OnCue already makes explainers with no host. HyperFrames is for what OnCue does not do well: website tours, music-led edits, motion graphics and recorded footage.
- **About these prices:** read on 2026-12-23, for one take. The HeyGen and Higgsfield figures are worked out from published rates, not quoted. The Higgsfield clip assumes 5 seconds costs half of 10.
- **Builds on:** the OnCam plugin blueprint of the same date. It adds choices to OnCam's `perform`, `b-roll` and `assemble` skills, so those come first.
- **Four jobs, not one:** a Short needs a voice, a host, clips and a layout. Kokoro or ElevenLabs makes the voice, and ElevenLabs the host and clips. OnCue's own renderer does the layout by default, because ElevenLabs only makes the pieces.
- **How each is reached:** Kokoro through a script on the person's computer. ElevenLabs through its connector. HyperFrames through `npx hyperframes` (Apache 2.0, needs Node 22.19+ and FFmpeg). HeyGen through its own command line, which can use plan credits after `heygen auth login --oauth`. Higgsfield through its command line or connector, on plan credits.
- **Risks:**
  - A price is wrong or changes. Mitigation: the engine is asked for a price each time where it can give one; otherwise the skill says it is an estimate and gives the date.
  - Higgsfield's lip-sync may not be available outside its website. Mitigation: it is used for clips only.
  - HyperFrames and OnCue draw the same scene differently. Mitigation: HyperFrames lays out the host, captions and media; OnCue still draws its own scene types, which are placed as clips.
  - Four services mean four ways to fail. Mitigation: OnCam never switches engine on its own.

## Decisions

- The interview asks which voice to use, Kokoro (free) or ElevenLabs (paid), with a short description of each (decided by Shawn on 2026-12-23). Kokoro is used without an answer only when the person does not mind or nobody can answer. ElevenLabs is the default for host and clips. Another engine is used only when the person names it or saved it for the project.
- The skill may suggest an engine once, in one line with the price, when its best use clearly fits: HeyGen for a full-time host, Higgsfield for a cinematic hook.
- A video with no host is a choice the person makes by asking for it, such as "no presenter". HyperFrames is its default engine, because no part of it has to be paid for. An explainer is offered to OnCue first.
- ElevenLabs is the paid choice of voice for any video, with or without a host.
- Captions show two or three words at a time.
- The voice does not change with the engine that makes the host, so a project sounds the same and word timings keep working. The look test must show that a host lip-synced to a Kokoro recording looks right.
- Every engine returns the same thing: an MP4 beside `short.json` and a small record of engine, model, price and source. The rest of OnCam does not need to know who made it.
- Every engine must give a cost estimate before it is used, in dollars. Where the service can quote a price, OnCam asks it. Where it cannot, OnCam works it out from the saved rate and the length, and says it is an estimate with the rate's date.
- The estimates are added up across engines. The budget is $3 for an average one-minute Short (set by Shawn). Over $3, OnCam shows the total and asks. $5 is the hard stop, and only the person can raise it. Subscriptions are not counted, only the credits a Short uses.
- OnCam never signs anyone up, buys credits or stores a key. It says what is missing and stops.
- Each engine is its own lane and pull request, so one can ship, wait or be dropped without holding up the others.
- The first release has Kokoro, ElevenLabs and HyperFrames only. HeyGen's own plan and Higgsfield wait until Shawn pays for them. Step 11 runs for that release without them and again as each is added.
- The record of every clip says whether it shows a realistic person or scene, so OnAir can answer YouTube's altered-content question for any engine, not only for a host.
- Kokoro and the voice question come from the free explainers brief, so OnCue and OnCam share them.

## Files

- plugins/oncam/engines/*.json (new) — one file per engine: jobs, best use, limits, dated prices
- plugins/oncam/scripts/engines.mjs (new) — picks the engine for a job, converts prices to dollars, writes the record
- plugins/oncam/scripts/hyperframes-layout.mjs (new) — builds a HyperFrames project from `short.json`
- plugins/oncam/skills/setup/SKILL.md (new) — how to connect and check each engine
- plugins/oncam/skills/** (modified) — `perform`, `b-roll` and `assemble` ask for an engine instead of naming ElevenLabs
- scripts/test/oncam-engine*.test.mjs (new) — tests with no paid calls

## Developer Handoff

### Before starting

- [ ] Decide whether to pay for HeyGen (Creator, $29 a month) and sign in with its command line. Why you: it is your money and your account. Blocks: steps 7 and 8. Confirm: say "HeyGen is ready" or "skip HeyGen".
- [ ] Decide whether to pay for Higgsfield (Starter $19 or Plus $59 a month) and sign in. Why you: it is your money and your account. Blocks: steps 9 and 10. Confirm: say "Higgsfield is ready" or "skip Higgsfield".

### Before merging

- [ ] Watch each engine's sample beside the default one. Why you: whether it looks better is your call. Blocks: the merge of that engine. Confirm: say "keep" or "drop" for each.

## Steps

### Lane: contract (owns: plugins/oncam/engines/kokoro.json, plugins/oncam/engines/elevenlabs.json, plugins/oncam/scripts/engines.mjs, plugins/oncam/skills/**, scripts/test/oncam-engines.test.mjs)

1. Write `engines.mjs`, `engines/kokoro.json` and `engines/elevenlabs.json`: choose an engine by job, estimate its cost in dollars, refuse one that cannot do the job, and write the record. Why: moves "the defaults are used unless another engine is named" and "every price is in dollars before spending". Verify: tests cover each voice answer (Kokoro at $0, ElevenLabs with its price), no answer (Kokoro), the default host (ElevenLabs), a named engine, a saved project choice, a wrong job (Higgsfield as host) a two-engine total over $3 that asks, one over $5 that is refused, and an engine file with no rate, which fails the test.
2. Change `perform`, `b-roll` and `assemble` to ask `engines.mjs` for the engine, let `script` and `produce` make a video with no host, and add a `setup` skill with a connection check and reference page for all four. Why: moves "the script does not change between engines". Verify: a default Short gives the same files as before this change, and asking for an engine that is not connected stops with what to do and no charge.

### Lane: hyperframes (owns: plugins/oncam/engines/hyperframes.json, plugins/oncam/scripts/hyperframes-layout.mjs, scripts/test/oncam-engine-hyperframes.test.mjs; after: contract)

3. Lay out one full-frame shot and one split-screen shot in HyperFrames by hand, using the look test's host clip. Why: moves "HyperFrames makes a finished Short"; it proves the fit for free before the converter is written. Verify: `npx hyperframes check` passes and the MP4 has readable captions at 1080×1920.
4. Write `hyperframes-layout.mjs`: turn `short.json`, `words.json`, the host clip and its map into a HyperFrames project with host, split, picture and clip beats. Why: moves "HyperFrames makes a finished Short". Verify: tests check each beat's start and length against the timeline, and captions against ten word times.
5. Have OnCue render any beat HyperFrames has no version of, and place it as a clip. Why: moves "HyperFrames makes a finished Short"; no OnCue scene type should be lost. Verify: a script with a `list` beat and a `code` beat renders fully, and two renders look the same, with a similarity score above 45 dB.

6. Add the no-host mode by building the approved brief `2026-12-23-hyperframes-general-video-brief.md`, which has the full scope: make a Short from a script, a website or a music track with HyperFrames' ready-made pieces, using Kokoro or ElevenLabs. Why: moves "a video with no host can cost nothing". Verify: one website tour and one motion-graphics Short render with the free voice, the ledger shows $0, and `npx hyperframes check` reports no errors.

### Lane: heygen (owns: plugins/oncam/engines/heygen.json, scripts/test/oncam-engine-heygen.test.mjs; after: contract)

7. Confirm with `heygen video create --request-schema` that a photo and our own audio file work with Avatar 6 Turbo on plan credits, and record the real price of one 5-second clip. Why: moves "HeyGen makes a host with matching lips"; the plan price here is worked out, not quoted. Verify: a 5-second clip plays with our voice, and HeyGen's balance before and after matches the record.
8. Write `engines/heygen.json` from what step 7 proved, including a person's own digital twin with their permission. Why: moves "HeyGen makes a host with matching lips". Verify: a full-time host of about 58 seconds matches the voice at its first, middle and last words, and its price was shown first.

### Lane: higgsfield (owns: plugins/oncam/engines/higgsfield.json, scripts/test/oncam-engine-higgsfield.test.mjs; after: contract)

9. Sign in with Higgsfield's command line, list the video models it really offers, and record the price of one 5-second vertical clip. Why: moves "Higgsfield makes a hook clip"; its public pages do not say which models work outside the website. Verify: the model list and the credits charged are recorded, and the clip is saved as an MP4.
10. Write `engines/higgsfield.json` for hooks and b-roll, with a saved character for repeat shots. Why: moves "Higgsfield makes a hook clip". Verify: a Short opens on the clip with OnCam's words over it, and a second shot shows the same character.

### Lane: lead (after: contract, hyperframes, heygen, higgsfield)

11. Add the best-use list to OnCam's README, update its changelog and version, have OnAir read the realistic flag from every clip record, and make the same short script once with the defaults and once per kept engine. Why: moves "same script, every engine" and the ship gates. Verify: `npm run validate` exits 0 and each sample is listed with its engine and real price.

## Acceptance Criteria

- [ ] The voice is the one picked in the interview, or Kokoro when no one answers. The defaults are used for the rest, ElevenLabs for host and clips, unless another engine is named or saved for the project.
- [ ] The script does not change between engines: the same `script` output works with all of them.
- [ ] Every engine gives a cost estimate, including those that cannot quote a price.
- [ ] Every price is in dollars before spending, saying no spends nothing, and a total over $3 across all engines asks first.
- [ ] HyperFrames makes a finished Short with the host, split screen and word captions, at no charge.
- [ ] A video with no host can cost nothing: asking for no presenter and picking Kokoro gives a finished Short with voice, captions and graphics, and no paid call. Choosing the ElevenLabs voice charges only the voice, after its price and a yes.
- [ ] HeyGen makes a host with matching lips from our own voice file, unless Shawn skips it.
- [ ] Higgsfield makes a hook clip that OnCam places with words over it, unless Shawn skips it.
- [ ] A realistic clip from any engine makes OnAir answer Yes to YouTube's altered-content question.
- [ ] A missing or failed engine stops with a clear message; OnCam never switches engine or retries a paid call on its own.
- [ ] Ship gates pass: `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` exit 0.

## Verification

1. Make a Short, name no engine and pick Kokoro when asked. Confirm the question came before any audio, Kokoro made the voice, ElevenLabs made the host, and OnCue rendered it.
2. Say "put it together in HyperFrames". Confirm the same script gives a finished video with no new charge.
3. Say "make a 30-second tour of our website, no presenter" and pick Kokoro. Confirm the estimate is $0 and the video plays with voice and captions.
4. Say "use HeyGen and keep her on screen the whole time". Confirm a dollar price appears first, then decline and check nothing was charged.
5. Approve it and watch the result with sound.
6. Say "open with a cinematic shot from Higgsfield". Confirm the price, then watch the hook.
7. Sign out of HeyGen and ask for it again. Confirm it stops and does not fall back to another engine.

## Follow-ups

- HyperFrames as a layout choice for OnCue's own explainers.
- Turning an existing recording into a Short with HyperFrames.
- Offering HyperFrames' website tours and motion graphics inside OnCue.
- HeyGen's digital twin as the presenter for OnCue vlogs.
- A price check, since these plans change often.
