---
status: todo
type: feature
created: 2026-12-21
repo-name: oncue
artifact: 7ff84207-1b3f-413e-9689-b7a65b829cb3
published: b5b74ab9733e
---

# Blueprint: Make OnCue pictures with Codex or Opus, not only ElevenLabs

**View:** [published page](https://claude.ai/artifact/GoXmqjUy9BTHv6P88NrBKY)

## Objective

A person using OnCue in Claude Code can choose Codex or Opus to make a picture, and spend no ElevenLabs credits on it. Done when: starting from a story with no art, asking for a cover "with Codex" and again "with Opus" each ends in 9:16, 4:5, 1:1 and 16:9 PNGs with engine-set text, with no ElevenLabs call in either run.

## Context

- **Why now:** cover tests on 2026-12-21 compared the ElevenLabs cover for video 005 with five Codex images and one cover drawn in code by Claude Opus.
- **What the tests showed for Codex:** a dark Codex picture roughly matched the ElevenLabs one, by eye. A trapeze picture, with the engine's text on a black ground, was the best fit: editable words and all four sizes. Each idea was tried once, so consistency is unproven.
- **What the tests showed for Opus:** bold shapes and large type work well. The face was stiff, so it is weaker at people. That cover included its own text and did not go through the cover engine.
- **What already works:** `imageRoute` accepts any provider named by the person, and the engine accepts any PNG or JPEG plate. No engine change is needed.
- **What is missing:** in Claude Code the skills ask for a provider but never say which ones are available or how to run them.

What each provider can do, from the 2026-12-21 tests. "Untested" means nobody tried it, not that it fails:

| Capability | Codex (`codex-cli`) | Opus (`opus-drawn`) |
| --- | --- | --- |
| How it makes a picture | An image model paints it | The model writes SVG code, and a browser turns it into a PNG |
| Best at | Painted and photo-like scenes, light, mood, people | Bold shapes, objects, silhouettes, graphic layouts |
| Weak at | Exact size and shape | Faces and lifelike people; photo styles are a poor fit |
| Size | Square requests gave 1254 x 1254; of two 9:16 requests, one gave 941 x 1672 and one missed the shape at 992 x 1586 | Exactly the size asked for; tested at 1080 x 1920 |
| Changing one detail | Untested; today it means a new picture | Edit the SVG and keep the rest |
| Repeatability | Each run is a new picture; consistency untested | The saved SVG renders again; a new drawing will differ |
| Time | 64 to 86 seconds a picture | Several look-and-fix rounds; not timed |
| Uses | The ChatGPT plan's allowance, or per-use billing with an API key | The Claude session's own usage |
| Needs | The Codex tool, a sign-in and internet access | An Opus model and Playwright Chromium |
| Transparent cut-outs | Untested | Untested |
| Editing the person's photo | Untested | Not offered |

Constraints:

- `scripts/validate.mjs` rejects the words Claude, Codex and ChatGPT in every skill's markdown except `setup`. Provider instructions therefore live under `skills/setup/`, and the other skills link there in neutral words.
- The engine sets all words. Pictures contain no text, as the visuals skill's Truth rules and the engine's avoid list already require.
- The routing rule stays: never switch provider without the person choosing.

Risks:

- **Codex is not on every machine.** It needs the Codex command-line tool and the person's own sign-in. Mitigation: offer it only when a free check finds both.
- **Codex rejects a model.** The test machine's default, `gpt-6.3-astra`, was refused on a ChatGPT sign-in; `gpt-5.6-luna` worked. Mitigation: report the refusal and ask for a model. Never hard-code one.
- **Codex changes its command line or built-in tool.** Mitigation: one script owns the call, and a missing image is always reported as a failure.
- **Codex pictures are small.** The square ones came out at 1254 x 1254. That clears the engine's 1080 px warning but is under the 2160 px the cover reference recommends. Mitigation: say so when showing the picture. Do not upscale silently.
- **Billing depends on the sign-in.** A ChatGPT sign-in uses the plan's allowance; an API key is billed per use. OpenAI's pricing page, read through a summary on 2026-12-21, says a picture uses about 3 to 5 times a similar turn and that the Free plan has no picture tool. Recheck https://learn.chatgpt.com/docs/pricing before step 6. Mitigation: name the sign-in type before each run, require a separate yes for an API key, and never retry automatically.
- **The plan may not allow pictures.** The free check can see whether Codex's `image_generation` feature is on, but not which plan the person has. Mitigation: say so, and report a missing picture by name.
- **Codex may miss the requested shape.** One 9:16 request returned 992 x 1586. Mitigation: compare the result with the requested shape and let the person choose what to do.
- **The host may block Codex.** It needs internet access and its own folder in the home directory, and it runs the person's own Codex hooks. Mitigation: name the block, ask for permission the normal way, and never turn off a sandbox to get past it.

## Decisions

- Offer both Codex and Opus, because the user chose both. ElevenLabs stays available, and nothing becomes a silent default in Claude Code.
- Use the provider names `codex-cli` and `opus-drawn` in the routing helper and project notes, because "Codex" is also a host name.
- Run Codex through one small script, because sign-in, model refusal, a missing file and an existing file each need a clear, testable answer.
- Have Codex work in an empty temporary folder, then copy its picture into the project, because its write access should not reach the project's files.
- Send the prompt on standard input, because prompts contain quotes and must never be parsed by the shell.
- Draw Opus art as a self-contained SVG and use the SVG-to-PNG command already in the visuals skill, because a second renderer adds nothing.
- Make "Opus" mean an Opus model does the drawing. A session on another model hands the drawing to an Opus helper when the host allows it; otherwise it says so and asks.
- Treat an unrecognised sign-in status as unknown and ask, because guessing could spend money.
- Never crop, pad or regenerate a wrongly shaped picture without a yes, because each changes the picture or uses more allowance.
- Ask "Who should make the pictures?" once, up front, in every interview, because a choice made late stops the work. The answer is the default for the whole video, and the person can change it for any one picture.
- Save the answer as a `Picture maker:` line in the video's `NOTES.md`, because every later skill can read it there and the video file needs no new field.
- Keep the exact model out of the interviews, because the default usually works and most people have no reason to choose. Use a model the person names, and ask only when one is refused.
- Outside director mode, the interview answer picks the provider but does not approve a run. Each Codex or paid picture still needs a yes.
- In director mode, the kickoff answer also approves the one cover picture, because director mode asks nothing after kickoff. An API-key sign-in is approved only if the kickoff said so.
- Log a director picture that costs no credits under the ledger kind `plan-image` with an estimate of 0. The ledger already accepts it, even with a ceiling of 0, and still refuses a second picture under the same id.
- Keep the capability guide as the first section of `image-providers.md`, because one short file can be read before choosing and a second file could drift from it.
- Mark every capability as tested, with its date, or untested, because both providers change and a guess would mislead the choice.
- Support generation only. Editing an existing picture through either provider was not tested, so the route keeps answering "ask".
- Leave out whole covers with painted-in words, because each title or size change needs a new image and the engine's rules forbid text in art.
- Follow red-green-verify for the code steps, because the repository has a Node test runner. The prose steps are checked by validation and live runs.

## Files

- plugins/oncue/skills/visuals/scripts/image-route.mjs (modified): an "ask" answer lists the providers that can do the job
- plugins/oncue/skills/visuals/scripts/codex-image.mjs (new): checks for Codex, runs it once, saves the picture
- plugins/oncue/skills/setup/references/image-providers.md (new): a capability guide for both providers, then how to offer and run `codex-cli` and `opus-drawn`
- plugins/oncue/skills/setup/SKILL.md (modified): Image tool defaults link to the new reference and report which providers were found
- plugins/oncue/skills/visuals/references/image-routing.md (modified): neutral link to the provider reference
- plugins/oncue/skills/cover/SKILL.md (modified): the picture question, a dark-art check before the prompt is built, compatibility line
- plugins/oncue/skills/illustrate/SKILL.md (modified): uses the saved picture maker; compatibility line
- plugins/oncue/skills/explainer-video/references/interview.md (modified): the picture question
- plugins/oncue/skills/director/SKILL.md (modified): the picture question at kickoff
- plugins/oncue/skills/director/references/forks.md (modified): the `plan-image` ledger kind
- plugins/oncue/evals/director-kickoff/prompt.md (modified): answers the new kickoff question
- scripts/test/director-ledger.test.mjs (modified): pictures that cost no credits
- plugins/oncue/skills/visuals/SKILL.md (modified): drawn art in the source list; compatibility line
- scripts/test/image-routing.test.mjs (modified): provider list tests
- scripts/test/codex-image.test.mjs (new): script tests with a stand-in `codex`
- README.md (modified): requirements, usage and the 2.64.0 changelog entry
- plugins/oncue/.claude-plugin/plugin.json (modified): version 2.64.0

## Steps

### Phase: PROVE

1. Draw one text-free 2160 x 2160 SVG with an Opus model in the scratchpad, turn it into a PNG with the visuals skill's existing command, and render it with `node dist/cli.js cover`. Why: moves "asking for a cover with Opus produces all four sizes"; this path is untested and the rest of the Opus work depends on it. Verify: four PNGs exist at 1080 x 1920, 1080 x 1350, 1080 x 1080 and 1920 x 1080, the engine prints no art-size warning, and the subject is clear of the title in each. If a crop fails, fix the drawing guidance before step 7.

### Phase: RED

2. Extend `scripts/test/image-routing.test.mjs` with cases for a Claude Code host: no choice returns "ask" with every provider that supports generation; `codex-cli` and `opus-drawn` each return "confirm" when chosen; an edit request returns "ask" with neither listed. Why: moves "Claude Code offers only the providers it found". Verify: `node --test scripts/test/image-routing.test.mjs` fails because the provider list is missing, while the existing cases still pass.
3. Write `scripts/test/codex-image.test.mjs`, putting a stand-in `codex` program first on `PATH`. Cover not installed, signed out, ChatGPT sign-in, API-key sign-in with and without permission, unknown sign-in, picture feature off, access blocked, model refused, success, a picture in the wrong shape, exit 0 with no picture, a file that is not a PNG, an output path that already exists, a timeout, and a prompt containing quotes and `$()`. Why: moves "every Codex failure is named and leaves the project unchanged"; no test may use real allowance. Verify: the file fails on its assertions against a stub script that only exits 1, not on a missing import.

### Phase: GREEN

4. Return `options` from the "ask" branch of `image-route.mjs`: the names in `available` that support the requested operation. Why: moves "Claude Code offers only the providers it found". Verify: `node --test scripts/test/image-routing.test.mjs` exits 0.
5. Write `codex-image.mjs` with two uses: `--check` reports installed, sign-in type and whether `image_generation` is on, without generating; `--prompt-file <file> --out <new .png> --ratio <w:h> [--model <name>] [--allow-api-key]` runs `codex exec` once and refuses an API-key or unknown sign-in without that last flag. Write it with `// @ts-check` and JSDoc. It uses an array of arguments with no shell, a temporary work folder, a five-minute limit, a PNG signature and size check, and a copy that never overwrites. It prints one JSON result with the saved path, pixel size and whether the shape matches, or a named reason. Why: moves "every Codex failure is named and leaves the project unchanged". Verify: `node --test scripts/test/codex-image.test.mjs` exits 0. If tests still fail after 8 attempts, stop and report the failing assertion, the last change and what was ruled out.
6. Write `skills/setup/references/image-providers.md` for `codex-cli` and link it from Image tool defaults in `skills/setup/SKILL.md`. Cover the free check and what it cannot see, telling the person that the prompt goes to OpenAI and how this sign-in is billed, the access and hooks Codex needs, the run command, the size limit, the choices for a wrong shape (keep, crop, pad or make another), and what to say for each named failure. For both providers, record the provider, model, date, prompt and pixel size in the project's `NOTES.md`. Why: moves "asking for a cover with Codex produces all four sizes" and "Claude Code offers only the providers it found". Verify: `node scripts/validate.mjs` exits 0, and following the reference on this machine reports Codex as installed, signed in with ChatGPT and able to make pictures, without making one.
7. Add `opus-drawn` to the same reference. Cover when to suggest it (bold shapes, objects, simple silhouettes) and when not to (faces, detailed people, photo styles), the model rule from Decisions, a self-contained SVG with no text or outside files, fixed filter seeds, 2160 x 2160 for covers, up to four look-and-fix rounds, and keeping the `.svg` beside its PNG. Why: moves "asking for a cover with Opus produces all four sizes". Verify: `node scripts/validate.mjs` exits 0, and a fresh session given only the skill files draws a plate that the cover command accepts.
8. Open `image-providers.md` with a "What each can do" section: the capability table from Context, then a short "which to suggest" list by picture type (lifelike person, mood scene, object, bold graphic, exact size, small later changes). Mark each entry tested, with its date, or untested. Why: moves "the person can compare Codex and Opus before choosing". Verify: `node scripts/validate.mjs` exits 0, every tested entry matches the table in Context, and a fresh session given only this file suggests Codex for a lifelike portrait and Opus for a bold silhouette, and says that transparent cut-outs are untested.
9. Point `image-routing.md` and the source list in `skills/visuals/SKILL.md` to the reference in neutral words, and update the compatibility lines in `cover`, `illustrate` and `visuals`. Why: moves "Claude Code offers only the providers it found"; all three skills share this routing. Verify: `node scripts/validate.mjs` and `node --test scripts/test/image-routing.test.mjs` both exit 0.
10. Add a check to section 3 of `skills/cover/SKILL.md`: when the picture is meant to be dark and the brand's ground is light, show the conflict and offer dark `ground` and light `ink` values in the cover's own `brand` before building the prompt. Say that a video opening on this cover still uses the video's brand. Apply it only on a yes. Why: moves "a dark cover for a light brand is not washed out"; the prompt makes the ground colour dominant, and the text fade uses it too. Verify: `node dist/cli.js art` on a cover with the dark brand names the dark ground as dominant, and its rendered 9:16 cover has no pale fade.
11. Add "Who should make the pictures?" to the topics in `explainer-video/references/interview.md` and to the brief in section 2 of `skills/cover/SKILL.md`. Offer only what the free check finds, plus the person's own photos and "no made pictures", and link the capability guide. Save the answer in `NOTES.md`. In `illustrate`, `cover` and `visuals`, read that line first, say the choice in one line, and ask only when it is missing or no longer available. Series episodes get the question through the same interview. Keep provider names in the setup reference, because the validator rejects them here. Why: moves "every interview asks who makes the pictures"; these are the interviews that lead to a picture. Verify: `node scripts/validate.mjs` exits 0. A fresh session running each interview asks the question once, and a later picture request in the same folder uses the saved answer without asking again.
12. Add the same question to the kickoff table in `skills/director/SKILL.md`, add `plan-image` to the ledger kinds in `forks.md`, and note "uses plan allowance" or "uses session usage" in the decision log. If the kickoff has no answer and no provider was already chosen, the run finishes without a cover picture and says so; it never asks midway. Answer the new question in the `director-kickoff` eval prompt, and add ledger tests for a `plan-image` call with a ceiling of 0 and for a refused repeat. Why: moves "director mode uses the kickoff choice and asks nothing later". Verify: `node --test scripts/test/director-ledger.test.mjs` and `node scripts/validate.mjs` exit 0. The new ledger tests guard behavior that already works, so confirm each fails when its rule is removed from a scratch copy of the script.

### Phase: VERIFY

13. Update `README.md` and set the version to 2.64.0 in `plugins/oncue/.claude-plugin/plugin.json`. Why: moves "the repository's gates pass"; this changes what the skills do. Verify: `npm run validate` exits 0 with the new tests counted and none skipped.
14. With the person's yes for one Codex picture, run the cover skill from the edited plugin twice on a scratch copy of video 005, once per provider. Why: moves both cover criteria through the real skills instead of stand-ins. Verify: each run gives four PNGs, the session's tool calls include no ElevenLabs call, and the original 005 folder is unchanged.
15. With the person's yes for one more Codex picture, use the edited plugin on the same scratch copy to place one picture beat per provider: Codex through the illustrate skill and Opus through the visuals skill. Why: moves "a picture beat works with either provider"; steps 1 to 14 only prove covers. Verify: `check` exits 0, a still of each beat shows the picture filling its frame as intended, the narration is unchanged, `NOTES.md` holds a record for each picture, and the capability table is corrected wherever steps 1, 14 or 15 showed something different.

## Tests

- Objective: `scripts/test/image-routing.test.mjs`. Codex and Opus can be chosen in Claude Code, and only available providers are offered. Run `node --test scripts/test/image-routing.test.mjs`.
- Integration: `scripts/test/codex-image.test.mjs`. The script runs against a stand-in `codex` and covers every success and failure path. Run `node --test scripts/test/codex-image.test.mjs`.
- End to end: steps 14 and 15 are manual live runs, because they use plan allowance and need a person to judge the pictures.

## Acceptance Criteria

- [ ] In Claude Code, asking for a cover with Codex produces 9:16, 4:5, 1:1 and 16:9 PNGs with engine-set text and no ElevenLabs call.
- [ ] In Claude Code, asking for a cover with Opus produces the same four sizes with no image-model call, and none of the four is cropped through its subject.
- [ ] With no provider chosen, Claude Code offers only the providers it found and generates nothing until the person picks one.
- [ ] Before choosing, the person can see what Codex and Opus are each good at, weak at and cost to use, with untested abilities marked as untested.
- [ ] In Claude Code, a picture beat can be made with Codex or Opus without changing the narration.
- [ ] Before each Codex run the person is told whether it uses their ChatGPT plan or is billed per use, and an API-key run needs its own yes.
- [ ] A Codex picture in the wrong shape is reported and is not changed or remade without a yes.
- [ ] `NOTES.md` records the provider, model, date, prompt and size of every picture made this way.
- [ ] The main video interview, the cover brief and the director kickoff each ask who makes the pictures, and offer only what is available.
- [ ] The answer is saved once, used for later pictures in that video, and can be changed for one picture without changing the rest.
- [ ] Director mode uses the kickoff choice, asks nothing about pictures later, and never chooses a provider the person did not.
- [ ] Each Codex failure (not installed, signed out, pictures unavailable, access blocked, model refused, no picture, timeout) is reported by name, leaves the project's files unchanged, and does not start another provider.
- [ ] A dark cover for a light brand can be made without a pale fade, and the project's brand files stay unchanged.
- [ ] `npm run validate` exits 0 with the new tests included.

## Verification

1. Run `npm run validate`. It passed 331 tests with 0 skipped before this work, so the new total must be higher, with 0 failed and 0 skipped.
2. Load the edited plugin with `claude --plugin-dir plugins/oncue`, open a scratch copy of video 005, and ask for a new cover without naming a provider. Codex and Opus must be offered, and nothing generated.
3. Choose Codex, confirm that the billing type is stated, approve one picture, and open all four PNGs. Repeat with Opus. Then make one picture beat with each and read both records in `NOTES.md`.
4. Search both sessions' tool calls for `creative_generate_image`. There must be none.
5. Start a session with `codex` removed from `PATH` and ask again. Codex must not be offered, and Opus must still work.
6. Run the main video interview on a new scratch video. It must ask who makes the pictures, and `NOTES.md` must hold the answer.
7. Start director mode with a ceiling of 0 credits and choose Opus at kickoff. It must make one cover picture without asking again, log it as `plan-image`, and make no ElevenLabs call. Repeat with no picture answer: it must finish without a cover picture and say so.
8. Compare the original 005 folder with a listing taken before the runs. Nothing may differ.

## Follow-ups

- **Dark covers inside a light-brand video.** The engine always applies the video's brand there, so this needs an engine change.

```text
Plan a way for an OnCue video's opening cover to keep its own dark ground when the video's brand is light, without mixing brands in the other beats.
```

- **Codex consistency test.** Each idea was generated once.

```text
Test Codex picture consistency for OnCue: one approved prompt, three pictures, compared for style, framing and flaws. Ask me before using plan allowance.
```
