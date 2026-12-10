---
name: storyboard
description: Plan a vertical or widescreen explainer as beats, voiceover lines and scenes, written to a short.json spec and optionally laid out as a storyboard on a Design canvas. Use when the user wants to storyboard, script, outline or plan a short, a Reel, a TikTok, a YouTube Short, a landscape 16:9 YouTube video or a presentation, such as "storyboard a short about our plugin", "write a script for this story", "plan a wide screen video", "plan an illustrated short" or "plan the beats before we build the video".
compatibility: 'Read supplied material and write access to save short.json. Text storyboards need no renderer. Node.js 22+ and the bundled engine for validation; Playwright and launchable Chromium for optional preview stills.'
argument-hint: '[topic, product, or path to an existing short.json]'
---

# Storyboard

Turn a topic into a locked set of beats: what the narrator says, what the viewer sees, and the word each element enters on. The result is `short.json`, which the deck, voiceover and video skills all read. Read [the spec reference](references/spec.md) before writing one.

## 1. Gather the material

- Read `story.md` beside `short.json` when it exists. An approved story is the source of the idea, not of the words: pick the moments that carry it (where it starts, the central change, the subject at work, the ending), keep them in the order its `shape` tells them, and write new narration for the ear. Do not paste the story's sentences into `vo`. Its Logline, its central change and The ask must survive into the beats, and its `target_seconds` and `format` set the video's length and frame size. Follow its shape file's "In the storyboard" notes (the file named for that shape in `../story/references/shapes/`, each file for a blend, or the story's `shape_notes` for a custom shape), and its purpose file's notes for what the ending must leave the viewer with (the file named for that purpose in `../story/references/purposes/`). A story written before shapes existed has no `shape`: read it as `problem-and-fix` for `purpose: inform`, `first-time-through` for `document` and `before-and-after` for `announce`, the shapes closest to the arcs those purposes used to set. When its status is not `approved`, say so and ask once before scripting it. Do not edit `story.md` from here; story changes go through the story skill (`../story/SKILL.md`).
- What it is, who it is for, and the one thing a viewer should do at the end (install, follow, visit).
- Real facts only: features, commands, names, links. Read the product's README, docs or code when they are available. Never invent numbers, quotes or results; mark a missing fact as `[YOUR FACT]` and say so.
- Read `research.md` beside `short.json` when it exists. When the subject is not the person's own product, or the facts are thin, run the research skill (`../research/SKILL.md`) first for sourced facts and topic ideas.
- Where it will be posted, which sets `format`: 1080×1920 (9:16) for YouTube Shorts, Reels and TikTok; 1920×1080 (16:9) for a YouTube video or a landscape presentation. Square and 4:5 sizes (1080×1080, 1080×1350) render, but with the portrait layout and its Shorts inset, so dense scenes shrink; say so before choosing one. Ask when it isn't clear; one spec renders one size.
- The look: logo, colours, fonts and an optional `theme` (corners, type size, spacing, background, header). Take it from what the person gives: plain words ("playful, light, rounded"), a DESIGN.md, design tokens (W3C DTCG or Style Dictionary JSON), Figma tokens, a reference image or screenshot, a reference site's CSS custom properties, or a Design System they name. When they give no look, only a few words such as "light", or ask to use their design system, search for one by "Spotting a look" in [the theme guide](references/theme.md), say what you found, and copy an earlier Short's look exactly. With nothing accepted, use the product's logo and site. With neither, copy the Astro default theme from `oncue-engine/themes/astro.json` into `short.json`: the chosen mode's `colors` as `brand.colors`, its `fonts` and `deckFonts` into `brand`, and its `theme`, keeping the product's own `name` and `logo`. Use the `light` mode unless their words say dark, then `dark`, and say so: "Using the Astro default theme, light mode." The theme guide's "Default theme" section has the details. The theme guide maps each route to `short.json`. A theme changes no `vo`, so it is safe to change after the voiceover.

## 2. Shape the beats

- 6–10 beats of 5–12 seconds each. Aim for 45–80 seconds; YouTube Shorts allow up to 3 minutes. When a story's `target_seconds` or the person asks for a longer video, add beats to reach it rather than stretching these; for a target under 30 seconds, use fewer beats.
- Classic arc: hook (the pain or promise) → problem → what it is → how it works (1–3 beats) → where it fits → call to action.
- One idea per beat, one sentence or two per `vo`. Write for the ear: short words, active verbs, things people type in quotes.
- Pick the scene `kind` that shows the idea (spec reference, Scene kinds), and give each element a `cue`: the word in that beat's `vo` that names it.
- A beat that needs a real picture (a screenshot, photo or diagram) becomes an `image` beat only once its picture exists, because `check` fails on an `image` beat whose file is missing. Storyboard it with another kind for now; the visuals skill (`../visuals/SKILL.md`) sources the picture and switches the beat to `image`, now or after the voiceover.
- When no fixed kind fits the idea or a beat should look designed rather than templated, use an `html` beat (spec reference, Custom html beats) and design it as a modern screen; keep the fixed kinds for plain lists, steps and cards. Build html beats from the kit classes (spec reference, Style kits) and set `theme.htmlStyle` to the kit that fits the person's words; write beat `css` only for what the kit does not cover. Every html beat fills its frame top to bottom with one graphic that carries its line (spec reference, Fill the frame), never a few cards stacked at the top.
- Keep on-screen text shorter than the voiceover. A title says the point; the narrator explains it.

### Illustrated mode (only when asked)

