---
status: todo
type: feature
created: 2026-12-21
repo-name: oncue
artifact: 7ff84207-1b3f-413e-9689-b7a65b829cb3
published: 220734c3b683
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

Constraints:

- `scripts/validate.mjs` rejects the words Claude, Codex and ChatGPT in every skill's markdown except `setup`. Provider instructions therefore live under `skills/setup/`, and the other skills link there in neutral words.
- The engine sets all words. Pictures contain no text, as the visuals skill's Truth rules and the engine's avoid list already require.
- The routing rule stays: never switch provider without the person choosing.

Risks:

- **Codex is not on every machine.** It needs the Codex command-line tool and the person's own sign-in. Mitigation: offer it only when a free check finds both.
- **Codex rejects a model.** The test machine's default, `gpt-6.3-astra`, was refused on a ChatGPT sign-in; `gpt-5.6-luna` worked. Mitigation: report the refusal and ask for a model. Never hard-code one.
- **Codex changes its command line or built-in tool.** Mitigation: one script owns the call, and a missing image is always reported as a failure.
- **Codex pictures are small.** The square ones came out at 1254 x 1254. That clears the engine's 1080 px warning but is under the 2160 px the cover reference recommends. Mitigation: say so when showing the picture. Do not upscale silently.
- **Usage is hidden.** Codex uses the person's plan allowance, and the tests could not see how much one picture takes. Mitigation: say that before each run, and never retry automatically.

## Decisions

- Offer both Codex and Opus, because the user chose both. ElevenLabs stays available, and nothing becomes a silent default in Claude Code.
- Use the provider names `codex-cli` and `opus-drawn` in the routing helper and project notes, because "Codex" is also a host name.
- Run Codex through one small script, because sign-in, model refusal, a missing file and an existing file each need a clear, testable answer.
- Have Codex work in an empty temporary folder, then copy its picture into the project, because its write access should not reach the project's files.
- Send the prompt on standard input, because prompts contain quotes and must never be parsed by the shell.
- Draw Opus art as a self-contained SVG and use the SVG-to-PNG command already in the visuals skill, because a second renderer adds nothing.
- Make "Opus" mean an Opus model does the drawing. A session on another model hands the drawing to an Opus helper when the host allows it; otherwise it says so and asks.
- Support generation only. Editing an existing picture through either provider was not tested, so the route keeps answering "ask".
- Leave out whole covers with painted-in words, because each title or size change needs a new image and the engine's rules forbid text in art.
- Follow red-green-verify for the code steps, because the repository has a Node test runner. The prose steps are checked by validation and live runs.

## Files

- plugins/oncue/skills/visuals/scripts/image-route.mjs (modified): an "ask" answer lists the providers that can do the job
- plugins/oncue/skills/visuals/scripts/codex-image.mjs (new): checks for Codex, runs it once, saves the picture
- plugins/oncue/skills/setup/references/image-providers.md (new): how to offer and run `codex-cli` and `opus-drawn`
- plugins/oncue/skills/setup/SKILL.md (modified): Image tool defaults link to the new reference and report which providers were found
- plugins/oncue/skills/visuals/references/image-routing.md (modified): neutral link to the provider reference
- plugins/oncue/skills/cover/SKILL.md (modified): dark-art check before the prompt is built; compatibility line
- plugins/oncue/skills/illustrate/SKILL.md (modified): compatibility line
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
3. Write `scripts/test/codex-image.test.mjs`, putting a stand-in `codex` program first on `PATH`. Cover not installed, signed out, model refused, success, exit 0 with no picture, a file that is not a PNG, an output path that already exists, a timeout, and a prompt containing quotes and `$()`. Why: moves "every Codex failure is named and leaves the project unchanged"; no test may use real allowance. Verify: the file fails on its assertions against a stub script that only exits 1, not on a missing import.

### Phase: GREEN

