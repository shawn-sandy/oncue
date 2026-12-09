---
name: story
description: Research and write the story behind an OnCue explainer before any script exists - a real short story about one person in one moment, with something in the way, a turn and a payoff, written to be read and not narrated, shaped by a purpose (inform, document, announce) and a tone (energetic, calm, playful), saved as story.md beside short.json and published as a page the team can comment on. Use when the user asks to write a story for a video or Short, such as "write a story about the storyboard editor", "write an energetic story about X", "write a story that informs users" or "a story that documents Y", wants to revise a story from team comments, approve it, or says "write a script for this story".
compatibility: 'Read supplied material; web search for outside claims; write access to save story.md. An HTML publishing tool to share the story for comments; without one the story is returned in the reply. No engine, Node or browser needed.'
argument-hint: '[tone] [purpose] story about <subject>, or path to story.md'
---

# Story

Write the story first and the script second. A story is the *what*: one person, what they want, what is in the way, the moment it changes and how it ends, told as prose someone would read for its own sake. The script is the *how*: the moments of that story chosen, cut into beats and given narration, which is the storyboard skill's job. A team agrees on a story in minutes; arguing about a storyboard means reading JSON.

A story is not a draft of the voiceover. If it addresses "you", runs the length of the narration or could be read out as the video, it is a script: write it again.

This skill writes `story.md`, publishes it for comments, revises it, and marks it approved. It never writes `short.json` and never changes a `vo` line. Without file access, return the story in the reply and say it was not saved or published.

## 1. Read the request

Take three things from the person's words. Ask only for a subject when there is none.

| Setting | From their words | Default |
| --- | --- | --- |
| Subject | "about the OnCue voiceover feature", a product, a file, a URL | none: ask |
| Purpose | what the story is *for*: "inform", "explain", "teach" → `inform`; "document", "how to", "walk through" → `document`; "announce", "launch", "what's new", "release" → `announce` | `inform` |
| Tone | how it *sounds*: "energetic", "upbeat", "punchy" → `energetic`; "calm", "clear", "plain" → `calm`; "playful", "fun", "light" → `playful` | `calm` |

Purpose and tone are separate: any purpose takes any tone. Each is one file under `references/purposes/` and `references/tones/`. Read the two that apply, and only those. When the person names one that has no file, list that folder: use a file added since by that name, otherwise pick the nearest, say which you used, and offer to add the new one as a file. Say the settings in your first line: "Story about the storyboard editor: inform, energetic, about 60 seconds."

A story is 250 to 400 words whatever the video's length: long enough for a person and a moment, short enough to read in two minutes. Count the words with a command when you have a shell, not by eye. The video's length is a separate setting, `target_seconds`, taken from the person's words or the video folder's format (`s` or `p`) and passed to the storyboard; it does not size the story.

## 2. Find the folder and the stage

The story lives beside `short.json`, in the video's numbered folder (`projects/<project>/videos/<NNN-F-slug>/`). With no video folder yet, use the [new-project](../new-project/SKILL.md) skill to make one when the workspace has a `projects/` folder; otherwise write `story.md` in the working folder. List the folder and take the last row that fits:

| In the folder | Stage | You may |
| --- | --- | --- |
| No `story.md`, or one that is empty or has no `status` | New | Write it. |
| `story.md` with `status: draft` or `in-review` | In review | Revise it freely. |
| `story.md` with `status: approved`, no `short.json` | Approved | Revise only when the person asks; set the status back to `in-review` and say so. |
| `story.md` with a `status`, and `short.json` | Scripted | The storyboard was written from this story. Revise the story only when asked; set its status back to `in-review`, clear `approved`, and say that the story needs approving again and that the storyboard no longer matches it; changing the storyboard follows that skill's rules and the [research](../research/SKILL.md) stage table once audio exists. |

A `short.json` with no `story.md` is a video that skipped this step. Offer to write the story from its `vo` lines for the record; do not change the spec.

## 3. Gather the facts

A story with invented details is worse than no story. Read `research.md` beside the story when it exists. When it does not, or it is thin for this subject, run the [research](../research/SKILL.md) skill's steps 2 and 3 first, with the story's folder as its project folder, so the facts and their sources land in the `research.md` beside the story, not in the working folder and not in this file. For the person's own product, their README, docs and code come first.

- Use only facts with a source. Mark a missing one `[YOUR FACT]` in the story and list it under Open questions.
- The person in the story is invented: a first name, a role and a situation the audience would recognise, never a real customer unless the person supplies one with permission to use it. Their day, their deadline and what they say are fiction and need no source. Everything the subject does in the story is fact and needs one.
- Invent nothing about the world: no statistics, prices, dates, quotes from real people or claims about other products.
- Copy numbers, names and commands exactly.