Presentation beats are the default. Use illustrated mode only when the person asks for it in their own words, such as "make an illustrated short", "an illustrated video" or "make it illustrated"; never pick it yourself and never offer it unprompted. In illustrated mode the story is told mostly in full-frame pictures that the camera moves across (`picture` beats, spec reference, Scene kinds), between a presentation and a film.

- Mix freely: picture beats carry the story's people and moments; keep fixed kinds where they say it better, such as a `steps` beat for real commands or the `cta`. A `hook` stays the cover.
- For each picture beat, plan the shot: what the picture shows (who, where, doing what), the `camera` move that fits the moment (push `in` to focus, pull `out` to reveal, pan `left` or `right` to follow, tilt `up` or `down`, `still` to rest) and the word it starts on, and the few words on screen, if any. Words are real text in `title` and `caption`, never inside the picture.
- Draw people, places, objects and moments, never a screen's contents: no app, web page, terminal, slide or video playing on a monitor or phone in a planned picture (the Truth rules in the visuals skill). Show the person reacting, the desk, the room, the hands; when the real screen matters, plan it as an `image` beat with the person's own screenshot.
- `check` needs each picture's file, so write the shot list to `shots.md` beside `short.json` (beat number, the beat's opening words of `vo` quoted, picture, camera, words) and storyboard those beats with another kind for now, such as a `card` holding the shot. If beats move later, update the numbers and quotes in `shots.md` too.
- Pictures are required, not optional: after the beats are approved, run the visuals skill's Illustrated beats step (`../visuals/SKILL.md`) to source every picture and switch each placeholder to `picture`, before the deck or the video is built. Never build either while a shot is still a placeholder. Pictures change no `vo`, so this is safe after the voiceover too.

## 3. Write short.json

Write `short.json` in a writable project folder with the logo at the path `brand.logo` names, usually beside it. Without file access, return the draft JSON and beat table in the reply. Only when Node and the engine are ready, check it as below (set up as in the explainer-video skill, `../explainer-video/SKILL.md`):

```bash
node dist/cli.js check <folder>/short.json
```

When Node or the engine is unavailable, return the draft spec and beat table, state that validation and stills were not run, and continue text planning. Otherwise, `check` validates every field and prints the beats with an estimated length. Fix what it names, contrast warnings included. It does not open the logo, so confirm that file exists.

For "design my storyboard" or interactive editing, apply [storyboard surface routing](../setup/SKILL.md#storyboard-surface-routing) before choosing a tool. It honors explicit choices, reuses the project's editor, then selects a capability-checked host default. Browser editor routes use [storyboard-editor](../storyboard-editor/SKILL.md); canvas routes use the instructions below. Do not create an editor for a planning-only request. Return here with the edited spec for validation and engine stills.

## 4. Show the storyboard

Show the beats and the look so the person can change them before audio is recorded. Only the stills show the palette and `theme` as the video will, so include them whenever they render. Use the selected route for interactive work; for planning-only requests, show the available stills or beat table:

- **Silent preview stills (when the engine and Chromium are ready):** `node dist/cli.js stills <folder>/short.json` renders one frame per beat with estimated timing into `build/stills/`, plus the review page `build/stills/index.html`. If it prints `warning: scene N (html) spans N% of its safe area's height`, that beat leaves dead space: redesign it by Fill the frame in the spec reference and render again before showing the page. Open that page for the person by step 2 of the [preview](../preview/SKILL.md) skill (published, served over HTTP or opened in the system browser); skip its step 1, because rendering again with an older recording would replace this page or delete it and give its link with the beat list. Opening it is part of showing it: the person sees the page in the host's browser pane or system browser without having to ask for a preview. Looking at the frames yourself, for example with a contact sheet only you read, is not showing them. Ask for approval only once the page shows every frame, or after saying no preview route works here. The message that asks for approval says where the page is open on a line of its own ("Preview opened: browser pane", "Preview opened: system browser", or "Preview not opened: <why>"), so a page that was only linked is visible as such.
- **Design canvas (when the Artifact tool offers the Design type):** one 420×1080 artboard per beat, each with a frame sketch in the spec's aspect (9:16 or 16:9) on top, then the voiceover line, a motion note, and a timing chip. For a portrait frame, draw a dashed line over the bottom ~15% marking where the Shorts captions and buttons sit. Use the person's design system when one is installed.
- **A table in the reply** when neither fits.

Say plainly which details are placeholders (example titles, timestamps, numbers).

## 5. Lock the beats

Ask the person to change, cut or reorder beats now: after the voiceover is recorded, a wording change means recording again (`node dist/cli.js check <folder>/short.json --words <folder>/words.json`, run from the engine copy, confirms which beats differ from the recording). When they approve, the spec is locked, and in the same message ask whether to record the voiceover, with the credits it will spend (the voiceover skill's reference costs); when they said to go ahead without stopping, state the credit cost and continue instead of asking. Do not open the page again between the lock and the recording unless something changed.

If the project has no DESIGN.md and the look came from neither an earlier Short nor a design system (a DESIGN.md, token files, the project's stylesheets or a Design System artifact), offer once the stills are approved (or the beats, where stills cannot render) to save it as a DESIGN.md at the project root, by "Saving the look as DESIGN.md" in [the theme guide](references/theme.md). Write it only on a yes. When told to go ahead without stopping, skip the offer and mention it at the end.

Then hand off to the voiceover skill (`../voiceover/SKILL.md`) or the vertical-deck skill (`../vertical-deck/SKILL.md`).
