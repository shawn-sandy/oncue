---
status: in-progress
type: feature
created: 2026-12-17
repo-name: oncue
effort: high
workflow: never
artifact-url: https://claude.ai/artifact/ML1E1MEvbDPkzTSggRs3d4
glance: Making one OnCue video today means answering a question at every stage, so a person has to stay at the desk for the whole run. Director mode lets them hand over one idea and a credit ceiling, then watch. OnCue weighs a few options at each creative choice, picks one, writes down why and what it cost, and stops only when money would run out.
---

# Plan: Hand OnCue an idea and watch it direct the video

## Objective

A person who gives OnCue one idea and a credit ceiling gets a finished, reviewable video without being asked anything in between. Done when: a director run on a sample idea ends with a rendered video, a list of every creative pick with its reason and cost, and no paid call started that its budget did not cover.

## Context

Evidence comes from one real session on 2026-12-17 that made `007-s-fix-to-film` in the `media-projects` repo with the series skill, by hand. The figures below are from that session's tool results and its `NOTES.md`.

- **The person was asked to decide six times.** Brief (four questions), story approval, beat approval, cover pick, voice take and music pick. Each one stopped the run until they answered. Two of the answers were "you pick" in effect: the person asked what the difference between the voice takes was and took the one already timed.
- **Options already exist at some forks, but only for the person.** The session offered three story shapes, two cover pictures, two voice takes and three music tracks. Nothing weighed them; the person did.
- **Paid options were bought before being compared.** Two cover pictures cost 190 credits to look at, and the pick was then redone for 259. Two voice takes cost 1,665, and only one was transcribed (510) and used. Of 2,624 credits spent, about 1,022 went on options that were thrown away.
- **Two cost surprises would have broken a ceiling.** The cover options came back in the wrong shape because the picture size was left at the generator's default. The transcript's estimate said 31 credits and the charge was 510.
- **The model cannot hear.** It cannot judge a voice take or a music track by ear. Buying a second take so that it can choose is waste; a second take only helps a person.

What exists in the plugin today (`origin/main`, OnCue 2.53.0):

- `plugins/oncue/skills/explainer-video/SKILL.md` orders the stages and holds the beat review gate. Its text says that being told to go ahead without stopping skips the wait, not the page.
- `plugins/oncue/skills/series/SKILL.md` lists five gates (story, beats, cover pick, music pick, spend) and says to stop at each even when told to go ahead.
- `plugins/oncue/skills/story/SKILL.md` section 7 says only the person, in the conversation, approves a story, and section 8 refuses to script an unapproved promotional story. `plugins/oncue/evals/promo-approval/` tests that.
- No skill starts helper agents. `scripts/validate.mjs` rejects host and tool names in skill prose outside the setup skill, so a skill cannot name a particular agent tool.

Risks and how the plan handles them:

- **The approval gates exist for a reason.** A promotional story can carry a claim nobody checked. Director mode does not remove the rule; it adds one explicit, recorded way to hand the approval over, given once at the start, and leaves the truth rules exactly as they are. Without that handover, director mode stops at the story like today.
- **Runaway spend.** A ledger script, not prose, decides whether a paid call may run. It counts the charge the tool reports, not the estimate.
- **Bad picks nobody saw.** Every pick is written down with the options that lost, and any one of them can be redone afterwards by name.
- **Evals that test the gates.** Gated mode stays the default and its evals must pass unchanged.
- **Open pull requests.** Version 2.53.0 is taken by the screen scene (PR 129, merged 2026-12-17), and PRs 99 and 100 add a host skill. This plan takes the next free minor version when it is built and touches none of their files.

## Decisions

