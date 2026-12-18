---
name: record
description: Build the production record for an OnCue video, a vertical Short or a 16:9 YouTube video - one page with the original request, the story, every beat with its time, the voiceover, the sound effects, the background music and its credit line, and the notes, published as a page or written as Markdown. Reads only the files beside short.json and shows anything missing as "Not recorded". Use when the user asks for a production record, production log, credits sheet, video spec sheet or "a record of how this video was made", or after the final render.
compatibility: 'Node.js 22+. ffprobe (optional) adds the voiceover and render lengths. An HTML publishing tool (optional) to publish the page; without one it writes Markdown. No engine or browser needed.'
argument-hint: '[video folder]'
---

# Record

One page that answers "how was this video made?": what was asked, the story, each beat and its time, the voice, the sound effects, the music and who to credit. It is built from files already in the video's folder; nothing is guessed, and anything absent shows as "Not recorded".

## 1. Save the request

The page can only show the request if it was saved. Write what the person typed to start the video, as typed, to `prompt.md` beside `short.json`, with the date, the choices made in the brief, and any later direction ("music is too loud"). If it is not saved and you cannot recover the person's words from this conversation, say so and leave `prompt.md` out; the page will say "Not recorded". Never reconstruct a request from the finished video.

## 2. Build the page

Run after the final render, so the lengths, takes and times are the finished ones:

```bash
node <skills>/record/scripts/record.mjs <video folder> [--format html|md] [--out <file>]
```

It writes the page to `<video folder>/build/production.html`, built from the OnCue page template every private page uses (`../story/references/story-page.html`), and the same record as Markdown to `production.md` beside `short.json`, then prints the page's path. With `--format md` it writes only `production.md`.

| Section | Read from |
| --- | --- |
| Record, Beats | `short.json`; times from `build/timeline.json` |
| Prompt | `prompt.md` |
| Story | `story.md` (logline, the ask, facts used) |
| Voiceover | the `Voice and model:` line of `NOTES.md`; length from `voiceover.mp3`, word count from `words.json` |
| Sound effects | `foley.json`; take counts from `build/foley-takes.json` |
| Music, Credits | `music.json` (its `credit` line) |
| Notes | `NOTES.md` |
| Render length | `short.mp4` |

| Exit | Meaning |
| --- | --- |
| 0 | Written |
| 1 | No `short.json` in the folder, or a JSON file is malformed (the message names the file) |
| 2 | Wrong arguments; prints usage |

A render with no `build/timeline.json` shows dashes for times; run `stills` or `video` first if the person wants them. Without `ffprobe` the lengths show "Not recorded".

## 3. Publish it, or fall back to Markdown

1. **Publish the page (preferred).** When the session has a tool that publishes HTML pages, build the HTML and publish `build/production.html` as the page. It starts private to the person; do not share it further. Reuse the production record URL already in `NOTES.md` so a rebuild updates the same page, and record a new URL there on a `Production record:` line.
2. **No publishing tool, or the publish fails: use the Markdown.** `production.md` beside `short.json` is already written; tell the person the page was not published and why, and give them that file. Keep its path on the `Production record:` line of `NOTES.md` instead of a URL.

Say which one happened. The page can hold the person's original request, so never publish it anywhere but their own private page.

## 4. Check it

Read the sections against the folder. For the HTML page, a published page is the quickest look; otherwise serve it over local HTTP (the preview skill, `../preview/SKILL.md`, shows how; `file://` is often blocked). A "Not recorded" for a file that exists is a bug to report, not to hide.

## What this skill does not do

- It does not write or change `short.json`, the story, the voiceover or the render.
- It does not invent a missing request, credit or length.
- It is not a changelog: it records the finished video, not each edit.
