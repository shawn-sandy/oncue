---
name: explainer-video
description: 'OnCue end to end. Make a short explainer, vertical 9:16 or widescreen landscape 16:9, from a topic to a storyboard, a voiceover (free on this computer, or ElevenLabs), a native PowerPoint deck and a word-synced animated MP4 for YouTube Shorts, Reels, TikTok or a YouTube video. Use when the user asks to make an explainer video, a product short, a wide screen or 16:9 YouTube video, a presentation they can turn into a video, a promo or product video, an illustrated short or video, or names this plugin. Use it even when the repo documents its own engine commands: this skill runs the brief interview and review page first.'
compatibility: 'Text planning can use supplied sources alone. Rendering needs Node.js 22+ and the bundled engine; stills/video need Playwright Chromium, video needs ffmpeg, audio timing needs ffprobe. Voice: the free Kokoro voice (a shell and a 350 MB download, once), ElevenLabs creative tools, or supplied audio with timestamps.'
argument-hint: '[topic, product, or path to short.json]'
---

# Explainer video

Run the whole pipeline. Each stage has its own skill; this one sets up the engine, orders the stages, and keeps the person in the loop at the three points that are expensive to redo: the brief (before any storyboard), the beats (before audio) and the voice (before rendering).

| Stage | Skill | Output |
| --- | --- | --- |
| Research (optional, any stage) | [research](../research/SKILL.md) | `research.md`: ranked topic ideas, sourced facts, narration rewrites and visual ideas |
| Story (required for promos, otherwise optional; before the storyboard) | [story](../story/SKILL.md) | `story.md`: a prose story with a shape, a purpose and a tone (a short interview asks for any the brief left open), published for team comments and approved before it is scripted |
| 1. Storyboard | [storyboard](../storyboard/SKILL.md) | `short.json`, a beat list, preview stills or a Design canvas |
| Illustrate (only when asked; required for an illustrated video) | [illustrate](../illustrate/SKILL.md) | `shots.md` and full-frame `picture` beats the camera moves across, from generated art within a credit budget or the person's photos; no `vo` changes, safe after the voiceover |
| Visuals (optional, any stage) | [visuals](../visuals/SKILL.md) | `images/` and `image` beats (the person's screenshots, drawn diagrams or licensed pictures), plus two `html` lanes: a self-drawing diagram for grid, list and steps beats, and full-frame art behind a hook or cta; safe to add after the voiceover |
| Interactive editing (optional) | [storyboard-editor](../storyboard-editor/SKILL.md) | Browser editor and exported `short.json`; validate and render stills before approval |
| Effects (optional, any stage) | [effects](../effects/SKILL.md) | Transitions, backdrop, glow and per-element motion in `short.json`; no `vo` changes, safe after the voiceover |
| Motion (optional, after the voiceover) | [motion](../motion/SKILL.md) | `motion/<name>/`: one or two scenes that keep moving (flow along a path, a camera through a diagram, count-up, morph), played by `clip` beats; no `vo` changes. Offer it when a beat says a process, a path, a number or a change |
| Preview (any stage) | [preview](../preview/SKILL.md) | The review page, `build/stills/index.html`, published or served over HTTP so its frames load |
| 2. Voiceover | [voiceover](../voiceover/SKILL.md) | `voiceover.mp3`, `words.json` (word timings) |
| Music (optional, after the voiceover) | [music](../music/SKILL.md) | `music.mp3` and `music.json`: one of three CC0 or CC BY Openverse tracks the person picks, with its credit line; mixed under the voiceover with `video --music` |
| Sound effects (optional, any time) | [foley](../foley/SKILL.md) | `foley.json` and `foley/*.wav`: a whoosh, tick, pop, title hit and success sound rendered with earshot; placed on scene changes and cue words with `video --foley` |
| 3. Deck | [vertical-deck](../vertical-deck/SKILL.md) | `deck.pptx`, 9:16 or 16:9, voiceover in the speaker notes |
| 4. Video | [animate-short](../animate-short/SKILL.md) | after the design review, `short.mp4` at the spec's size (1080×1920, 1920×1080 or custom), every element entering on its word |
| Series episode | [series](../series/SKILL.md) | A new episode of a named series: the series guide's look, cover style, voice, sound and music, with a new cover picture; or a new series guide from a finished video |
| Update an existing video | [update](../update/SKILL.md) | A voiced or rendered video, found by its number or name, re-rendered or with new beats or a new voice; old outputs kept in `previous/<date>/` |

This skill finishes a video that has not been rendered; [update](../update/SKILL.md) changes one that has been voiced or rendered.

Starting from a deck that already exists (a .pptx, a Google Slides download or a PDF export)? Use [deck-to-video](../deck-to-video/SKILL.md) instead: it narrates the slides as designed and never changes the original file.

The deck and the video both read `short.json`, so they always match. Its `format` sets the shape: 1080×1920 for Shorts, Reels and TikTok, 1920×1080 for a YouTube video, or a custom size; the storyboard skill picks it from where the video will be posted. The deck can be built any time after stage 1; the video needs stage 2 for real audio, or renders a silent preview from estimated timing without it.

## Set up the engine (once per session)

Use the setup skill (`../setup/SKILL.md`) as the source of truth for this host: resolve the loaded plugin and version, then follow its Node, engine and browser checks (sections 2–5). Keep the person's existing installation and account settings unless they asked to change them. No generation or transcription is needed to check readiness.

Without shell execution, Node 22+ or a writable workspace, keep research and the text storyboard available, return drafts in the reply, and report engine checks as not run. Missing ffmpeg, ffprobe or a browser does not block spec checks or decks when their own requirements are ready.

The engine is bundled at `../../engine` from this skill's folder. Setup copies it into a writable `oncue-engine/`, compares an existing copy against the loaded version before reusing it, and preserves an older copy when replacing it. Follow that procedure rather than copying into an existing folder or installing into the plugin cache. A failed comparison is a path/read error, not evidence that a copy is outdated.

Run engine commands from that writable copy. `npm run example:check` must print `OK.` before claiming the engine is ready. For stills or video, setup checks the Playwright package and tries the actual browser. Reuse a verified installed executable through `ONCUE_CHROMIUM_PATH`; download Playwright's matched Chromium only where that download is permitted and needed. The override still requires Playwright. Do not run a browser download merely because the package was missing when an installed executable is already selected.

Video additionally needs ffmpeg; voice-timed stills and final audio need ffprobe plus matching audio and word timestamps. Report available outputs separately. The voiceover stage checks supported connector tools or accepts supplied files; do not connect an account or spend credits during engine setup.

## Order of work

When the person asks for the whole video to be made without them ("direct it", "you decide", "run it on your own"), use the [director](../director/SKILL.md) skill instead: it runs these same stages, makes each choice itself and stops only at kickoff and at the render. Otherwise follow the steps below.


1. Run the [brief interview](references/interview.md) first, for every new video, and get the person's confirmation of the brief. For promotional requests (a promo, advertisement, offer-led video, purpose promote, or either promotional shape), use the [story](../story/SKILL.md) skill before the storyboard: draft and share the story/creative brief, then stop until that actual revision is approved. Preserve an unchanged saved approval. Interview confirmation and "go ahead without stopping" do not approve an unseen or revised promotional story. Then start with a one-line plan, gather material and build the storyboard from that brief. For interactive design, apply [storyboard surface routing](../setup/SKILL.md#storyboard-surface-routing); choose from verified host capabilities and reuse the existing editor. Then pass the [beat review gate](#the-beat-review-gate) below before any voiceover, cover, picture generation or other paid call.
   For an illustrated video, after approval run the [illustrate](../illustrate/SKILL.md) skill and place every picture in `shots.md` before the deck or the video; stop and say which shots are missing rather than render placeholders.
   After approval, give the video its own cover, picked from the prompt the person asked with (the cover section of the [visuals](../visuals/SKILL.md) skill). It changes no `vo`, so it never needs a new recording.
2. Record the voiceover with the voice saved in `voice.use`; when none is saved, the [voiceover](../voiceover/SKILL.md#which-voice) skill asks first. Kokoro makes one take, free. With ElevenLabs, tell them the voice you picked, give them both takes, and pick one for timing (ask which they prefer if they are present; otherwise take the first and say so). The voice-timed stills rewrite the review page: open that page again by the preview skill's step 2 without rendering again, at the same URL when it was published, so they see the timed frames.
3. Build the deck if they want a presentation or an editable source; it is quick.
4. Render the video when its required capabilities are ready; otherwise report which outputs are available. Open the review page with the [preview](../preview/SKILL.md) skill and show it to the person first, even when no warnings printed, then the full render in the background. The review never blocks a requested render: when no preview route works here, say so and render.
5. Deliver: send the MP4 (and the deck), save copies to the folder the person named when this session can write there, and say in one or two lines what they got, which take and voice, and what it cost: nothing for a free video, otherwise the credits spent.

### A free video

When the voice is Kokoro, or the person asks for a free video, the whole run costs nothing and needs no account: drawn scenes or the person's own pictures, the drawn cover, Kokoro, Openverse music and earshot sound effects. Make no paid call, even when a paid tool is connected. When the project's saved voice is ElevenLabs, ask before any audio whether to use Kokoro for this one; never spend on the saved voice for a free request. Offer generated pictures or clips only when the person asks for them, with their cost, and wait for a yes.

## The beat review gate

After the storyboard, and before any voiceover, cover, picture generation or other paid call:

1. Render the silent stills and show the review page, `build/stills/index.html`, by step 2 of the [preview](../preview/SKILL.md) skill without rendering again: published as a page when the host can publish HTML, otherwise served over HTTP. Check that every frame loads.
2. Ask the person to approve or change the beats on that page, and wait for their answer.

A contact sheet, a beat list in chat or a still sent as a file does not pass this gate; only the review page does. When no preview route works here, say so and keep the voiceover, cover and every other paid call blocked until the person can open and approve a working review page. A beat list may be shared for reference, but approving it does not pass the gate. "Go ahead without stopping" skips the wait, not the page: publish or serve it anyway and give its link. The story, cover and music approvals are separate gates. When the person handed approval to the [director](../director/SKILL.md) at its kickoff, recorded in `NOTES.md`, the director approves the beats on the person's behalf after every frame loads; the page is still made, so the person can open it later.

## Known pitfalls

- **Sandbox network.** Many sessions block downloads from ElevenLabs' file host `storage.googleapis.com`. If a download is refused, use the recovery instructions for this host in the setup skill (`../setup/SKILL.md`), or ask the person to attach the MP3 and matching word timestamps. Do not retry through other tools.
- **Transcribe, don't guess.** Pauses between lines are no longer than pauses inside them, so splitting audio on silence puts cuts mid-sentence. Always time from a word-level transcript (the voiceover skill gets one).
- **Long renders.** Speed depends on the machine: on an Apple M4 Max the 75-second example rendered at about 30 frames a second, in 76 seconds, and slower machines take longer. Run it in the background and keep the person posted at milestones.