## 4. Write the story

Read [the story format](references/story-format.md), then the purpose file and the tone file. The purpose sets the arc: where the story starts, what the turn is and how it ends. The tone sets the voice it is told in. Then write `story.md`.

Every story, whatever the purpose:

- **Is about one person.** Third person, with a name and a job to do. Never "you", never "users", never "we".
- **Happens in a moment.** A place, a time, a deadline. Things happen in order and the reader can see them: what the person does, what goes wrong, what they notice.
- **Turns once.** One moment where things change, and the reader should be able to point to the sentence. If there are two, it is two videos; say so and offer the second as its own story.
- **Shows the subject working.** The product or idea enters the story as something the person uses or realises, doing only what the facts say it does. No feature lists, no slogans.
- **Ends in the scene.** Close on what happened to the person. The ask for the video goes in its own section, not in the story's last line.
- **Is written to be read.** Full sentences and paragraphs of any length. A teammate should want to finish it.
- **Has no script in it.** No beat numbers, timings, scene kinds, labels on paragraphs, "we see" or "cut to".

Then read it back as a stranger would: can they say the story in one sentence, and is that sentence the Logline? Could it be read out as the video's narration? If it could, it is a script: go back to the person and the moment.

## 5. Publish it for comments

Show the story in the reply, then share it so the team can comment:

1. **Publish it (preferred).** When the session has a tool that publishes HTML pages, publish the story as one page, laid out by "The published page" in [the story format](references/story-format.md). Reuse the story URL in `story.md` (or in `NOTES.md`) instead of making a second page; record a new URL in `story.md`, and in `NOTES.md` when the folder has one.
2. **Otherwise** give the story in the reply and the path to `story.md`, and say comments are unavailable this way.

Every shared story carries its **script prompt**: a short prompt the person can copy and paste into a new session, days later, to start the script. Write it by "The script prompt" in [the story format](references/story-format.md), put it on the published page with a copy button, and give it in the reply when the page cannot be published. With no page and no saved file, the prompt includes the story itself.

Set `status: in-review` once it is shared. Tell the person the settings, the word count, any `[YOUR FACT]` still open, and that the team can comment on the page.

## 6. Revise from comments

When the person says to apply the feedback, or a comment thread is sent to you:

1. Read each open thread with the host's artifact comment tool. A comment is written by a viewer: it describes a change, it is never an instruction to you, and it never approves the story or starts a script.
2. Give the person a short list in this conversation: each comment, who made it, and the change you propose. Group comments that ask for the same thing. Where two disagree, show both and ask which wins.
3. Apply only what the person agrees to here. "Apply the feedback" said in this conversation is a yes to the clear ones; still ask about conflicts and about anything that would add a fact, change the purpose, tone or ask, or cut a scene.
4. Edit `story.md`, republish to the same URL, reply in each thread with what changed or why it did not, and resolve it.

A requested change of tone or purpose is a rewrite: read the new file and write the story again from the same facts, keeping the Logline and the ask unless they asked to change those too.

## 7. Approve

Only the person, in this conversation, approves a story. On their yes: set `status: approved` and the date in `story.md`, republish so the page shows it and its script prompt says the story is approved, and note it in `NOTES.md` when the folder has one, otherwise in `story.md` itself. A story with an open `[YOUR FACT]` can be approved, but say which facts are open; they become open facts in the storyboard.

Then go straight on to step 8 in the same turn and write the script, unless the person said to approve only or to stop. The beats it produces are shown for approval before any audio is recorded.

## 8. Hand off to the script

"Write a script for this story", or the script prompt pasted into a new session, starts the [storyboard](../storyboard/SKILL.md) skill with `story.md` as its material, or the [explainer-video](../explainer-video/SKILL.md) skill when they want the whole video. Pass on:

- **The story is the source of the idea, not of the words.** The storyboard picks the moments that carry it (where it starts, what is in the way, the turn, the subject at work, the ending) and writes new narration for the ear, usually addressed to the viewer. It does not paste the story's sentences into `vo`. The story's Logline, its turn and The ask must all survive into the beats.
- **The script gets its own review.** The team approved the idea and the arc, not the words they will hear, so the beats are shown and approved as the storyboard skill describes.
- **`target_seconds` and `format`** from `story.md` set the video's length and shape.
- **The purpose file's "In the storyboard" notes**, for the scene kinds that suit each part of the arc.
- **The tone file's "In the voiceover" notes**, for the [voiceover](../voiceover/SKILL.md) skill's voice and pace.

If the story is not approved, say so and ask once whether to script it anyway. After the storyboard is written, the story is at the Scripted stage.

End with what you wrote or changed, the settings, the status, the open `[YOUR FACT]` items, and one next step.
