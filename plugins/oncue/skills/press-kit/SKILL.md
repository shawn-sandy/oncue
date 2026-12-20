---
name: press-kit
description: Build the press kit for a finished OnCue video, a vertical Short or a 16:9 YouTube video - one public-facing page and a download bundle with the title, logline, a synopsis, the watch links, the covers (16:9 always, and 9:16 for a Short), a few stills, a ready social post and the credits. Reuses what the story, cover, preview and music skills made; generates nothing and spends no credits. Use when the user asks for a press kit, an EPK, a promo kit, a media kit or "something to promote 012". The internal production log is the record skill.
compatibility: 'Node.js 22+ for the bundled script. The engine (`dist/cli.js cover`) only to re-render a missing cover size from existing art. An HTML publishing tool (optional) to share the page; without one the page and zip stay in the folder.'
argument-hint: '[video number, name or folder]'
---

# Press Kit

The press kit is the video's public face: what someone promoting it needs, on one page and in one download. It is the outward twin of the [record](../record/SKILL.md) skill, which stays the private log of how the video was made. Keep them apart: nothing from the record, the critique, the decisions log, the notes or a review reaches the kit.

Everything in it already exists. The kit gathers; it never generates a picture, records audio or spends credits.

## 1. Find the video

Find the folder by number, name or path as the [update](../update/SKILL.md) skill's section 1 does; several matches mean a question. It needs `short.json` and an approved `story.md`. A kit is for a finished video: when there is no `short.mp4` or `build/short.mp4`, say the video is not rendered and ask whether to build the kit anyway.

## 2. Write the synopsis

Write `press-kit.md` beside `short.json`, or update it when it exists:

```markdown
# Press kit: <title>

## Synopsis
<60 to 120 words for a reader who has not seen the video: what it is about and why it is worth a minute.
Condensed from the story's Logline and Story, in the story's tone. Third person, no "you", no hype.>

## How it was made
<Optional, two or three sentences a viewer would find interesting: the shape the story took, that the
narration is voiced and timed to the word, what the pictures are. Never takes, costs, review notes or problems.>
```

Every claim comes from the story's Facts used. Leave out anything the story marks `[YOUR FACT]`; the script also drops any line that still holds one. Show the synopsis in the reply before building.

## 3. Check the covers

```bash
node <skill folder>/scripts/presskit.mjs covers <video folder>
```

Every video keeps a 16:9 cover, and a Short keeps a 9:16 one too, so they can be shared on any platform. Exit 3 lists the sizes missing. Each size is a crop of the same art, so re-rendering one costs nothing: when `cover.json` exists, run `node dist/cli.js cover <folder>/cover.json --formats <missing sizes>` in the engine folder, then check again. Never generate new art for the kit. With no `cover.json`, the kit goes without covers: say so, and offer the [cover](../cover/SKILL.md) skill.

## 4. Build it

```bash
node <skill folder>/scripts/presskit.mjs build <video folder> [--video-url <url>]
```

It writes `build/press-kit/index.html` from the OnCue page template, with the pictures beside it, and `build/press-kit.zip` (covers, stills, `synopsis.txt`, `social-post.txt`, `credits.txt`, `press-kit.md`), then prints what it included and what is missing. The watch links are the public posts in `publish/log.json` (unlisted ones never), or `--video-url`. Stills are up to six frames of the current render, named from `build/timeline.json` as the review page lists them, so frames left in `build/stills/` by an earlier render never appear; with none, the [preview](../preview/SKILL.md) skill renders them for free.

The blog post comes from the OnAir plugin, not from here: when its `prepare` skill has drafted `publish/blog.md` and the post kit is approved, the kit includes the draft as `blog.md` and says so on the page; OnAir's prepare step drops it into the person's site (an Astro content collection or any Markdown site) as an unpublished post. Without an approved draft, say the blog post comes from OnAir's prepare skill and offer to run it.

Say each missing piece in one line with how to get it. A missing piece is left out of the page; the kit never shows "Not recorded".

## 5. Share it

When the session can publish HTML pages, publish `build/press-kit/index.html` with its pictures at the same names, as a private page the person shares when they choose, and record its URL in `press-kit.md` as `Page: <url>`; reuse that URL on later builds. Send `press-kit.zip` as a file. Publishing the page is not posting the video: posting stays with the OnAir plugin, after the person's yes.

## What this skill does not do

- Generate art, stills, audio or copy that the story does not support.
- Read or quote `NOTES.md`, `critique.md`, `decisions.md`, review comments, takes or costs.
- Post anything publicly or upload the video.
- Write its own blog post: that is OnAir's prepare skill, whose approved draft the kit includes.
