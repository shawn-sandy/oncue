# Story format

## story.md

Use the narrative template below for all shapes except `direct-promo`. For `direct-promo`, use the separate character-free template after it. Explicit video durations override the 30-second Promote default.

One file per video, beside `short.json`. The front matter is for the skills; the body is for people.

```markdown
---
title: <working title, under 60 characters>
subject: <the feature, product or idea>
purpose: inform        # inform | document | announce | promote; file in references/purposes/
tone: calm             # a file name in references/tones/
shape: problem-and-fix # a file name in references/shapes/, two joined by " + " for a blend, or "custom"
shape_notes:           # for a custom shape only: its arc, opening and ending in one or two lines
shape_reason:          # why this shape, when it was picked rather than asked for
host:                  # vlog only: none (voiceover over B-roll, default) | generated
vlog_flavour:          # vlog only: build-log | thinking-out-loud | quick-explainer | reaction | custom
explainer_hook:        # explainer only: why-it-matters | how-to | tip | question
news_kind:             # news only: real (researched, default) | fictional (made up or satire, labelled)
news_stories:          # news only: 1 for a single story, 2 or more for a roundup
news_photos:           # news only: own | generated | mix (default)
news_as_of:            # news only, when real: the date the stories were researched
series:                # for a series episode: the series name
series_guide:          # for a series episode: the guide's path from the workspace root
format: s              # s (9:16 Short) or p (16:9 video), when known
target_seconds: 60     # narrative example; for promote use 30 when unspecified (15–45 typical)
words: 310             # Story words; 250–400 for narrative shapes, shorter direct-promo brief allowed
status: draft          # draft | in-review | approved
approved:              # date, once approved
story_url:             # the published page, once shared
---

# <Title>

## Logline
<The whole story in one sentence: who, what they are after, what changes.>

## Story
<For direct-promo, a concise offer-led creative brief with hook, offer, verified benefits/proof, and one CTA; no named person required. For other shapes: prose, third person (first person only for the letter shape), 250 to 400 words. A named person (or the two a
shape calls for) in a place and a time, built the way the shape file
gives. No headings, lists, labels, beat numbers or timings inside this
section. For the letter shape, the Story is the letter itself: the
writer's first person, addressed to another character by name, with a
greeting and a sign-off, never to the video's audience. For the vlog
shape, the Story is the creator's own first-person account: a hook,
the beats chosen from the shape's pool, and a sign-off. For the
explainer shape, the Story is plain third-person prose about one idea:
a hook (why it matters, how to, a tip or a question), the pieces
chosen from the shape's pool, and a takeaway sentence. No main
character is needed; a person may appear only inside the example.
For the news shape, the Story is plain third-person reporting prose:
a headline, each story told with the pieces chosen from the shape's
pool, and a sign-off. One story or a roundup; real people appear only
as the news names them.>

## Who it's for
<The audience of the video, and why this person's moment is theirs too,
in one or two sentences. When a fictional person is used, say so. Direct promo and explainer need no character, and news needs none either.>

## The ask
<The one thing the video asks its viewer to do, with the exact link,
command or name. It is not part of the story.>

## Script prompt
<The prompt to start the script, written by "The script prompt" below, in a text fence.
Rewrite it whenever the title, status, shape, tone, purpose or length changes.>

## Visual notes
<Written by "Visual notes" below: the art style line, then one item per key moment.>

## Social post
<A general post for social media that describes what the video is about: one short paragraph, condensed from the Story. Plain words, no beat numbers, timings or labels. No link (The ask holds it) and no hashtags. It claims nothing the Story does not.>

## Facts used
- <fact as the story states it>. Source: <URL, or file path and section>
  (news: also the source's date, as "Source: <outlet>, <date>, <URL>")

## Open questions
- [YOUR FACT] <what is missing>
```

### Direct promo story.md template

Use this instead of the narrative template when `shape: direct-promo`. The Story is a short creative brief, not narration, and requires no character, fictional scene, or 250-word minimum.

```markdown
---
title: <working title>
subject: <offer or opportunity>
purpose: promote       # example; preserve an explicitly requested purpose
tone: calm             # example; use the requested tone
shape: direct-promo
shape_reason: <why offer-first fits, when selected>
format: s              # example; use the requested/project format
target_seconds: 30     # default only; explicit/project duration wins
words: <word count of Story section>
status: draft
approved:
story_url:
---

# <Title>

## Logline
<One sentence stating the sourced offer; add an audience benefit only when supplied facts establish it. Do not infer ease, speed, convenience, risk or the registration workflow from a URL or a price.>

## Story
<Readable brief describing the opening hook, the offer, sourced benefits, optional verified proof, and the intended action. No invented character or testimonial. Do not write final voiceover or storyboard beats.>

## Who it's for
<The target audience and why the offer is relevant; no fictional person required.>

## The ask
<One concrete CTA with an accurate destination.>

## Script prompt
<The prompt to start the script, written by "The script prompt" below, in a text fence.>

## Visual notes
<Written by "Visual notes" below. No character: show the offer, the product and the action.>

## Facts used
- <Claim and its source>

## Open questions
- [YOUR FACT] <missing proof, link, or claim>
```

Keep the story in review until explicit approval; do not script or storyboard an unapproved promo.

Leave out Open questions when there are none. Keep Facts used even when it is short: reviewers check the story against it.

## Visual notes

The look the story hands forward: suggestions the storyboard and illustrate skills start from, written as text only. Nothing is generated for them.

