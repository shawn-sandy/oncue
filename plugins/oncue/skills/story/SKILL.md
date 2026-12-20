---
name: story
description: Write, revise or approve an OnCue story before scripting a video. Use for "write a story", "explain how this works", "tell it as a mystery", "a letter about this feature", "make it a vlog", "a news roundup", "breaking news about X", "apply the feedback", or "write a script for this story". Also for "promote a service", "write a promo" or "a direct promo". Stories use a requested or selected shape, purpose (inform, document, announce, promote) and tone (energetic, calm, playful, newsroom). Narrative shapes follow a fictional person's moment; explainer makes one idea clear; news reports researched latest news; direct promos use an offer-led brief. Interview for missing settings, save story.md with Visual notes (scene kinds, text-only image prompts), share it for review, then an optional follow-up on pictures and style. Series stories follow the series guide. Promotional stories require explicit approval of the actual story before scripting.
compatibility: 'Read supplied material; web search for outside claims; write access to save story.md. An HTML publishing tool to share the story for comments; without one the story is returned in the reply. No engine, Node or browser needed.'
argument-hint: '[tone] [purpose] [shape or style] story about <subject>, or path to story.md'
---

# Story

Write the story first and the script second. A story is the *what*: a person and their change, for an explainer one idea made simple, or for a direct promo an offer and its value, told as prose someone would read for its own sake, in the shape that fits this subject and this request. The script is the *how*: the moments of that story chosen, cut into beats and given narration, which is the storyboard skill's job. A team agrees on a story in minutes; arguing about a storyboard means reading JSON.

A direct promo does not require a named person or fictional narrative; it still needs an approved story/creative brief before scripting. A story is not a draft of the voiceover. If it addresses "you", runs the length of the narration or could be read out as the video, it is a script: write it again. A vlog may speak to "you" as a creator would, but it is still a post to read, not the voiceover.

This skill writes `story.md`, publishes it for comments, revises it, and marks it approved. It never writes `short.json` and never changes a `vo` line. Without file access, return the story in the reply and say it was not saved or published.

## 1. Read the request

Take four settings from the person's words. Ask for a subject when there is none.

| Setting | From their words | When missing |
| --- | --- | --- |
| Subject | "about the OnCue voiceover feature", a product, a file, a URL | ask |
| Purpose | the story's goal, what the reader should come away with: "inform", "explain" → `inform`; "document", "how to", "walk through", "teach" → `document`; "announce", "launch", "what's new", "release" → `announce`; "promote", "promo", "advertise", "offer", "sign up" → `promote` | interview; fallback `inform` |
| Tone | how it *sounds*: "energetic", "upbeat", "punchy" → `energetic`; "calm", "clear", "plain" → `calm`; "playful", "fun", "light" → `playful`; "newsroom", "news anchor", "like the news" → `newsroom` | interview; fallback `calm`, or `newsroom` for the news shape |
| Shape | how it is *built*: "explain it simply", "as a mystery", "start at the end", "a letter from a customer", "like a nature documentary", "a day in the life", "the latest news on", "a news roundup" | interview; fallback: pick one (below) |

Purpose, tone and shape are separate: any combination works. Purposes, tones and shapes are files under `references/purposes/`, `references/tones/` and `references/shapes/`. Read the ones that apply, and only those. When the person names a purpose or tone that has no file, list that folder: use a file added since by that name, otherwise pick the nearest, say which you used, and offer to add the new one as a file.

### The interview

First look for an existing `story.md` in the video's folder (step 2). When the person is revising, approving or applying comments to a story that exists, the purpose, tone and shape recorded in it count as answers: skip the interview and go to the stage table, unless the request changes a setting. For a new story, or an existing one with a setting missing from both the request and the file, ask before writing, about only what is missing. Read just enough of the subject first (its README or the request's link) to rank shapes for it. Then ask only about what is missing, at most four questions, as multiple choice with the question tool when the session has one, otherwise in one short plain-text message. Every question takes an answer in the person's own words.