4. Return `options` from the "ask" branch of `image-route.mjs`: the names in `available` that support the requested operation. Why: moves "Claude Code offers only the providers it found". Verify: `node --test scripts/test/image-routing.test.mjs` exits 0.
5. Write `codex-image.mjs` with two uses: `--check` reports installed and signed in without generating, and `--prompt-file <file> --out <new .png> [--model <name>]` runs `codex exec` once. It uses an array of arguments with no shell, a temporary work folder, a five-minute limit, a PNG signature and size check, and a copy that never overwrites. It prints one JSON result with the saved path and pixel size, or a named reason. Why: moves "every Codex failure is named and leaves the project unchanged". Verify: `node --test scripts/test/codex-image.test.mjs` exits 0. If tests still fail after 8 attempts, stop and report the failing assertion, the last change and what was ruled out.
6. Write `skills/setup/references/image-providers.md` for `codex-cli` and link it from Image tool defaults in `skills/setup/SKILL.md`. Cover the free check, telling the person that the prompt goes to OpenAI and uses their plan, the run command, the size limit, and what to say for each named failure. Why: moves "asking for a cover with Codex produces all four sizes" and "Claude Code offers only the providers it found". Verify: `node scripts/validate.mjs` exits 0, and following the reference on this machine reports Codex as installed and signed in without making a picture.
7. Add `opus-drawn` to the same reference. Cover when to suggest it (bold shapes, objects, simple silhouettes) and when not to (faces, detailed people, photo styles), the model rule from Decisions, a self-contained SVG with no text or outside files, fixed filter seeds, 2160 x 2160 for covers, up to four look-and-fix rounds, and keeping the `.svg` beside its PNG. Why: moves "asking for a cover with Opus produces all four sizes". Verify: `node scripts/validate.mjs` exits 0, and a fresh session given only the skill files draws a plate that the cover command accepts.
8. Point `image-routing.md` and the source list in `skills/visuals/SKILL.md` to the reference in neutral words, and update the compatibility lines in `cover`, `illustrate` and `visuals`. Why: moves "Claude Code offers only the providers it found"; all three skills share this routing. Verify: `node scripts/validate.mjs` and `node --test scripts/test/image-routing.test.mjs` both exit 0.
9. Add a check to section 3 of `skills/cover/SKILL.md`: when the picture is meant to be dark and the brand's ground is light, show the conflict and offer dark `ground` and light `ink` values in the cover's own `brand` before building the prompt. Say that a video opening on this cover still uses the video's brand. Apply it only on a yes. Why: moves "a dark cover for a light brand is not washed out"; the prompt makes the ground colour dominant, and the text fade uses it too. Verify: `node dist/cli.js art` on a cover with the dark brand names the dark ground as dominant, and its rendered 9:16 cover has no pale fade.

### Phase: VERIFY

10. Update `README.md` and set the version to 2.64.0 in `plugins/oncue/.claude-plugin/plugin.json`. Why: moves "the repository's gates pass"; this changes what the skills do. Verify: `npm run validate` exits 0 with the new tests counted and none skipped.
11. With the person's yes for one Codex picture, run the cover skill from the edited plugin twice on a scratch copy of video 005, once per provider. Why: moves both cover criteria through the real skills instead of stand-ins. Verify: each run gives four PNGs, the session's tool calls include no ElevenLabs call, and the original 005 folder is unchanged.

## Tests

- Objective: `scripts/test/image-routing.test.mjs`. Codex and Opus can be chosen in Claude Code, and only available providers are offered. Run `node --test scripts/test/image-routing.test.mjs`.
- Integration: `scripts/test/codex-image.test.mjs`. The script runs against a stand-in `codex` and covers every success and failure path. Run `node --test scripts/test/codex-image.test.mjs`.
- End to end: step 11 is a manual live run, because it uses plan allowance and needs a person to judge the pictures.

## Acceptance Criteria

- [ ] In Claude Code, asking for a cover with Codex produces 9:16, 4:5, 1:1 and 16:9 PNGs with engine-set text and no ElevenLabs call.
- [ ] In Claude Code, asking for a cover with Opus produces the same four sizes with no image-model call, and the notes name the Opus model used.
- [ ] With no provider chosen, Claude Code offers only the providers it found and generates nothing until the person picks one.
- [ ] Each Codex failure (not installed, signed out, model refused, no picture, timeout) is reported by name, leaves the project's files unchanged, and does not start another provider.
- [ ] A dark cover for a light brand can be made without a pale fade, and the project's brand files stay unchanged.
- [ ] `npm run validate` exits 0 with the new tests included.

## Verification

1. Run `npm run validate`. It passed 331 tests with 0 skipped before this work, so the new total must be higher, with 0 failed and 0 skipped.
2. Load the edited plugin with `claude --plugin-dir plugins/oncue`, open a scratch copy of video 005, and ask for a new cover without naming a provider. Codex and Opus must be offered, and nothing generated.
3. Choose Codex, approve one picture, and open all four PNGs. Repeat with Opus.
4. Search both sessions' tool calls for `creative_generate_image`. There must be none.
5. Start a session with `codex` removed from `PATH` and ask again. Codex must not be offered, and Opus must still work.
6. Compare the original 005 folder with a listing taken before the runs. Nothing may differ.

## Follow-ups

- **Director support.** The director skill plans its cover picture around credits and has no way to pick one of these providers at kickoff.

```text
Let the OnCue director skill use codex-cli or opus-drawn for its cover picture. Decide where the choice is made at kickoff and how a picture with no credit cost is logged in the ledger.
```

- **Dark covers inside a light-brand video.** The engine always applies the video's brand there, so this needs an engine change.

```text
Plan a way for an OnCue video's opening cover to keep its own dark ground when the video's brand is light, without mixing brands in the other beats.
```

- **Codex consistency test.** Each idea was generated once.

```text
Test Codex picture consistency for OnCue: one approved prompt, three pictures, compared for style, framing and flaws. Ask me before using plan allowance.
```