```markdown
## Visual notes
Art style: <the series guide's or the project's brand.art, in its words | the person's words | not set>
Story hash: <the hash page.mjs visuals prints for the Story these notes were written for>
Series: <series name> (<guide path>)   # only for a series episode

- **<The moment, in a few words>**: kind `picture`, source generated. Prompt: <one or two sentences: what the frame shows, its subject, setting and framing>.
- **<A software moment>**: kind `image`, source own. Capture: <the screen and the state to screenshot>.
- **<A list or a comparison>**: kind `steps`, source none.
```

- One item per key moment, in the story's order, usually four to eight. A moment is something a viewer would see: a place, an action, a screen, the central change, the ending.
- `kind` is a scene kind from the storyboard's spec reference (Scene kinds). Prefer `picture` for the story's people and moments, `image` for the person's screenshots and photos, and a fixed kind (`card`, `steps`, `code` and so on) where text says it better.
- `source` is `own`, `generated` or `none`. Every `generated` picture has a Prompt; every `own` picture has a Capture line saying what to shoot or screenshot.
- Prompts follow the art style line, describe a clean, modern frame, never a cartoon, and never ask for words inside the picture. A generated picture shows people, places, objects and moments, never a screen's contents, a real person or a logo (the visuals skill's Truth rules): a product's screen is an `own` screenshot, and a real person in the news only the person's own photo.
- `Story hash:` ties the notes to the Story they were written for. `node <skills>/story/scripts/page.mjs visuals <story folder>` prints the current hash and exits 0 when the notes match, 4 when the Story changed after them (stale), and 3 when there are no notes. Notes without a hash, written before it existed, count as current. When the Story changes, refresh the notes and write the new hash; the page shows stale notes as out of date.
- The follow-up's answers are written here, replacing the defaults they settle. Nothing in Visual notes changes the Story or the status.

## Counting

`words` counts the Story section only. Direct-promo is exempt from the 250-word minimum and may use a concise creative brief. Other shapes: under 250 there is rarely room for a person, a moment and a change; over 400 a teammate stops reading. The video's length does not change this: a 45-second Short and a three-minute video both start from a story this size, and the storyboard decides how much of it the video shows.

## The published page

One self-contained page a teammate can read in a minute and comment on. Build it with `node <skills>/story/scripts/page.mjs story <story folder>`: it fills [the page template](story-page.html) from `story.md` and keeps its CSS, layout and script unchanged, so every story, and every other private page OnCue makes for a video, looks the same. A section missing from `story.md` shows "Not recorded". The template lays out:

- A header with the title, then the shape, purpose, tone, the video's target length, the word count and status as small labels. Show `approved` with its date.
- The Logline, set apart, directly under the header.
- The Story as the main column, set as a piece of reading: a comfortable measure, generous type, plain paragraphs. No labels beside or above the paragraphs.
- The ask, set apart after the story.
- The script prompt after the ask, from the `## Script prompt` section, in its own block with a "Copy prompt" button, as below. A `story.md` without that section, written before it existed, gets the prompt built from its front matter by the same recipe.
- Visual notes, when the story has them, as a list after the script prompt: each moment with its kind, source and prompt.
- Who it's for, Facts used (with links) and Open questions below, quieter than the story. Mark each `[YOUR FACT]` so it cannot be missed.

Keep the title of the page the same across republishes so the URL and its comments stay with the story.

## The script prompt

People rarely script a story the moment it is approved. The page carries a prompt they can copy and paste into a new session, which has none of this conversation, so the prompt has to stand alone:

```text
Write a script for the OnCue story "<title>".

Story page: <story_url>
Story file: <path to story.md from the workspace root>, if it is there
Story status: <approved on <date> | still in review: ask me before scripting it>

Use the OnCue storyboard skill with the story as its source, and the story's Visual notes as suggested scene kinds and image prompts. Keep the logline, <the central change for narrative shapes | the offer, sourced benefits and optional verified proof for direct-promo>, and the single ask, and follow the story's shape (<shape>). Write new narration for the ear; do not paste the story's sentences. Make it a <target_seconds>-second <vertical Short (1080x1920) | widescreen video (1920x1080)>, tone <tone>, purpose <purpose>. Show me the beats before recording any audio.
```

- For promotional stories (purpose promote or either promo shape), the status line must say "still in review: approve this story before scripting" until explicit approval; never suggest bypassing approval.
- For a series episode, add a line after the Story status: "Series: <series name>, guide <series_guide>: follow it."
- Fill every field from `story.md`. For a custom shape, put its `shape_notes` in place of the file name. Leave out the Story file line when the story was never saved to a file, and the Story page line when it was never published.
- When there is neither a page nor a file, the prompt has to carry the story itself, or a new session has nothing to script. Add the Logline, the whole Story and The ask to the end of the prompt, under a line that says "The story:", exactly as approved. When the story has Visual notes, add them after it, under a line that says "Visual notes:", exactly as written.
- The Story status line is part of the copied text, so a new session knows whether to ask before scripting. Above the prompt, also say in one line whether the story is approved; while it is in review, do not hide the prompt.
- The button copies the prompt's exact text with `navigator.clipboard.writeText` inside its click handler. When that is refused, select the prompt's text and say so, so it can be copied by hand. Say "Prompt copied." only when the copy succeeded.
- Republish after any change to the title, the status, the shape, the tone, the purpose or the length, so the prompt never describes an older story.