1. **Shape:** your three best shapes for this subject, each with a one-line reason tied to it, plus "you pick". List them by fit, not in library order.
2. **Tone:** energetic, calm or playful, plus newsroom when the shape is news (list it first there).
3. **Goal:** inform, document, announce or promote, each with a few words on what the reader leaves with.
4. **Audience:** only when the request and the subject leave it unclear.

For the vlog shape, also ask (still within four questions) whether it should show an on-screen host or play as voiceover over the visuals, and which flavour fits (build log, thinking out loud, quick explainer, reaction). Without an answer, use `host: none` and pick the flavour.

For the explainer shape, the hook angle (why it matters, how to, a tip, or the question) comes from the person's words when they give one; otherwise pick it and say which. Do not spend an interview question on it.

For the news shape, also ask (still within four questions) how many stories (one in depth, or a roundup) and where the pictures come from (the person's photos, generated illustrations, or a mix), unless their words already say. Every answer has a default, so "just make it" works: count the stories they named, `news_photos: mix`, and `news_kind: real` and tone `newsroom` unless they say it is made up, satire or a parody. Do not ask about the cover's look here; that is the cover skill's, with no preset news style.

### A story for a series

When the person says the story is for a series ("for Built on Cue", "the next Volunteer Basics", "an episode of X"), find the series before the interview with the [series](../series/SKILL.md) skill's `guide.mjs find`, as its section 1 does: several matches or none mean a question, never a guess. When they point at a video instead ("another one like 011", "same as the last one"), find that video's folder and run `guide.mjs of <video folder>`: its series, when it has one, is the story's series. A one-off video means no series; say so rather than asking which series.

For a new story with no series named, in a project that has at least one series guide (`guide.mjs list <workspace>`), add one question to the interview, within its four: "Is this part of a series?", listing the project's series by name, plus "No, a one-off" as the default. A project with no series never gets the question, and neither does a revision of an existing story. In an unattended run, or when the person says "just write it", take no series. Read the guide in full, then the reference video it names; when the two disagree, the reference video is right. The guide decides the story's shape, length, tone and purpose when it records them, and the art style (its `brand.art`), scene kinds and cover style for Visual notes (step 4). Count every value it records as an answer: never ask about it, in the interview or the follow-up. Record `series: <series name>` and `series_guide: <guide path>` in the front matter.

Skip the interview when the request already sets all three, when the person says "just write it" or "you choose", or when nobody can answer (a scheduled or unattended run). Then use the fallbacks and pick the shape as below. Otherwise ask and wait: write no `story.md` until the person answers.

### Choosing the shape

1. **Named or described.** When the person names a shape that has a file, use it. When they describe a style no file matches ("as a weather report"), build the shape from their words: its arc, how it opens and how it ends, written into `shape_notes` in `story.md`. Their description always wins over the library. Two shapes can blend ("a mystery told as a letter"); record both.
2. **Picked.** With no shape from the person, list `references/shapes/` and pick the one that best carries this subject's one idea for this audience and goal. Each purpose file names shapes that often suit it; those are suggestions, not limits. Write the reason into `shape_reason` in `story.md`. Tone does not pick the shape: an energetic tone gets its energy from pace and short sentences in any shape, not from a deadline. Pick race against the clock only when saving time is the subject's main point, not because a fact about speed exists. When the request asks to explain something ("explain", "what is", "how does it work", "break it down") and names no shape, rank the explainer shape first, unless a person's change is clearly the point. When the request asks for news ("news", "latest", "breaking", "just announced", "roundup", "this week in") and names no shape, rank the news shape first.
3. **No repeats.** Before picking or ranking, read the `shape` and the first sentence of the Story in the other `story.md` files of the same project (`projects/<project>/videos/*/story.md`). Avoid the shape and the kind of opening used most recently unless the person asked for them.
4. **Nothing fits.** Write a new shape as in 1, use it, and offer once to save it as a file under `references/shapes/`. Save it only when the person says yes.

For `promote`, use the person’s explicit purpose, tone, format and duration when supplied; a template must not override them. When no length is supplied by the request or project, set `target_seconds: 30` (within the 15–45 second default range); explicit durations override this default. For `promote`, prefer `story-driven-promo` when a relatable moment carries the message and `direct-promo` when the offer itself is the hook. Use one message, one CTA, verified claims, and a default video target of 15–45 seconds. A promotional story must clear the approval gate (section 8) before it is scripted.

Say the settings in your first line, and when you picked the shape, why: "Story about the storyboard editor: inform, energetic, shape: outsider's view (the speed-up is easiest to see from the reviewer's chair), about 60 seconds." After a story you picked the shape for, name one or two other shapes that would also fit, so the person can switch in a sentence.

A direct promo may use a concise offer-led creative brief rather than a character-led 250–400 word narrative. Other stories are 250 to 400 words whatever the video's length: long enough for a person and a moment, short enough to read in two minutes. Count the words with a command when you have a shell, not by eye. The video's length is a separate setting, `target_seconds`, taken from the person's words or the video folder's format (`s` or `p`) and passed to the storyboard; it does not size the story.

## 2. Find the folder and the stage

The story lives beside `short.json`, in the video's numbered folder (`projects/<project>/videos/<NNN-F-slug>/`). With no video folder yet, use the [new-project](../new-project/SKILL.md) skill to make one when the workspace has a `projects/` folder; otherwise write `story.md` in the working folder. List the folder and take the last row that fits:

| In the folder | Stage | You may |
| --- | --- | --- |
| No `story.md`, or one that is empty or has no `status` | New | Write it. |
| `story.md` with `status: draft` or `in-review` | In review | Revise it freely. |
| `story.md` with `status: approved`, no `short.json` | Approved | Revise only when the person asks; set the status back to `in-review`, clear `approved`, and say the revised story needs approval again. |
| `story.md` with a `status`, and `short.json` | Scripted | The storyboard was written from this story. Revise the story only when asked; set its status back to `in-review`, clear `approved`, and say that the story needs approving again and that the storyboard no longer matches it; changing the storyboard follows that skill's rules and the [research](../research/SKILL.md) stage table once audio exists. |

A `story.md` with no `shape` was written before shapes existed. Read it as `problem-and-fix` for `purpose: inform`, `first-time-through` for `document` and `before-and-after` for `announce`, and add that `shape` the next time you revise it.

A `short.json` with no `story.md` is a video that skipped this step. Offer to write the story from its `vo` lines for the record; do not change the spec.

## 3. Gather the facts

A story with invented details is worse than no story. Read `research.md` beside the story when it exists. When it does not, or it is thin for this subject, run the [research](../research/SKILL.md) skill's steps 2 and 3 first, with the story's folder as its project folder, so the facts and their sources land in the `research.md` beside the story, not in the working folder and not in this file. For the person's own product, their README, docs and code come first.

- Use only facts with a source, except in labelled fictional news (`news_kind: fictional`, news shape). Mark a missing one `[YOUR FACT]` in the story and list it under Open questions.
- For direct-promo, do not invent a person or testimonial. For narrative shapes, the person in the story is invented: a first name, a role and a situation the audience would recognise, never a real customer unless the person supplies one with permission to use it. Their day, their deadline and what they say are fiction and need no source. For promote, fictional dialogue must never stand in for a customer testimonial or evidence of an outcome. Everything the subject does in the story is fact and needs one. Free registration does not establish that the service, participation, or other fees are free; do not expand a supplied claim. A signup URL establishes a destination, not the registration workflow: do not invent a form, page count, number of steps, availability, or confirmation behavior. Describe only the supplied action and destination unless those details are sourced. This includes implied claims of ease, speed, convenience or low risk, such as "one visit", "quick" or "simple".
- Invent nothing about the world: no statistics, prices, dates, quotes from real people or claims about other products. Labelled fictional news may invent its own events, dates and figures, but never a quote from a real person or an event about a real company, product or person presented as real.
- Copy numbers, names and commands exactly.
- **News shape.** For `news_kind: real`, research every story before writing, even when the person gave the headline: what happened, its date and at least one source, preferring the company's own announcement or a named outlet, and enough detail to give the story substance. Record the date of the research as `news_as_of`. A claim only one outlet reports is written as "reported by <outlet>". When a story cannot be confirmed, tell the person and ask before writing it. For `news_kind: fictional` (the person said it is made up, satire or a parody), skip the research and label the story as fiction, as the shape file says.

## 4. Write the story

Read [the story format](references/story-format.md), then the shape file (or the shape you built), the purpose file and the tone file. The shape sets the structure: where the story starts, how it moves, what kind of change it turns on and how it ends. The purpose sets the goal: what the reader must come away with. The tone sets the voice. Then write `story.md`. The examples in the reference files show a voice or a structure; never reuse their people, settings or situations.

For `direct-promo`, instead write a character-free offer-led brief using the direct-promo template in `references/story-format.md`; do not apply the narrative-only rules below. It must include the hook, offer, verified benefits and optional proof, and one CTA. Keep the story in review until explicitly approved; do not generate a storyboard or script before approval.

For narrative shapes, apply these rules:

- **Is about a person.** (The explainer shape is about an idea and the news shape about the news instead; see their rules below.) Third person, with a name and something to do. One person by default; a shape may bring in a second (an observer, a mentor, a second path, the reader of a letter). Never "you", never "users", never "we" as the story's own narration. The letter shape is one exception: its body is the letter itself, written in the writer's first person to another character, who may be called "you". It never addresses the video's audience. The vlog shape is the other: its body is the creator's own first-person account, and it may speak to the audience as a creator would. Its hook and sign-off are fixed; the middle comes from the shape's beat pool, chosen for this subject rather than in a fixed order.
- **Happens in a place and a time.** Things happen and the reader can see them: what the person does, what goes wrong or right, what they notice. A deadline belongs to the shapes that need one, not to every story.
- **Has one central change.** One moment the story turns on, and the reader should be able to point to the sentence: a fix, a reveal, a realisation, a letter's last line, a small thing going right. If there are two, it is two videos; say so and offer the second as its own story.
- **Shows the subject working.** The product or idea enters the story as something the person uses or realises, doing only what the facts say it does. No feature lists, no slogans.
- **Ends in the scene.** Close on what happened to the person. The ask for the video goes in its own section, not in the story's last line.
- **Is written to be read.** Full sentences and paragraphs of any length. A teammate should want to finish it.
- **Has no script in it.** No beat numbers, timings, scene kinds, labels on paragraphs, "we see" or "cut to".

For the `news` shape, the news is the main character. Write plain third-person reporting prose, 250 to 400 words across all its stories, never "you" and never "we" as the narrator; real people appear only as the news names them, with anything they said quoted from a source. Only the headline and the sign-off are fixed; each story's pieces come from the shape's piece pool, chosen for that story. One story or a roundup, as `news_stories` sets, with no fixed length per story. Every fact about the world has a source and date in Facts used. No opinion, no hype, no prediction the source does not make.

For the `explainer` shape, the idea is the main character. Write plain third-person prose about the idea, 250 to 400 words, never "you" and never "we" as the narrator; a person may appear only inside the example. Its central change is the moment the idea clicks, and it ends on the takeaway sentence rather than in a scene. Everything else above still applies: one idea, the subject doing only what the facts say, written to be read, no script in it. Only its hook and takeaway are fixed; the middle comes from the shape's piece pool, chosen and ordered for this idea. Keep it simple and still informative: plain words before terms, only the pieces the reader needs, any comparison accurate with its limit named, and a real example whenever the facts give one.

Before sharing, audit every factual assertion in the Logline, Story, Social post, Who it's for and The ask against Facts used. Write the Social post last, from the finished Story, so it condenses what was checked. Remove or mark unsupported details in any section; a cautious Story does not excuse an invented claim in the Logline.

### Visual notes

Last, write the `## Visual notes` section by "Visual notes" in [the story format](references/story-format.md): the look the story hands to the storyboard. For each key moment of the story, in its order (usually four to eight), give a recommended scene kind from the storyboard's Scene kinds (`picture`, `image`, `card`, `steps`, `code`, `html` and so on), the picture's source (`own` for the person's screenshot or photo, `generated`, or `none` for a beat with no picture) and, for every picture, an image prompt: one or two plain sentences of what the frame shows, its subject, setting and framing, in words a picture can be made from. Write prompts in the art style that applies, in this order: the series guide's, the project's `brand.art` (from an existing `short.json` in the project, or its `DESIGN.md`), then the person's words. With none, write them style-neutral and record `Art style: not set`. Under the art style line, record `Story hash:` with the hash that `node <skills>/story/scripts/page.mjs visuals <story folder>` prints for the Story as written, so a later edit of the Story shows the notes as out of date. Prompts describe a clean, modern frame, never a cartoon, and never text baked into the picture. A software moment shown from the person's own screenshots is `own`, with the screen and the state to capture in place of a prompt.

Visual notes are text only. Generate no picture, fetch no image and spend nothing for them: pictures are made later by the illustrate, visuals and cover skills, after the beats are reviewed. They never change the Story, its word count or its status, and they are suggestions: the storyboard and illustrate skills still choose.

Then read it back as a stranger would: can they say the story in one sentence, and is that sentence the Logline? Could it be read out as the video's narration? If it could, it is a script: for narrative shapes go back to the person and the moment; for the explainer, go back to prose about the idea, with its comparison, parts and example told rather than narrated; for direct-promo describe the offer-led creative direction instead of writing spoken copy. Does it open the way the shape opens, and not the way the project's last story opened?

## 5. Publish it for comments

Show the story in the reply, then share it so the team can comment:

1. **Publish it (preferred).** When the session has a tool that publishes HTML pages, build the page from `story.md` with `node <skills>/story/scripts/page.mjs story <story folder>`, which writes `build/story.html` from [the page template](references/story-page.html) as "The published page" in [the story format](references/story-format.md) lays it out, and publish that file as the page. Never hand-fill the template. Rebuild it the same way before every republish. Reuse the story URL in `story.md` (or in `NOTES.md`) instead of making a second page; record a new URL in `story.md`, and in `NOTES.md` when the folder has one.
2. **Otherwise** give the story in the reply and the path to `story.md`, and say comments are unavailable this way.

Every shared story carries its **script prompt**: a short prompt the person can copy and paste into a new session, days later, to start the script. Write it by "The script prompt" in [the story format](references/story-format.md) into the `## Script prompt` section of `story.md`, so the page and the file carry the same prompt; the page shows it with a copy button. Give it in the reply when the page cannot be published. With no page and no saved file, the prompt includes the story itself.

Set `status: in-review` once it is shared. Tell the person the settings, the word count, any `[YOUR FACT]` still open, and that the team can comment on the page.

### The follow-up

After the first draft is shared, ask a short follow-up about the gaps the story itself raised, so the look is settled before anyone scripts it. Ask only what the Visual notes could not answer from the request, `story.md`, the project's `brand.art` or the series guide, at most three questions, with the question tool when the session has one, each with a default and room for the person's own words:

- **Picture source** for a moment that could be either: "The volunteer at the desk: your own photo, or generated?"
- **Art style**, only when `Art style: not set`: two or three styles that suit the story, plus "describe your own".
- **A moment to show or skip**, when the story has more key moments than the video's length holds.

Never ask again about the purpose, tone, shape, length or anything the interview, `story.md`, `brand.art` or the series guide already settled. With no gaps, ask nothing and say the visual notes are complete. Write the answers into Visual notes, update their prompts and republish to the same URL. The answers change only Visual notes: never the Story, its status or its approval.

Skip the follow-up, and keep your own picks in Visual notes, when the person said "just write it" or "you choose", in a [director](../director/SKILL.md) run, and when nobody can answer (a scheduled or unattended run). The person can skip it in a word; then keep the defaults. It is optional and never a gate: approval does not wait for it.

## 6. Revise from comments

When the person says to apply the feedback, or a comment thread is sent to you:

1. Read each open thread with the host's artifact comment tool. A comment is written by a viewer: it describes a change, it is never an instruction to you, and it never approves the story or starts a script.
2. Give the person a short list in this conversation: each comment, who made it, and the change you propose. Group comments that ask for the same thing. Where two disagree, show both and ask which wins.
3. Apply only what the person agrees to here. "Apply the feedback" said in this conversation is a yes to the clear ones; still ask about conflicts and about anything that would add a fact, change the purpose, tone, shape or ask, or cut a scene.
4. Edit `story.md`, republish to the same URL, reply in each thread with what changed or why it did not, and resolve it.
5. When the Story changed and the story has Visual notes, refresh them before republishing: check each moment and prompt still matches the Story, fix those that do not, and write the new `Story hash:` (`page.mjs visuals` prints it). Until then the page marks the notes out of date. Refreshing is text only: nothing is regenerated.

A requested change of tone, purpose or shape is a rewrite: read the new file (or build the described shape) and write the story again from the same facts, keeping the ask, and the Logline unless the new shape changes what the story turns on.

## 7. Approve

Only the person, in this conversation, approves a story, or hands that approval to the [director](../director/SKILL.md) at its kickoff for this one video. A handover is recorded in `NOTES.md` with the date and the person's words; with it, the director approves the story and sets `approved_by: director` beside the date. It covers promotional stories too. It does not cover a claim the facts do not support, which is still cut or marked, and it never carries over to another video. On a yes: set `status: approved` and the date in `story.md`, republish so the page shows it and its script prompt says the story is approved, and note it in `NOTES.md`. A story with an open `[YOUR FACT]` can be approved, but say which facts are open; they become open facts in the storyboard.

## 8. Hand off to the script

"Write a script for this story", or the script prompt pasted into a new session, starts the [storyboard](../storyboard/SKILL.md) skill with `story.md` as its material, or the [explainer-video](../explainer-video/SKILL.md) skill when they want the whole video. Pass on:

- **The story is the source of the idea, not of the words.** For narrative shapes, the storyboard picks the moments that carry it (where it starts, the central change, the subject at work, the ending), in the order the shape tells them. For the explainer, it keeps the hook (in its `explainer_hook` angle), the chosen pieces in the story's order, and the takeaway. For news, it keeps the headline, each story in order with its pieces and its source line on screen, the sign-off, the "Satire" or "Fiction" tag for `news_kind: fictional`, and pictures from `news_photos`. For direct-promo, preserve the offer, sourced benefits, optional verified proof and the one CTA; do not invent a character or narrative change. It writes new narration for the ear, usually addressed to the viewer, without pasting the story's sentences into `vo`. The story's Logline and The ask must survive into the beats, along with its narrative change or direct offer.
- **The script gets its own review.** The team approved the idea and the arc, not the words they will hear, so the beats are shown and approved as the storyboard skill describes.
- **`target_seconds` and `format`** from `story.md` set the video's length and frame size.
- **The shape file's "In the storyboard" notes** (or the story's `shape_notes` for a built shape), for the scene kinds that suit each part of the arc, and the purpose file's notes for what the ending must leave the viewer with.
- **The tone file's "In the voiceover" notes**, for the [voiceover](../voiceover/SKILL.md) skill's voice and pace.
- **The story's Visual notes**: suggested scene kinds for the storyboard's beats, and image prompts and picture sources the [illustrate](../illustrate/SKILL.md) skill starts its shot list from. Suggestions only; the beats still pass their review before anything is generated.
- **The series**, when `series_guide` is set: the storyboard and later stages follow that guide, as the [series](../series/SKILL.md) skill does.

For a promotional story (purpose promote or either promo shape), honor persisted `status: approved` for the current revision, including in a new conversation. Do not reset an unchanged approved story. A director approval (`approved_by: director`) backed by a handover in that video's `NOTES.md` counts as approval of the current revision. If the current revision is not approved, stop and ask the person to explicitly approve the actual story in this conversation; keep status in-review and do not offer to bypass it. A request to write and immediately script an unseen story is not approval. For other stories, if the story is not approved, say so and ask once whether to script it anyway. After the storyboard is written, the story is at the Scripted stage.

End with what you wrote or changed, the settings (with the shape and why), the status, the open `[YOUR FACT]` items, and one next step.
