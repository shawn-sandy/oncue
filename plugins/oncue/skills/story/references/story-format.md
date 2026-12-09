# Story format

## story.md

One file per video, beside `short.json`. The front matter is for the skills; the body is for people.

```markdown
---
title: <working title, under 60 characters>
subject: <the feature, product or idea>
purpose: inform        # a file name in references/purposes/
tone: calm             # a file name in references/tones/
format: s              # s (9:16 Short) or p (16:9 video), when known
target_seconds: 60     # the video's length, for the storyboard; it does not size the story
words: 310             # words in the Story section only, 250 to 400
status: draft          # draft | in-review | approved
approved:              # date, once approved
story_url:             # the published page, once shared
---

# <Title>

## Logline
<The whole story in one sentence: who, what is in the way, what changes.>

## Story
<Prose, third person, 250 to 400 words. One named person in one moment,
following the arc the purpose file gives. No headings, lists, labels,
beat numbers or timings inside this section.>

## Who it's for
<The audience of the video, and why this person's moment is theirs too,
in one or two sentences. The person in the story is invented; say so.>

## The ask
<The one thing the video asks its viewer to do, with the exact link,
command or name. It is not part of the story.>

## Facts used
- <fact as the story states it>. Source: <URL, or file path and section>

## Open questions
- [YOUR FACT] <what is missing>
```

Leave out Open questions when there are none. Keep Facts used even when it is short: reviewers check the story against it.

## Counting

`words` counts the Story section only. Under 250 there is rarely room for a person, a moment and a turn; over 400 a teammate stops reading. The video's length does not change this: a 45-second Short and a three-minute video both start from a story this size, and the storyboard decides how much of it the video shows.

## The published page

One self-contained page a teammate can read in a minute and comment on:

- A header with the title, then the purpose, tone, the video's target length, the word count and status as small labels. Show `approved` with its date.
- The Logline, set apart, directly under the header.
- The Story as the main column, set as a piece of reading: a comfortable measure, generous type, plain paragraphs. No labels beside or above the paragraphs.
- The ask, set apart after the story.
- Who it's for, Facts used (with links) and Open questions below, quieter than the story. Mark each `[YOUR FACT]` so it cannot be missed.

Use the project's look when it has one (DESIGN.md, or the `brand` of an earlier Short). Keep the title of the page the same across republishes so the URL and its comments stay with the story.
