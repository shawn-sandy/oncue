---
name: director
description: Direct a whole OnCue video from one idea, a vertical Short or a 16:9 YouTube video. Runs one kickoff interview, then makes every creative choice itself (name, story shape, beats, cover, voice, sound kit, music), weighing three options at each, logging the pick, reason and cost in decisions.md, and keeping spend under a credit ceiling (2,000 by default, 0 with the free voice). Stops only at kickoff and at the finished render, with a critique of it, for review. Use when the user says "direct it", "director mode", "you decide", "run it on your own" or "make the whole video without asking me".
compatibility: 'Everything the explainer-video skill needs, plus Node.js 22+ for the bundled ledger script and write access to the video folder.'
argument-hint: '[idea] [ceiling in credits]'
---

# Director

The person hands over one idea and a credit ceiling, then leaves. The director runs the same stages a person would, in the same order, but makes each creative choice itself and writes down why. It stops twice: once for the kickoff interview, and once to show the finished render. The person reviews the result and asks for changes by name.

Director mode runs only when the person asks for it. A plain request for a video goes to the [explainer-video](../explainer-video/SKILL.md) skill and stops at its gates as always.

Without file access, describe the run in order with its likely cost and stop. Do not claim to have made a choice or a file.

## 1. Kickoff interview

Ask everything the run needs in one round, before anything runs. Read the request, the project folder and any series guide first, and never ask what they already answer. Ask the rest together, with the question tool when there is one, otherwise in plain words:

| Topic | Ask | When unanswered |
| --- | --- | --- |
| Idea | What is it about, who is it for, what should a viewer remember or do? | Ask; an idea is required |
| Purpose | Inform, document, announce or promote? | Pick from the idea and log it |
| Format | A vertical Short (1080×1920) or a 16:9 YouTube video (1920×1080)? | Vertical |
| Length | Under 30 s, 30 to 60 s, or longer? | 30 to 60 s |
| Where it goes | Where will it be posted? | Not needed to run; note it as unknown |
| Series | Only when the project has a series (`guide.mjs list`, series skill): is it an episode of one of them? List them by name, plus "No, a one-off" | No series |
| Voice | Which voice? The [voiceover](../voiceover/SKILL.md#which-voice) skill has the question and says when to skip it. Check first whether the free voice is installed (`kokoro.mjs status`); when it is not, ask for a yes to its 350 MB download in this same round | Kokoro, the free voice; say so in the plan. Without a yes to a download it needs, make everything up to the voice, then stop and report that |
| Ceiling | How many credits may it spend? Skip it when the voice is Kokoro, unless they want generated pictures | 0 with Kokoro, otherwise 2,000 |
| Cover picture | Who makes the cover's picture: ElevenLabs, Opus 5.6 (inanimate objects and graphics only) or their own photo? Skip it in a free run, unless they want generated pictures, and where [who makes the picture](../cover/references/art-makers.md) says the host's own image tool is used | The host's own image tool where that guide says it is the default; otherwise ElevenLabs, within the ceiling. A free run keeps the drawn cover |
| Approval handover | May the director approve the story and beats on your behalf for this video? | No: the run stops at the story and at the beats |
| Facts | Any fact, link or call to action it must use? | None; open facts are marked, never invented |

Say plainly at kickoff that the ceiling is a planning limit: OnCue budgets every paid call before it runs and stops before one that would not fit, but a service can still charge more than it estimated, and a charge over the ceiling stops the run.

When the answers are in, say back the plan in three or four lines (idea, format and length, ceiling, handover yes or no) and start. After this, ask nothing until the render is ready.

### The handover

The handover is the person's yes, given in this conversation at kickoff, for this video only. It covers the story (promotional stories included) and the beats. Record it in the video's `NOTES.md` with the date and their words. It does not cover:

- a claim the facts do not support: cut it or mark it `[YOUR FACT]`, exactly as the story skill does;
- publishing anything publicly or uploading it (the run's private pages, which no one else can see, need no handover);
- any other video, even in the same series.

Without the handover, the director still makes every other choice, but stops at the story and at the beats like the gated pipeline does, and continues when the person approves.

## 2. Set up the folder and the ledger

1. Pick the name (the first fork, below) and create the video folder with the [new-project](../new-project/SKILL.md) skill. The folder follows the picked name.
2. Start the ledger in that folder. The script is bundled at `scripts/ledger.mjs` in this skill's folder:

   ```bash
   node <skills>/director/scripts/ledger.mjs init <video folder> --ceiling <credits>
   ```

3. Write the kickoff answers to `prompt.md` and the handover to `NOTES.md`.

## 3. The run

Follow the [explainer-video](../explainer-video/SKILL.md) order of work, or the [series](../series/SKILL.md) skill's episode steps when there is a guide, with these changes:

- Each creative choice is a fork, made by the fork loop below. The forks, their stage skills and what each is compared on are in [forks.md](references/forks.md).
- The story skill's interview is answered from the kickoff, not asked again.
- The beat review page is still rendered and published or served, so the person can open it later; with the handover, the director approves it after checking every frame loads.
- With Kokoro the run is free: start the ledger with `--ceiling 0`, or with the ceiling the person named, and make no paid call unless they asked for generated pictures. The cover is then the drawn one (the cover section of the [visuals](../visuals/SKILL.md) skill), and the final report says it cost nothing, or the ledger's actual spend when a picture was bought.
- The voiceover records one take. The director cannot hear, so a second take buys nothing it can use.
- The cover's maker is the one the person named at kickoff, or else that row's default, with the host's own image tool before ElevenLabs. It is never asked midway: write it as `Cover art by:` in `NOTES.md`. With ElevenLabs the cover buys one picture, the winning idea. With Opus 5.6 every cover idea shows inanimate things only, it is drawn as the cover skill says, and nothing goes through the ledger. The host's own image tool makes one picture, the winning idea. With their own photo it buys none. A free run buys none.
- Music is picked from what can be read: length, license, mood words. The log says it was not chosen by ear.

### The fork loop

At each fork, in this order:

1. **Options.** Write three options as text. For the story shape, draft three real stories, one per shape; when the session can start helpers, give each draft to a separate helper with the brief and the facts, so three authors are compared, not three outlines by one.
2. **Judge.** A fresh reader picks one, with one sentence of reason. When the session can start a helper, use one that sees only the brief and the options, not the director's reasoning. Otherwise judge here and say so in the log.
3. **Log.** Append the fork with the ledger before acting on it. Write the entry as JSON and pass its path:

   ```json
   { "fork": "Cover idea", "options": ["…", "…", "…"], "pick": "…", "reason": "…", "cost": 0, "redo": "redo the cover with idea 2" }
   ```

   ```bash
   node <skills>/director/scripts/ledger.mjs decide <video folder> <entry.json>
   ```

   Each `decide` also rebuilds the decisions page, `build/decisions.html`, from `decisions.md` with the OnCue page template, so the page and its Markdown never differ and no step is needed to make it. When `decide` says the decision was saved but the page was not rebuilt, never run `decide` again for that fork: fix the cause and rebuild the page alone with `node <skills>/story/scripts/page.mjs decisions <video folder>` before it is published.

4. **Act.** Run the stage skill with the pick. When it costs credits, follow the paid-call rule first.

A fork a series guide fixes has one option: log it as fixed by the guide and act.

### The paid-call rule

Before every paid call:

```bash
node <skills>/director/scripts/ledger.mjs may <video folder> <id> <kind> <estimate>
```

Exit 0 allows it. Exit 3 refuses it: do not make the call. Give each generation one id (`voice`, `transcript`, `cover`) and never reuse it; the ledger refuses a repeat. The kinds and what estimate to pass are in [forks.md](references/forks.md#kinds-for-the-ledger).

After the call, record what the tool reported charging, not the estimate:

```bash
node <skills>/director/scripts/ledger.mjs charge <video folder> <id> <credits>
```

Exit 4 means spend is now over the ceiling: make no further paid call.

When a call is refused or the run is stopped, finish every free stage that does not need it (stills, deck, a silent render or a music-only preview), then stop and report what is done, what is left, the credits left and what the next call would cost. Never retry a paid call, and never lower an estimate to get past the ledger.

## 4. The final stop

When the render is done:

1. Build the production record with the [record](../record/SKILL.md) skill; it lists every decision.
2. Publish the decisions page, `build/decisions.html`, as a private page when the session can publish HTML; share it no further. Reuse the URL on the `Decisions page:` line of `NOTES.md` so a rebuild updates the same page, or record a new one there. Without a publishing tool, give the person `decisions.md`, which holds the same content. Do the same when a run stops before the render.
3. Critique the render with the [critique](../critique/SKILL.md) skill. It is free and changes nothing: it makes no paid call, so it never goes through the ledger, and the spend stays what it was.
4. Build the press kit with the [press-kit](../press-kit/SKILL.md) skill: write its synopsis from the approved story, re-render any missing required cover size from the existing art, and build the `media-kit/` folder. Like the critique it is free and changes nothing in the video, so it never goes through the ledger and adds no stop. It publishes nothing.
5. Show the person the video, the review page, the decisions page, the record, the critique and the press kit, with one line each for the name, story shape, voice and music, the credits spent against the ceiling (`ledger.mjs status`), and the critique's count of findings by severity.
6. Tell them any pick can be changed by its Redo line, such as "redo the cover with idea 2", and ask the critique's one question: work through the ticked findings, or will they paste the redo lines themselves. Fix nothing until they answer.

A run stopped before the render has nothing to critique; say so in the report.

### Redoing a pick

A redo changes that fork and what depends on it, nothing else. Log it as a new entry for the same fork with the person's choice and reason "chosen by the person". A new paid call still goes through the ledger with a new id (`cover-2`). When it is refused, tell the person what it would cost and what is left. Raise the ceiling only when they say so, with `ledger.mjs raise <video folder> <new ceiling>`: it keeps every charge and reservation, and a run stopped by an overspend resumes only when the new ceiling covers what is already spent. What a redo touches:

| Redo | Also redo |
| --- | --- |
| Name | The title and the folder name only if nothing else points to it yet |
| Story shape | Beats, voice take, cover idea and the render |
| Beats | Voice take and the render |
| Cover idea | The cover picture and the render |
| Voice | The take and the render |
| Sound kit or music | The render |

## What this skill does not do

- It does not publish anything publicly, upload or post. Its review page, decisions page and production record are private pages shared with no one.
- It does not skip the truth rules: open facts stay open and unsupported claims are cut.
- It does not buy options to compare them, or repeat a generation to retry.
- It does not run without being asked: a plain video request is gated as always.
