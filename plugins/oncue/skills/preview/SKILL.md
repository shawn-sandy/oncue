---
name: preview
description: Open the OnCue review page for a short.json explainer, a vertical Short or a 16:9 YouTube video, in a browser that actually loads its frames. Renders one still per beat with its time range and cue words, then publishes the page for comments or serves it over local HTTP. Use when the user asks to preview, review or look at the storyboard, stills or video before rendering, says the HTML preview or review page is blank or not running, or wants to check an effects change.
compatibility: 'Node.js 22+, bundled engine dependencies, Playwright and launchable Chromium. Voice-timed stills also need ffprobe and matching audio/word timestamps. A local HTTP server (python3, or any static server) or an HTML publishing tool to show the page.'
argument-hint: '[path to short.json]'
---

# Preview

Show the person every beat of their video as it will render, on one page, before anything is rendered or re-rendered. The page is `build/stills/index.html` beside `short.json`: one frame per beat, a `Beat N` heading, its time range and its narration with the cue words marked.

Set up the engine as in [explainer-video](../explainer-video/SKILL.md) and run commands from that writable engine copy. Without the engine or a launchable browser, say the preview cannot render here and offer the beat list from `node dist/cli.js check` instead.

## 1. Render the stills

With a recorded voiceover beside the spec (or named in the project notes), time the frames from it:

```bash
node dist/cli.js stills <folder>/short.json --words <folder>/words.json --audio <folder>/voiceover.mp3
```

Use the actual file names: when the project notes name a different recording or transcript, pass those paths instead. Without one, drop both flags: timing is estimated and the page says nothing about audio, so call it a silent preview. Never pass `--at` here: a run with `--at` writes no page and deletes the old one.

The command prints `review page: <path>` as its last frame line. If it does not, the page was not written: report the error it printed and stop. Then rebuild the page from the OnCue page template, the one every private page uses, with the script bundled in this skill:

```bash
node <skills>/preview/scripts/review.mjs <folder>
```

It replaces `build/stills/index.html` with the template version (same beats, frames, times and cue words) and writes the same content to `review.md` beside `short.json`. It exits 1 when `build/timeline.json` or a frame is missing: run `stills` again without `--at`. Pass on any `warning:` lines (shrunk scenes, unheard cue words) with the preview. A `spans N% of its safe area's height` warning is dead space under an html beat: redesign that beat (storyboard spec reference, Fill the frame) and run the command again before showing the page.

## 2. Show the page

The page loads its frames by relative file name (`frame-12.34s.png`), so it needs its folder beside it. Pick the first route that works:

1. **Publish it (preferred, people can comment).** When the session has a tool that publishes HTML pages, publish `build/stills/index.html` as the page and every `frame-*.png` beside it as files at the same names. Reuse the review URL recorded in the project notes (the notes file beside `short.json`) instead of making a second page; record a new URL there. Comment handling follows [animate-short](../animate-short/SKILL.md) step 2.
2. **Serve it over HTTP.** An embedded browser or preview pane often shows a local `file://` page as a one-off snapshot, where relative image paths never resolve: the headings show and every frame is broken or blank. Serve the folder instead, in the background:

   ```bash
   python3 -m http.server 8766 --bind 127.0.0.1 --directory <folder>/build/stills
   ```

   Then open `http://127.0.0.1:8766/` in the browser. Use another port if 8766 is taken. When the host starts preview servers from a saved launch configuration, add or update one named `oncue-review` with this command, and point it at **this** video's `build/stills`. A configuration left pointing at another video's folder serves the wrong page, or none, so check its `--directory` before reusing it.
3. **Open the file in the system browser.** A full desktop browser loads relative images from `file://`: `open <folder>/build/stills/index.html` on macOS, `xdg-open` on Linux. Say comments are unavailable this way.

Confirm the page shows frames before telling the person it is ready: check that every frame the page references returns an image (in a browser, every `img` has a nonzero natural width), not just the first. A page with any missing picture is not a working preview.

## 3. After the review

Before a voiceover or any paid generation, this page is the beat review gate of the [explainer-video](../explainer-video/SKILL.md) skill: the person approves the beats here, not from a contact sheet or a beat list in chat. Go through the beats with the person. Changes to the look or motion go through [effects](../effects/SKILL.md), wording through [storyboard](../storyboard/SKILL.md), pictures through [visuals](../visuals/SKILL.md). After any change, run this skill again: it rewrites the page, and a published page is republished to the same URL. Render only when they ask, with [animate-short](../animate-short/SKILL.md) step 3.

Stop the local server when the review is done.
