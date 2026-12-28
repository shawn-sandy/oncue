---
status: approved
type: feature
created: 2026-12-21
repo-name: oncue
artifact: 7ff84207-1b3f-413e-9689-b7a65b829cb3
published: 34d9b8e3b721
---

# Blueprint: Make OnCue pictures with Codex or Opus, not only ElevenLabs

**View:** [published page](https://claude.ai/artifact/GoXmqjUy9BTHv6P88NrBKY)

## Objective

A person using OnCue in Claude Code can choose Codex or Opus to make a picture, and spend no ElevenLabs credits on it. In ChatGPT, where Codex and Opus are not available, OnCue uses ChatGPT's own image tool behind clear guards. Done when: starting from a story with no art, asking for a cover "with Codex" and again "with Opus" each ends in 9:16, 4:5, 1:1 and 16:9 PNGs with engine-set text, with no ElevenLabs call in either run.

## Context

- **Why now:** cover tests on 2026-12-21 compared the ElevenLabs cover for video 005 with five OpenAI images made through Codex and one cover drawn in code by Claude Opus.
- **What the tests showed for OpenAI images (through Codex):** a dark picture roughly matched the ElevenLabs one, by eye. A trapeze picture, with the engine's text on a black ground, was the best fit: editable words and all four sizes. Each idea was tried once, so consistency is unproven.
- **What the tests showed for Opus:** bold shapes and large type work well. The face was stiff, so it is weaker at people. That cover included its own text and did not go through the cover engine.
- **What already works:** `imageRoute` accepts any provider named by the person, and the engine accepts any PNG or JPEG plate. No engine change is needed.
- **What is missing:** in Claude Code the skills ask for a provider but never say which ones are available or how to run them.

Who paints the picture, and what each choice is called:

| Shown to the person | Name in code and notes | What really happens |
| --- | --- | --- |
| OpenAI images (through Codex) | `codex-cli` | Codex runs the job and its built-in image tool paints the picture. Each picture's hidden origin label names "ChatGPT" and `gpt-image`, with no model version, even though the ChatGPT app is not used; a ChatGPT sign-in only decides what pays for it |
| Drawn by Opus | `opus-drawn` | An Opus model writes the drawing as code. No image model is used |
| ChatGPT images | `builtin` in ChatGPT | ChatGPT's own image tool paints it. Codex is not involved |
| ElevenLabs images | `ElevenLabs` | ElevenLabs' image tool paints it and spends credits |

In this blueprint, "Codex" as a picture choice always means the first row. "ChatGPT" means the ChatGPT app, except in "ChatGPT sign-in" and "ChatGPT plan", which are the account Codex uses.

What each provider can do, from the 2026-12-21 tests. "Untested" means nobody tried it, not that it fails:

| Capability | OpenAI images (through Codex) | Drawn by Opus |
| --- | --- | --- |
| How it makes a picture | OpenAI's image tool paints it; Codex only runs the job | The model writes SVG code, and a browser turns it into a PNG |
| Best at | Painted and photo-like scenes, light, mood, people | Bold shapes, objects, silhouettes, graphic layouts |
| Weak at | Exact size and shape | Faces and lifelike people; photo styles are a poor fit |
| Size | Square requests gave 1254 x 1254; of two 9:16 requests, one gave 941 x 1672 and one missed the shape at 992 x 1586 | Exactly the size asked for; tested at 1080 x 1920 |
| Changing one detail | Untested; today it means a new picture | Edit the SVG and keep the rest |
| Repeatability | Each run is a new picture; consistency untested | The saved SVG renders again; a new drawing will differ |
| Time | 64 to 86 seconds a picture | Several look-and-fix rounds; not timed |
| Uses | The ChatGPT plan's allowance, or per-use billing with an API key | The Claude session's own usage |
| Needs | The Codex tool, a sign-in and internet access | An Opus model and Playwright Chromium |
| Transparent cut-outs | Untested; Codex's own help text says true transparency needs an API key | Untested |
| Editing the person's photo | Untested | Not offered |

ChatGPT's own image tool (`builtin`) is the third entry in the guide. OnCue already prefers it in ChatGPT, but gives no capability notes and few guards. Nobody has run it with OnCue: no test workspace was available for the 1.8.0 work, and the README still lists ChatGPT import and rendering as untested.

| Capability | ChatGPT images |
| --- | --- |
| How it makes a picture | An image model paints it inside the conversation |
| Best at, weak at | Untested with OnCue. The results through Codex are a hint only; do not copy them over as tested |
| Size, shape and transparent cut-outs | Untested; OpenAI's pages that loaded on 2026-12-21 did not state them |
| Uses | The person's ChatGPT limits. The exact image limits for each plan were not found |
| Needs | ChatGPT 5.6 or higher, in a session that shows an image tool |
| Not available there | `codex-cli` and `opus-drawn` |

How a picture is handed off, for any skill that needs one:

| Part | What it holds |
| --- | --- |
| Brief, sent to the picture maker | What to show, the art prompt with its colours and avoid list, the pixel size and shape, where to leave room for words, the exact new file path, the drawing rules, how the picture will be judged, and any sketch, logo or earlier cover as an image file |
| Result, sent back | The saved path, the pixel size, the model used, and a note of three lines or fewer that says what is still weak or could not be checked. For Opus, also the `.svg` path. Never the drawing code |
| Kept by the calling skill | Questions, approvals, the final look at the picture, all words, rendering and records |

Constraints:

- `scripts/validate.mjs` rejects the words Claude, Codex and ChatGPT in every skill's markdown except `setup`. Provider instructions therefore live under `skills/setup/`, and the other skills link there in neutral words.
- The engine sets all words. Pictures contain no text, as the visuals skill's picture rules and the engine's avoid list already require.
- The routing rule stays: never switch provider without the person choosing.

Risks:

- **A ChatGPT session may not report its version, or may report it wrongly.** Mitigation: show the version being relied on when asking to make a picture, so the person can correct it.
- **ChatGPT cannot be tested from here.** Mitigation: step 19 is a live run by someone with ChatGPT access. Until it passes, the guide and README say "untested".
- **The handoff is untested.** No helper has drawn a cover picture and passed it back yet. Mitigation: step 1 tests it before anything is built on it.
- **A helper can stop early or report a file that is not there.** Mitigation: the calling skill checks that the file exists and is a PNG before using it, and reports a failure without starting another one. It also reads the real size: a smaller picture in the right shape is used with a note, and a wrong shape goes to the person's choice, as in "Codex may miss the requested shape" below.
- **Codex is not on every machine.** It needs the Codex command-line tool and the person's own sign-in. Mitigation: offer it only when a free check finds both.
- **Codex rejects a model.** The test machine's default, `gpt-6.3-astra`, was refused on a ChatGPT sign-in; `gpt-5.6-luna` worked. Mitigation: report the refusal and ask for a model. Never hard-code one.
- **Codex changes its command line or built-in tool.** Mitigation: one script owns the call, and a missing image is always reported as a failure.
- **OpenAI images made through Codex are small.** The square ones came out at 1254 x 1254. That clears the engine's 1080 px warning but is under the 2160 px the cover reference recommends. Mitigation: say so when showing the picture. Do not upscale silently.
- **Billing depends on the sign-in.** A ChatGPT sign-in uses the plan's allowance; an API key is billed per use. OpenAI's pricing page, read through a summary on 2026-12-21, says a picture uses about 3 to 5 times a similar turn and that the Free plan has no picture tool. Recheck https://learn.chatgpt.com/docs/pricing before step 6. Mitigation: name the sign-in type before each run, require a separate yes for an API key, and never retry automatically.
- **The ChatGPT plan may not allow pictures in Codex.** The free check can see whether Codex's `image_generation` feature is on, but not which plan the person has. Mitigation: say so, and report a missing picture by name.
- **Codex may miss the requested shape.** One 9:16 request returned 992 x 1586. Mitigation: compare the result with the requested shape and let the person choose what to do.
- **The host may block Codex.** It needs internet access and its own folder in the home directory, and it runs the person's own Codex hooks. Mitigation: name the block, ask for permission the normal way, and never turn off a sandbox to get past it.

## Decisions

- Offer both Codex and Opus, because the user chose both. ElevenLabs stays available, and nothing becomes a silent default in Claude Code.
- Use the provider names `codex-cli` and `opus-drawn` in the routing helper and project notes, because "Codex" is also a host name.
- Show the names from the table in Context wherever a person reads or chooses, because "Codex" alone hides that OpenAI's image tool paints the picture. "With Codex" typed by the person still selects `codex-cli`. The labels live in the setup reference, since the validator rejects the word in other skills.
- Run Codex through one small script, because sign-in, model refusal, a missing file and an existing file each need a clear, testable answer.
- Have Codex work in an empty temporary folder, then copy its picture into the project, because its write access should not reach the project's files.
- Send the prompt on standard input, because prompts contain quotes and must never be parsed by the shell.
- Draw Opus art as a self-contained SVG and use the SVG-to-PNG command already in the visuals skill, because a second renderer adds nothing.
- Make "Opus" mean an Opus model does the drawing, in a fresh background helper with that model selected. Never switch the session's own model.
- Use the helper even when the session already runs Opus, because the drawing code and its look-and-fix rounds would fill the session. Start it fresh with only the brief: a copy of the session would carry the whole conversation and keep the session's model.
- Write the Opus brief the way the [Opus 5.6 playbook](https://claude.dev/blog/getting-the-most-out-of-opus-5-6/) (2026-12-21, read through a summary) suggests: give the goal and how it will be judged, not the drawing steps. The post does not cover SVG art or covers, so step 1 decides whether this holds here.
- Judge a cover picture on four things: the subject is clear at thumbnail size, the title area is calm, the subject survives all four crops, and there are no words in it.
- Allow two look-and-fix rounds at most, because Opus 5.6 already checks its own work more and each round takes time. Stop there and report what is still weak.
- Start the helper at medium effort where the host lets a skill set it. Raise it only if step 1 shows weak pictures at medium.
- For a change to an existing drawing, send its `.svg`, name what changes, say that everything else stays the same, and save under a new name so both can be compared. This runs as `generate` with the old `.svg` in the brief, not as `edit`, which means changing a photo or a finished picture.
- Leave out a second helper that critiques the picture, because the calling skill and the person already review it.
- Ask the person everything before the helper starts, because a helper cannot ask them questions.
- Give the helper new picture files only. The calling skill alone edits `cover.json`, `short.json`, `shots.md` and `NOTES.md`, so the two never write the same file.
- Run Codex as a background command from the same brief, without a helper, because it is already a separate program with its own context.
- Use one helper for all of a video's pictures, so the style stays consistent. It draws one, the person approves the look, and it continues with the rest.
- When the host has no helpers, or cannot give one an Opus model, say so and ask. Offer drawing in the session only when it already runs Opus, and say that the drawing code will fill it. Otherwise offer another provider or the person's photos.
- Treat an unrecognised sign-in status as unknown and ask, because guessing could spend money.
- Never crop, pad or regenerate a wrongly shaped picture without a yes, because each changes the picture or uses more allowance.
- Ask "Who should make the pictures?" once, up front, in every interview, because a choice made late stops the work. The answer is the default for the whole video, and the person can change it for any one picture.
- Carry the answer in the confirmed brief, then save it as a `Picture maker:` line in the video's `NOTES.md` as soon as the video's folder exists, because every later skill can read it there and the video file needs no new field.
- Keep the exact model out of the interviews, because the default usually works and most people have no reason to choose. Use a model the person names, and ask only when one is refused.
- Outside director mode, the interview answer picks the provider but does not approve a run. Each Codex or paid picture still needs a yes.
- In director mode, the kickoff answer also approves the one cover picture, because director mode asks nothing after kickoff. An API-key sign-in is approved only if the kickoff said so.
- Log a director picture that costs no credits under the ledger kind `plan-image` with an estimate of 0. The ledger already accepts it, even with a ceiling of 0, and still refuses a second picture under the same id.
- Keep the capability guide as the first section of `image-providers.md`, because one short file can be read before choosing and a second file could drift from it.
- Mark every capability as tested, with its date, or untested, because both providers change and a guess would mislead the choice.
- In ChatGPT, offer only its own image tool, ElevenLabs when connected, and the person's photos. Never offer or look for `codex-cli` or `opus-drawn` there, even when a project's notes name one.
- Require ChatGPT 5.6 or higher for its image tool, because the user set that minimum. Compare the version as numbers, so 5.10 counts as newer than 5.6 and a name such as `gpt-5.6-luna` counts as 5.6. Below it, make nothing: say which version is needed, and offer to wait while the person switches or to use another source.
- When the ChatGPT version cannot be seen, ask the person which one is selected, because a session may not know its own version. Never assume it passes. The minimum covers the chat model; ChatGPT does not say which image model it uses.
- Have setup check every picture maker for free and never make a picture, because setup already promises to spend nothing. A pass means "ready to try", not "proven to work".
- Have setup explain how to install or sign in to Codex, but install only on a yes and leave the sign-in to the person. It never changes their Codex settings or default model.
- When a saved `Picture maker:` is not available in the current product, say so and ask. Keep the saved line until the person picks another, because the project may go back to the first product.
- In a Codex session also use its own image tool, because starting a second Codex from inside Codex adds nothing.
- Guard ChatGPT use with these rules: ask before each picture, except the one cover picture approved at a director kickoff; make one at a time; never retry by itself; stop at a usage limit and say so; never move to an API key or another service; allow no words, logos or real people's likenesses in the art; check the real size and shape; and never claim a file was saved without opening it.
- When ChatGPT can make the picture but cannot run the engine, deliver the art and say the cover is not finished. Never paint the title into the picture as a substitute.
- For `codex-cli` and `opus-drawn`, support generation only. Editing an existing picture through either provider was not tested, so the route keeps answering "ask". Changing a saved `.svg` is redrawing, not editing, and is allowed. The built-in tool keeps the edit support that routing already checks.
- Leave out whole covers with painted-in words, because each title or size change needs a new image and the engine's rules forbid text in art.
- Follow red-green-verify for the code steps, because the repository has a Node test runner. The prose steps are checked by validation and live runs.

## Files

- plugins/oncue/skills/visuals/scripts/image-route.mjs (modified): an "ask" answer lists the providers that can do the job; product limits and the ChatGPT version check
- plugins/oncue/skills/visuals/scripts/codex-image.mjs (new): checks for Codex, runs it once, saves the picture
- plugins/oncue/skills/setup/references/image-providers.md (new): names and capability guide, "Hand off a picture", and how to offer and run `codex-cli`, `opus-drawn` and ChatGPT's own tool
- plugins/oncue/skills/setup/SKILL.md (modified): a "Picture makers" check, rows in the report, description line
- plugins/oncue/skills/visuals/references/image-routing.md (modified): neutral link to the provider reference; the new `model` input and `options` and reason outputs
- plugins/oncue/skills/cover/SKILL.md (modified): the picture question in Art source, the saved choice, the handoff link, a dark-art check before the prompt is built, compatibility line
- plugins/oncue/skills/illustrate/SKILL.md (modified): the saved choice, the handoff link, one picture approved before the rest; compatibility line
- plugins/oncue/skills/explainer-video/references/interview.md (modified): the picture question
- plugins/oncue/skills/director/SKILL.md (modified): the picture question at kickoff, saved with the handover
- plugins/oncue/skills/director/references/forks.md (modified): the `plan-image` ledger kind
- plugins/oncue/evals/director-kickoff/prompt.md (modified): answers the new kickoff question
- plugins/oncue/evals/director-ceiling/prompt.md (modified): the same
- plugins/oncue/evals/director-no-handover/prompt.md (modified): the same
- scripts/test/director-ledger.test.mjs (modified): pictures that cost no credits
- plugins/oncue/skills/visuals/SKILL.md (modified): drawn art in the source list, the saved choice, the handoff link; compatibility line
- scripts/test/image-routing.test.mjs (modified): provider list tests
- scripts/test/codex-image.test.mjs (new): script tests with a stand-in `codex`
- README.md (modified): the 2.65.0 changelog entry (step 16), then the setup and usage sections named in step 20
- plugins/oncue/.claude-plugin/plugin.json (modified): version 2.65.0

## Steps

### Phase: PROVE

1. From a session on another model, start one fresh background helper with Opus selected and give it only the brief from Context. Have it draw a text-free 2160 x 2160 SVG in the scratchpad, turn it into a PNG with the visuals skill's existing command, and return the short result. Then render the cover from the session with `node dist/cli.js cover`. Why: moves "asking for a cover with Opus produces all four sizes"; both the handoff and the drawing are untested, and the rest of the Opus work depends on them. Verify: the session's model is unchanged, the helper's record shows an Opus model, the reply holds no drawing code and says what is still weak, the helper used no more than two fix rounds, the helper wrote only its own picture files, four PNGs exist at 1080 x 1920, 1080 x 1350, 1080 x 1080 and 1920 x 1080, the engine prints no art-size warning, and the subject is clear of the title in each. If a crop fails, fix the drawing guidance before step 7.

### Phase: RED

2. Extend `scripts/test/image-routing.test.mjs` with cases for a Claude Code host: no choice returns "ask" with every provider that supports generation; `codex-cli` and `opus-drawn` each return "confirm" when chosen; an edit request returns "ask" with neither listed. For ChatGPT and Codex hosts: `builtin` stays the default, and `codex-cli` and `opus-drawn` are refused and never listed, even when passed as available or chosen. For ChatGPT, version 5.5 and a missing version return "ask" with a named reason, and 5.6, 5.6 with a name suffix, 5.10 and 6 return "confirm". Update the existing ChatGPT cases to pass a version. Why: moves "Claude Code offers only the providers it found". Verify: `node --test scripts/test/image-routing.test.mjs` fails because the provider list is missing, while the existing cases still pass.
3. Write `scripts/test/codex-image.test.mjs`, putting a stand-in `codex` program first on `PATH`. Cover not installed, signed out, ChatGPT sign-in, API-key sign-in with and without permission, unknown sign-in, an `OPENAI_API_KEY` that must not reach Codex on a plan run, picture feature off, access blocked, model refused, success, a picture in the wrong shape, exit 0 with no picture, a file that is not a PNG, an output path that already exists, a timeout, and a prompt containing quotes and `$()`. Why: moves "every Codex failure is named and leaves the project unchanged"; no test may use real allowance. Verify: the file fails on its assertions against a stub script that only exits 1, not on a missing import.

### Phase: GREEN

4. Return `options` from the "ask" branch of `image-route.mjs`: the names in `available` that support the requested operation. For ChatGPT and Codex hosts, drop `codex-cli` and `opus-drawn` first, so a saved choice from another product also returns "ask". Accept an optional `model`, and for `builtin` in ChatGPT return "ask" with `model-too-old` or `model-unknown` unless it is 5.6 or higher. Placing a supplied picture and choosing ElevenLabs need no version. Why: moves "Claude Code offers only the providers it found". Verify: `node --test scripts/test/image-routing.test.mjs` exits 0.
5. Write `codex-image.mjs` with two uses: `--check` reports installed, sign-in type and whether `image_generation` is on, without generating; `--prompt-file <file> --out <new .png> --ratio <w:h> [--model <name>] [--allow-api-key]` runs `codex exec` once and refuses an API-key or unknown sign-in without that last flag. Write it with `// @ts-check` and JSDoc. It removes `OPENAI_API_KEY` from Codex's environment unless `--allow-api-key` is given, and the request forbids Codex's separate API-key image script, so a plan run cannot turn into a per-use one. It uses an array of arguments with no shell, a temporary work folder, a five-minute limit, a PNG signature and size check, and a copy that never overwrites. It prints one JSON result with the saved path, pixel size and whether the shape matches, or a named reason. Why: moves "every Codex failure is named and leaves the project unchanged". Verify: `node --test scripts/test/codex-image.test.mjs` exits 0. If tests still fail after 8 attempts, stop and report the failing assertion, the last change and what was ruled out.
6. Write `skills/setup/references/image-providers.md` for `codex-cli` and link it from Image tool defaults in `skills/setup/SKILL.md`. Cover the free check and what it cannot see, telling the person that the prompt goes to OpenAI and how this sign-in is billed, the access and hooks Codex needs, the run command, the size limit, the choices for a wrong shape (keep, crop, pad or make another), and what to say for each named failure. For both providers, record the provider, model, date, prompt and pixel size in the project's `NOTES.md`. Why: moves "asking for a cover with OpenAI images (through Codex) produces all four sizes" and "Claude Code offers only the providers it found". Verify: `node scripts/validate.mjs` exits 0, and following the reference on this machine reports Codex as installed, signed in with ChatGPT and able to make pictures, without making one.
7. Add `opus-drawn` to the same reference. Cover when to suggest it (bold shapes, objects, simple silhouettes) and when not to (faces, detailed people, photo styles), the helper rules from Decisions, a self-contained SVG with no text or outside files, fixed filter seeds, 2160 x 2160 for covers, up to two look-and-fix rounds, the four judging points, medium effort, how to ask for a change, and keeping the `.svg` beside its PNG. Why: moves "asking for a cover with Opus produces all four sizes". Verify: `node scripts/validate.mjs` exits 0, and a fresh session given only the skill files draws a plate that the cover command accepts. Asked for one change, it saves a second `.svg` and PNG with that change and leaves the first pair untouched.
8. Open `image-providers.md` with the names table from Context and a "What each can do" section: the capability table from Context, then a short "which to suggest" list by picture type (lifelike person, mood scene, object, bold graphic, exact size, small later changes). Mark each entry tested, with its date, or untested. After it, add a "Hand off a picture" section with the brief, the result and what the calling skill keeps, from Context, written so any skill can link to it. Why: moves "the person can compare Codex and Opus before choosing". Verify: `node scripts/validate.mjs` exits 0, every tested entry matches the table in Context, and a fresh session given only this file suggests Codex for a lifelike portrait and Opus for a bold silhouette, and says that transparent cut-outs are untested.
9. Add a "ChatGPT's own image tool" section to `image-providers.md`: the `builtin` table from Context, the guard rules from Decisions, the 5.6 minimum and how to check it, and what to say when the version is too old or unknown, the tool is missing, a limit is reached, the shape is wrong, a file cannot be saved or the engine cannot run. Link it from the ChatGPT and image-tool parts of `skills/setup/SKILL.md`. Why: moves "in ChatGPT, OnCue uses only ChatGPT's own tool and follows the guards". Verify: `node scripts/validate.mjs` exits 0. A fresh session told it is in ChatGPT, with a saved choice of Opus, says Opus is unavailable there and asks, without looking for Codex. This checks the wording only, not ChatGPT itself.
10. Turn Image tool defaults in `skills/setup/SKILL.md` into a "Picture makers" check for the current product, keeping that heading because `image-routing.md` links to it. For Codex: run `codex-image.mjs --check` and report the tool, the sign-in type and the picture feature. For Opus: report whether a background helper can be started with an Opus model, and reuse the Playwright and Chromium result. For ChatGPT: report the image tool and the 5.6 minimum. For ElevenLabs: reuse its existing check. Add one report row per picture maker, using the names from Context, and a "Generated pictures and covers" output row, each marked ready, missing, blocked or not tested, with the fix for anything not ready. Skip makers the product cannot use. Add picture makers to the skill's description so "can I use Codex for covers" reaches setup. Why: moves "setup says which picture makers will work, and spends nothing". Verify: `node scripts/validate.mjs` exits 0. In fresh sessions, setup reports Codex ready on this machine, missing with `codex` off `PATH`, and Opus blocked when Chromium cannot launch; no run makes a picture, signs in or changes `~/.codex/config.toml`.
11. Point `image-routing.md` and the source list in `skills/visuals/SKILL.md` to the reference in neutral words. In the dry-run note of `image-routing.md`, document the optional `model`, the `options` list and the two version reasons, so a ChatGPT session knows to pass its version. Update the compatibility lines in `cover`, `illustrate` and `visuals`. Why: moves "Claude Code offers only the providers it found"; all three skills share this routing. Verify: `node scripts/validate.mjs` and `node --test scripts/test/image-routing.test.mjs` both exit 0.
12. Add a check to section 3 of `skills/cover/SKILL.md`: when the picture is meant to be dark and the brand's ground is light, show the conflict and offer dark `ground` and light `ink` values in the cover's own `brand` before building the prompt. Say that a video opening on this cover still uses the video's brand. Apply it only on a yes. Why: moves "a dark cover for a light brand is not washed out"; the prompt makes the ground colour dominant, and the text fade uses it too. Verify: `node dist/cli.js art` on a cover with the dark brand names the dark ground as dominant, and its rendered 9:16 cover has no pale fade.
13. In `cover`, `illustrate` and `visuals`, replace making a generated picture in the session with a link to "Hand off a picture", and describe the helper in neutral words. In `illustrate`, have one helper draw the first picture, stop for approval of the look, then continue with the rest. Why: moves "making a picture never changes the session's model or fills it with drawing code". Verify: `node scripts/validate.mjs` exits 0, and a fresh session asked for a two-picture illustration starts one helper, stops after the first picture, and keeps `shots.md` edits to itself.
14. Add "Who should make the pictures?" to the topics in `explainer-video/references/interview.md` and to the brief in section 2 of `skills/cover/SKILL.md`. Show the names from the setup reference. Offer only what the free check finds, plus the person's own photos and "no made pictures", and link the capability guide. In `cover`, merge it into the existing Art source choice. Carry the answer in the brief and write it to `NOTES.md` once the folder exists. Replace the "ask every time" rules in section 4 of `cover` and section 5 of `illustrate` with this one: in `illustrate`, `cover` and `visuals`, read the saved line first, say the choice in one line, and ask only when it is missing or no longer available. Series episodes get the question through the same interview. Keep provider names in the setup reference, because the validator rejects them here. Why: moves "every interview asks who makes the pictures"; these are the interviews that lead to a picture. Verify: `node scripts/validate.mjs` exits 0. A fresh session running each interview asks the question once, and a later picture request in the same folder uses the saved answer without asking again. The question shows "OpenAI images (through Codex)", and choosing another maker for one picture leaves the saved line unchanged.
15. Add the same question to the kickoff table in `skills/director/SKILL.md`, add `plan-image` to the ledger kinds in `forks.md`, and note "uses plan allowance" or "uses session usage" in the decision log. If the kickoff has no answer and no provider was already chosen, the run finishes without a cover picture and says so; it never asks midway. Save the answer to `NOTES.md` with the handover. Answer the new question in the `director-kickoff`, `director-ceiling` and `director-no-handover` eval prompts, because their graders fail a run that stops to ask, and add ledger tests for a `plan-image` call with a ceiling of 0 and for a refused repeat. Why: moves "director mode uses the kickoff choice and asks nothing later". Verify: `node --test scripts/test/director-ledger.test.mjs` and `node scripts/validate.mjs` exit 0. The new ledger tests guard behavior that already works, so confirm each fails when its rule is removed from a scratch copy of the script.

### Phase: VERIFY

16. Add the 2.65.0 changelog entry to `README.md` and set the version to 2.65.0 in `plugins/oncue/.claude-plugin/plugin.json`. Why: moves "the repository's gates pass"; this changes what the skills do. Verify: `npm run validate` exits 0 with the new tests counted and none skipped.
17. With the person's yes for one Codex picture, run the cover skill from the edited plugin twice on a scratch copy of video 005, once per provider. Why: moves both cover criteria through the real skills instead of stand-ins. Verify: each run gives four PNGs, the session's tool calls include no ElevenLabs call, and the original 005 folder is unchanged.
18. With the person's yes for one more Codex picture, use the edited plugin on the same scratch copy to place one picture beat per provider: both through the illustrate skill, which owns full-frame `picture` beats. Why: moves "a picture beat works with either provider"; steps 1 to 17 only prove covers. Verify: `check` exits 0, a still of each beat shows the picture filling its frame as intended, the narration is unchanged, `NOTES.md` holds a record for each picture, and the capability table is corrected wherever steps 1, 17 or 18 showed something different.
19. Have someone with ChatGPT access import the branch and ask for one cover, then for a second with a saved choice of Opus. Record the date, ChatGPT version, plan, picture size and what the engine could do. Why: moves "in ChatGPT, OnCue uses only ChatGPT's own tool and follows the guards" from wording to evidence. Verify: the version was 5.6 or higher, a try on an older version (if one can still be selected) made nothing, only the built-in tool ran, it asked before each picture, and the capability table holds the observed results. If nobody can run it, leave this step open and keep "untested" in the guide and README.
20. Update the setup and usage docs in `README.md` from what steps 17 to 19 showed. If step 19 has not run, do not wait for it; keep "untested" for ChatGPT. Requirements: Codex is optional, how to install it and sign in, and how each sign-in is billed. ChatGPT workspace import: the 5.6 minimum and the test status. Make your first Short: the "Who should make the pictures?" question. Without ElevenLabs: which pictures still work. Run one stage at a time: example requests and results for `setup`, `cover`, `illustrate`, `visuals` and `director`. Troubleshooting: Codex missing or signed out, a usage limit, a refused model and a wrong shape. Why: moves "someone new can set up and use the picture makers from the README alone"; step 16 only records the release. Verify: a fresh session given only the README and the installed plugin finds how to set up Codex, choose a picture maker and ask for a cover, and names nothing it had to guess. Each claim is checked against the finished skills, and `npm run validate` exits 0.

## Tests

- Objective: `scripts/test/image-routing.test.mjs`. Codex and Opus can be chosen in Claude Code, and only available providers are offered. Run `node --test scripts/test/image-routing.test.mjs`.
- Integration: `scripts/test/codex-image.test.mjs`. The script runs against a stand-in `codex` and covers every success and failure path. Run `node --test scripts/test/codex-image.test.mjs`.
- End to end: steps 17 to 19 are manual live runs, because they use plan allowance and need a person to judge the pictures.

## Acceptance Criteria

- [ ] In Claude Code, asking for a cover with OpenAI images (through Codex) produces 9:16, 4:5, 1:1 and 16:9 PNGs with engine-set text and no ElevenLabs call.
- [ ] In Claude Code, asking for a cover with Opus produces the same four sizes with no image-model call, and none of the four is cropped through its subject.
- [ ] With no provider chosen, Claude Code offers only the providers it found and generates nothing until the person picks one.
- [ ] Making a picture never changes the session's model, and a helper returns the file path and a short note, not the drawing code. Drawing in the session happens only when it already runs Opus and the person chose it.
- [ ] An Opus picture comes back after at most two fix rounds, with a note on what is still weak.
- [ ] Asking for one change to an Opus drawing gives a new file with that change, and the earlier version is kept.
- [ ] The session stays usable while a picture is being made, and the helper changes no file except its own new pictures.
- [ ] In ChatGPT, OnCue uses only ChatGPT's own image tool unless the person picks ElevenLabs or photos, never offers Codex or Opus, and asks before each picture except the one approved at a director kickoff.
- [ ] In ChatGPT below version 5.6, or when the version is unknown, OnCue makes no picture until the person switches, confirms the version or picks another source.
- [ ] In ChatGPT, a usage limit, a wrong shape, an unsaved file or an engine that cannot run is reported plainly, with no retry, no API key and no title painted into the art.
- [ ] The guide and README call ChatGPT pictures "untested" until a dated live run says otherwise.
- [ ] Someone new can set up and use the picture makers from the README alone, and nothing in it disagrees with the skills.
- [ ] Setup reports each picture maker the current product can use as ready, missing, blocked or not tested, gives the fix for each problem, and makes no picture.
- [ ] Setup installs nothing for pictures without a yes, and never signs in or changes Codex settings.
- [ ] Every interview, report and guide shows "OpenAI images (through Codex)", never "Codex" alone, as the picture choice, and says that Codex runs the job while OpenAI's image tool paints it.
- [ ] Before choosing, the person can see what each picture maker is good at, weak at and cost to use, with untested abilities marked as untested.
- [ ] In Claude Code, a picture beat can be made with OpenAI images (through Codex) or drawn by Opus without changing the narration.
- [ ] Before each Codex run the person is told whether it uses their ChatGPT plan or is billed per use, and an API-key run needs its own yes.
- [ ] An OpenAI image in the wrong shape is reported and is not changed or remade without a yes.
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
8. In a long session that is already part-way through a video and runs a model other than Opus, ask for a cover with Opus and send an unrelated question while it draws. The question must be answered, the session's model must stay the same, and the cover must finish from the returned file.
9. In ChatGPT, ask for a cover without naming a picture maker, then with a saved choice of Opus. Expect what step 19's Verify lists: only its own tool runs, and Codex and Opus are never offered. Until someone runs this, report it as not verified.
10. Run setup before and after taking `codex` off `PATH`. The report must change from ready to missing, name the fix, and leave every other row as it was.
11. Compare the original 005 folder with a listing taken before the runs. Nothing may differ.
12. Run `npm run eval:director` after the person agrees to its usage. The director cases must not do worse than on `main`.
13. Read the README sections named in step 20 beside the finished setup, cover, illustrate, visuals and director skills. Names, costs and limits must match.

## Follow-ups

- **Dark covers inside a light-brand video.** The engine always applies the video's brand there, so this needs an engine change.

```text
Plan a way for an OnCue video's opening cover to keep its own dark ground when the video's brand is light, without mixing brands in the other beats.
```

- **OpenAI image consistency test.** Each idea was generated once.

```text
Test how consistent OpenAI images made through Codex are for OnCue: one approved prompt, three pictures, compared for style, framing and flaws. Ask me before using plan allowance.
```
