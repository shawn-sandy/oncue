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
target_seconds: 60
words: 148             # words in the Story section only
status: draft          # draft | in-review | approved
approved:              # date, once approved
story_url:             # the published page, once shared
---

# <Title>

## Logline
<The whole story in one sentence: who, what is in the way, what changes.>

## Viewer
<Who this is for and what they want, in one or two sentences.>

## Story
<Prose. One paragraph per movement, in the order the purpose file gives.
No headings, lists, beat numbers or timings inside this section.>

## The ask
<The one thing the viewer does next, with the exact link, command or name.>

## Facts used
- <fact as the story states it>. Source: <URL, or file path and section>

## Open questions
- [YOUR FACT] <what is missing>
```

Leave out Open questions when there are none. Keep Facts used even when it is short: reviewers check the story against it.

## Counting

`words` counts the Story section only. At about 150 words a minute:

| Target | Story words |
| --- | --- |
| 45 seconds | about 110 |
| 60 seconds | about 150 |
| 80 seconds | about 200 |
| 3 minutes | about 450 |

A story more than a tenth over its target is too long for its video: cut a movement, not adjectives.

## The published page

One self-contained page a teammate can read in a minute and comment on:

- A header with the title, then the purpose, tone, target length, word count and status as small labels. Show `approved` with its date.
- The Logline, set apart, directly under the header.
- The Story as the main column, in a comfortable reading measure, one paragraph per movement so a comment can attach to a paragraph.
- The ask, set apart after the story.
- Viewer, Facts used (with links) and Open questions below, quieter than the story. Mark each `[YOUR FACT]` so it cannot be missed.

Use the project's look when it has one (DESIGN.md, or the `brand` of an earlier Short). Keep the title of the page the same across republishes so the URL and its comments stay with the story.