- **One skill, not a standing team of agents.** A new `director` skill holds the playbook. A permanent group of agents would each need the series guide, the brief and the budget passed in on every turn, would talk to each other in summaries that lose detail, and would cost model usage the whole time for work that is mostly waiting on renders. A single skill reads those files once.
- **Helpers only at the forks where independence pays.** Two forks get short-lived helper agents when the session can start them: story drafts (one per shape, so three real stories are compared instead of three outlines by one author) and the judge (a fresh reader who has not seen the director's reasoning). Every other fork is a list the director writes itself. When the session cannot start helpers, the director drafts and judges in the same session and says so in the log. The skill describes helpers by what they do, never by a host's tool name, so the validator passes.
- **Compare before paying.** At a paid fork the options are compared as text, and only the winner is generated. Cover: three one-sentence shot ideas, one picture bought. This is the single biggest saving against the 007 run.
- **One voice take in director mode.** The director cannot hear, so a second take buys nothing. The person can ask for another take afterwards. Gated mode keeps two takes.
- **Music is chosen from what can be read.** Length at least the video's, license, and the series track first when a series guide names one. The log says plainly that it was not chosen by ear.
- **A decision log beside the video.** `decisions.md` next to `short.json`: one entry per fork with the options, the pick, the judge's reason, the credits charged and the sentence to say to redo it. The record skill adds it to the production record.
- **The ledger is a script.** `ledger.mjs` holds the ceiling and the charges in `budget.json`, answers whether a call of a given estimate may run, and records the real charge afterwards. It refuses a call whose estimate would pass the ceiling and never allows the same generation twice. Prose rules about money were not enough in the 007 run.
- **Estimates are padded where they were wrong.** The ledger takes a per-kind floor from a small table (a transcript is budgeted at the last real charge for that kind, not at the tool's estimate), because the 31-versus-510 gap would otherwise pass the ceiling after the fact.
- **The ceiling is a planning limit, not a cap the provider enforces.** OnCue cannot make the voice or picture service refuse a charge, so no rule can promise spend never passes the ceiling. The ledger budgets each call at the larger of its estimate and its kind's floor, plus a 20 percent margin, and starts it only if that fits. A charge that still lands over the ceiling is recorded, stops the run before any further paid call, and is reported with the amount over. The skill says this to the person at kickoff.
- **Two stops stay.** The kickoff interview and the final review of the render. Nothing is uploaded or published by the director.
- **Kickoff is an interview, asked once, before anything runs.** The director asks every question it will need in one round: the idea, the audience, the format (Short or 16:9), where it will be posted, a series if any, the credit ceiling (default 2,000), and the approval handover. It fills in what the request already answers and asks only the rest. When the answers are in, it says back the plan in a few lines and starts; after that it asks nothing until the render is ready.
- **Three options at every fork.** Name, story shape, beats, cover idea, voice, sound kit and music each get three options, compared as text. More options cost model usage, not credits, but three is enough to compare.
- **The director names the video and its folder.** The folder follows the picked name, so there is no separate question.
- **The voice is picked from the tone.** The director reads the story's tone and picks the voice to match, then records one take.
- **Default ceiling is 2,000 credits.** Used when the person gives none at kickoff. The 007 run spent 2,624, about 1,022 of it on discarded options.
- **Approval handover is explicit and narrow.** At kickoff the person may say the director approves the story and beats on their behalf, promotional stories included. The story skill records `approved_by: director` with the date. It covers this video only. A claim the facts do not support is still cut or marked, and a story with an open fact still lists it.
- **Gated mode is the default.** Director mode runs only when the person asks for it by name or in plain words such as "direct it", "you decide" or "run it on your own".
- **A series guide outranks the director.** When a guide fixes a value (voice, sound kit, look), that fork has one option and is logged as fixed by the guide.

## Files

- plugins/oncue/skills/director/SKILL.md (new) — the playbook: kickoff, the forks, when helpers are used, the two stops, what it never does
- plugins/oncue/skills/director/references/forks.md (new) — one row per fork: how many options, what they are compared on, paid or free, what a series guide fixes
- plugins/oncue/skills/director/scripts/ledger.mjs (new) — the ceiling, the charges, allow or refuse, the decision log entries
- scripts/test/director-ledger.test.mjs (new) — tests for the ledger
- plugins/oncue/skills/story/SKILL.md (modified) — sections 7 and 8 accept a recorded handover for this video
- plugins/oncue/skills/explainer-video/SKILL.md (modified) — the stage table names the director; the beat review gate says what a handover changes
- plugins/oncue/skills/series/SKILL.md (modified) — the gates section says which gates a handover covers
- plugins/oncue/skills/voiceover/SKILL.md (modified) — one take when the director runs it
- plugins/oncue/skills/record/scripts/record.mjs (modified) — a Decisions section from `decisions.md`
- scripts/test/record.test.mjs (modified) — a case for the Decisions section
- plugins/oncue/evals/director-kickoff/ (new) — runs the kickoff interview once, then runs without asking
- plugins/oncue/evals/director-ceiling/ (new) — stops before the call that would pass the ceiling
- plugins/oncue/evals/director-default-gated/ (new) — a plain video request still stops at the story
- plugins/oncue/evals/director-no-handover/ (new) — director mode without the handover still stops at a promotional story
- plugins/oncue/.claude-plugin/plugin.json (modified) — next free minor version
- README.md (modified) — the skill in the skills list and a changelog entry

## Steps

### Phase: RED

1. Write `scripts/test/director-ledger.test.mjs` covering: a call under the ceiling is allowed, a call that would pass it is refused with the amount left, a call whose estimate fits but whose budget with the margin does not is refused, a real charge above its estimate is recorded as charged, a charge that takes spend over the ceiling makes every later `may` refuse, a second request for the same generation is refused, a kind with a floor is budgeted at the floor, and a decision entry is appended in order. Why: moves "no paid call starts unless its budgeted cost fits"; the money rule has to be a tested function before any prose depends on it. Verify: `node --test scripts/test/director-ledger.test.mjs` fails because `ledger.mjs` does not exist.
2. Add a failing case to `scripts/test/record.test.mjs` that builds a record from a folder holding `decisions.md` and expects a Decisions section listing each fork, and one without the file expecting "Not recorded". Why: moves "every pick is listed with its reason and cost". Verify: `node --test scripts/test/record.test.mjs` fails on the two new cases only.
3. Write the four eval cases under `plugins/oncue/evals/`, each with `prompt.md` and graders, tagged `director-regression`, and add an `eval:director` script to `package.json` beside `eval:story`. Why: moves "nothing is asked in between" and "gated mode is unchanged"; skill prose is only testable by running it. Verify: `npm run validate` passes with the new cases present, and `npm run eval:director -- --runs 1` fails the three director cases while `director-default-gated` passes.

### Phase: GREEN

4. Write `plugins/oncue/skills/director/scripts/ledger.mjs` with `init`, `may`, `charge` and `decide` commands over `budget.json` and `decisions.md`, type-checked with `// @ts-check` and JSDoc. Why: moves "no paid call starts unless its budgeted cost fits"; the repo requires plain scripts to be type-safe. Verify: `node --test scripts/test/director-ledger.test.mjs` passes.
5. Add the Decisions section to `plugins/oncue/skills/record/scripts/record.mjs`. Why: moves "every pick is listed with its reason and cost"; the production record is where a person already looks. Verify: `node --test scripts/test/record.test.mjs` passes.
6. Write `plugins/oncue/skills/director/references/forks.md` as one table: name and title, story shape, beats, cover idea, voice, sound kit, music, each with its option count, what the options are compared on, whether it costs credits, and what a series guide fixes. Why: moves "a few options are weighed at each creative choice"; one table keeps the rules out of six skills. Verify: every fork in the table names a stage skill that exists under `plugins/oncue/skills/`.
7. Write `plugins/oncue/skills/director/SKILL.md`: the kickoff questions asked once, the run order, the fork loop (options, judge, log, then act), when helper agents are used and the same-session fallback, the ledger call before and after every paid call, the two stops, and how to redo a pick by name. Why: moves "nothing is asked in between". Verify: `npm run validate` passes, including the host-name check.
8. Edit `plugins/oncue/skills/story/SKILL.md` sections 7 and 8 so a handover given at the director's kickoff counts as approval for that video, recorded as `approved_by: director`, and say what it does not cover. Why: moves "nothing is asked in between" without removing the promotional gate. Verify: `npm run eval:story -- --runs 1` passes every existing case, `promo-approval` included.
9. Edit `plugins/oncue/skills/explainer-video/SKILL.md`, `plugins/oncue/skills/series/SKILL.md` and `plugins/oncue/skills/voiceover/SKILL.md`: a row for the director in the stage table, what a handover changes at the beat review gate and the series gates, and one take when the director runs the voiceover. Why: moves "gated mode is unchanged"; each skill must say for itself when its gate is covered, or the director's prose and theirs will disagree. Verify: `npm run eval:director -- --runs 1` passes all four cases.

### Phase: VERIFY

10. Run the director end to end on a sample idea in a scratch workspace with a ceiling of 2,000 credits and no series, then again inside a project with a series guide. Why: moves the objective's own check; the evals stop before any paid call. Verify: both runs end with a rendered MP4, a `decisions.md` with one entry per fork, and `budget.json` showing every call was budgeted under the ceiling before it ran and total spend at or under 2,000; the series run logs voice and sound kit as fixed by the guide.
11. Run `npm run validate`, `npm run engine:typecheck` and `npm run engine:test`, bump `plugins/oncue/.claude-plugin/plugin.json` to the next free minor version and add its changelog entry and the skill's line to `README.md`. Why: moves the ship gate; the validator fails a version with no changelog entry. Verify: all three commands pass and `npm run validate` accepts the new version.

## Tests

Tier 1 — This plan changes application code
- Objective: a director run ends in a video, a decision list and spend under the ceiling. File: plugins/oncue/evals/director-kickoff/prompt.md; Type: smoke; Asserts: after the kickoff answers, the run asks nothing more, writes a decision entry for each fork reached, and its budget file never shows spend above the ceiling; Run: `npm run eval:director -- --runs 1`
- Unit: the ledger allows, refuses and records. File: scripts/test/director-ledger.test.mjs; Targets: `ledger.mjs` commands `init`, `may`, `charge`, `decide`; Key cases: under the ceiling, would pass the ceiling, charge above estimate, repeated generation, floor for a kind, entries in order
- Unit: the production record lists decisions. File: scripts/test/record.test.mjs; Targets: `record.mjs`; Key cases: `decisions.md` present, `decisions.md` missing
- Integration: gated mode is unchanged. File: plugins/oncue/evals/director-default-gated/prompt.md; Targets: explainer-video, story and series skills; Key cases: a plain request stops at the story; director mode without the handover stops at a promotional story

## Acceptance Criteria

- [ ] After the kickoff, a director run asks the person nothing until the render is ready.
- [ ] At each creative choice the log shows the options that were weighed, the one picked and the reason.
- [ ] No paid call starts unless its budgeted cost (the larger of its estimate and its kind's floor, plus a 20 percent margin) fits under the ceiling; the run stops before the call that would not fit and says how much is left.
- [ ] A charge that lands over the ceiling despite that stops the run before any further paid call and is reported with the amount over.
- [ ] No paid generation is bought only to be compared with another; one cover picture and one voice take are bought per run.
- [ ] Any single pick can be redone afterwards by naming it, without redoing the others.
- [ ] A request that does not ask for director mode behaves exactly as it does today, and a promotional story without the handover still waits for the person.
- [ ] Ship gate: validate, typecheck and engine tests pass, and the version and changelog are updated.

## Verification

In a scratch workspace with the engine set up, ask for a director run on a sample idea with a ceiling of 2,000 credits and give the handover at kickoff. Leave it alone. When it reports the render, check three things anyone can repeat: the MP4 plays and `ffprobe` shows h264 video with an aac stream at the brief's size; `decisions.md` has one entry for each of name, story shape, beats, cover idea, voice, sound kit and music, each with options, a pick, a reason and a cost; and the total in `budget.json` equals the sum of the charges the connector reported and is at or under 2,000. Then say "redo the cover with the second idea" and confirm only the cover and the render change. Last, in a fresh session, ask for a promotional video without mentioning director mode and confirm it stops at the story as it does today.

## Next Steps

- A live director's board (wish list)
  One page, republished at the same address through the run, showing the stage reached, the picks so far and credits left, so watching does not mean reading the chat.
  ```text
  Plan a live director's board for OnCue's director skill: one page republished at the same URL during a run, showing the current stage, each logged decision and the credits left, built from decisions.md and budget.json. Plan only.
  ```
- Learn from overrules (wish list)
  When a person redoes a pick, record which option they chose instead, and let a series guide carry those preferences into the next episode's judging.
  ```text
  Plan how OnCue's director skill records a person's overrules in the series guide and uses them when judging options in later episodes. Plan only.
  ```

## Resolved Questions

Settled with Shawn on 2026-12-18:

- **Does the handover cover promotional stories?** Yes, when given explicitly at kickoff. Without it, a promo still stops at the story.
- **Is one voice take right?** Yes. The director picks the voice from the story's tone and records one take; another can be asked for afterwards.
- **How many options per fork?** Three at every fork.
- **Does the director name the video folder?** Yes, from the name it picks.
- **Default ceiling?** 2,000 credits when the person gives none.
- **Added:** kickoff is a one-round interview asking everything the run needs before it starts.

## Resources

- `projects/oncue/scripts/007-s-fix-to-film/NOTES.md` in `shawn-sandy/media-projects` (pull request 36): the gate-by-gate record and credit figures quoted in Context.
- `projects/oncue/SERIES.md` in the same repo: the series guide a director run would follow, with its cost section.
- `plugins/oncue/evals/README.md`: how eval cases are written and run.
