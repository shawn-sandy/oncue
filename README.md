# OnCue

**Explainer Shorts where every word lands on cue.**

Give your assistant a topic and get a finished explainer: storyboarded beats, a voiceover, a native PowerPoint deck, and an animated MP4 where every card, step and tile appears on the exact word that names it. Make it vertical (1080×1920) for YouTube Shorts, Reels and TikTok, widescreen (1920×1080) for a YouTube video, or a custom size (even sides from 320 to 4096 px, the long side at most 2.4× the short one).

It can cost nothing: a free voice runs on your own computer, with no account. See [Make it free](docs/make-it-free.md) to hear it beside the paid one.

One file, `short.json`, drives the storyboard, the voiceover script, the deck and the video, so they always match. Its `format` sets the size: frames wider than tall get a landscape layout, the rest the portrait one.

## Requirements

What you need depends on how far you go:

| To make | You need |
| --- | --- |
| Research and a text storyboard | Supplied sources; web search for outside claims; write access to save files |
| Spec validation and script extraction | Node.js 22+, the bundled engine and installed dependencies |
| The deck (an editable 9:16 or 16:9 `.pptx`) | Node.js 22+, engine dependencies and readable spec/assets; no browser or voice connector |
| Silent preview stills, or a silent preview video | Node.js and Playwright with Chromium; the video also needs ffmpeg |
| The voiceover (`voiceover.mp3` and `words.json`) | One of: the free Kokoro voice (Node.js 22+ with npm, `ffmpeg`, and a one-time download of about 350 MB); the ElevenLabs connector and credits; or [your own recording](#your-own-recording) |
| Stills timed to the voiceover | Node.js, Playwright with Chromium, the voiceover files and `ffprobe` on `PATH` |
| The final voiced MP4 | All of the above, with `ffmpeg` and `ffprobe` on `PATH` |
| Sound effects (foley) | Python 3.10+ with earshot, installed from GitHub (`pip install "earshot @ git+https://github.com/Leonxlnx/earshot"`; the PyPI name `earshot` is another project), plus what the MP4 needs to mix them in |
| A video of a pull request (codecast) | The GitHub CLI (`gh`) signed in (`gh auth login`) with read access to the repository, plus what the stills or MP4 need |
| A video of a finished deck (deck-to-video) | LibreOffice (`soffice`) and poppler (`pdftoppm`) to draw the slides, or only poppler for a PDF export, or slide images exported from the deck; plus Node.js 22+, `ffmpeg` and `ffprobe` |

Setting them up:

- **Node.js 22 or newer.** Check with `node --version`.
- **ffmpeg and ffprobe.** One package installs both: `brew install ffmpeg` on macOS, `sudo apt install ffmpeg` on Debian or Ubuntu.
- **Playwright 1.48 or newer, with Chromium.** A one-time step: `/oncue:setup` runs `npm run setup:browser` in its copy of the engine, which installs Playwright there and downloads Chromium, so nothing is installed in the middle of a render. You can run the same command yourself. Where Playwright is already installed, as in many sandboxes, setup reuses it if it is new enough.
- **The free voice.** Nothing to do in advance. The first time you choose Kokoro, the assistant says the download size, asks once and installs it into `~/.oncue/kokoro`. It needs no account and no Python.
- **ElevenLabs (optional, paid).** An ElevenLabs account with credits, connected through tools matching the documented `creative_*` workflow. In Claude Code, add the server, then run `/mcp` in a session and sign in with your ElevenLabs account (OAuth; no API key):

  ```bash
  claude mcp add --transport http elevenlabs https://api.elevenlabs.io/v1/mcp
  ```

  In the Claude app, add it as a custom connector with the same URL. [ElevenLabs' MCP page](https://elevenlabs.io/mcp) has both. For reference, a 75-second script cost about 1,100 credits per take (two takes by default) and about 600 per transcription.
- **Network.** Audio downloads can use `storage.googleapis.com`. Follow the current host’s network permissions. In a Claude sandbox with that setting, allow it under claude.ai Settings → Capabilities. In Codex or ChatGPT, setup uses the options actually available there; attach the MP3 and matching transcript when downloads are blocked.

## Install

### Claude Code

In a Claude Code terminal session, run `/plugin marketplace add shawn-sandy/oncue`, then `/plugin install oncue@oncue`.

These `/plugin` commands run only in a terminal session. Elsewhere, such as the desktop app's Code tab, run these in a shell instead (they need the `claude` CLI on your `PATH`), then start a new session:

```bash
claude plugin marketplace add shawn-sandy/oncue
claude plugin install oncue@oncue
```

Once the marketplace is added, the desktop app's plugin browser lists OnCue too: in a local or SSH session, click **+** next to the prompt box and choose **Add plugins** (or **Plugins**, then **Browse plugins**). Cloud sessions have no plugin browser and don't load plugins you install on your own machine.

To try it locally from a clone, run `claude --plugin-dir ./plugins/oncue`.

Then ask Claude to "set up OnCue" (or run `/oncue:setup`). The setup skill reports the installed version and scope, checks Node, ffmpeg and ffprobe, the engine, Playwright with Chromium, the free voice and the ElevenLabs connector listed under [Requirements](#requirements), installs what it can, and tells you which outputs are ready.

OnCue's marketplace does not auto-update by default. To update, run `claude plugin update oncue@oncue` (or, in a terminal session, choose **Update now** on the **Installed** tab of `/plugin`), then `/reload-plugins` and set up again: that replaces any engine copy the old version made. To turn OnCue on for everyone in a repository, install it with `--scope project` and commit `.claude/settings.json`; each collaborator still runs the install once. Ask Claude to "share OnCue with my team" for the exact commands.

### Codex

Run `codex plugin marketplace add shawn-sandy/oncue`, then `codex plugin add oncue@oncue`. Ask to “set up OnCue”. For a Git marketplace, `codex plugin marketplace upgrade oncue` refreshes both the marketplace and the installed copy; confirm with `codex plugin list --json` and start a new session. Local-folder marketplaces refresh after updating that folder and running `codex plugin add oncue@oncue` again.

### ChatGPT workspace import

A workspace administrator can import `https://github.com/shawn-sandy/oncue` through **Admin → Plugins → Add → Import marketplace**, leaving Path empty. A branch, tag or commit can select a test candidate. Updates sync daily, or the administrator can use **Sync now** and inspect the import report. Importing does not connect external accounts or grant access to apps. See [OpenAI’s import instructions](https://learn.chatgpt.com/docs/enterprise/plugin-management).

**ChatGPT import and rendering are untested for this release.** No test workspace was available. Setup checks the actual session’s Node, engine files, package installation, browser and media tools, and reports what works; it does not assume a particular container or network policy. Research and a text storyboard can use supplied sources even when rendering is unavailable. Single-skill uploads and public-directory submission are separate distribution routes.

## Usage

### Make your first Short

1. Start a session in the folder where the project should live, or select a writable working folder.
2. Ask for a Short, and point the assistant at the facts to use:

   ```text
   Make a 60-second explainer short about this repo's CLI. Use the README for facts,
   our logo at assets/logo.png, and end with "star it on GitHub".
   ```

   For YouTube rather than Shorts, ask for a widescreen or 16:9 video instead.

3. The assistant copies the engine into `oncue-engine/` in that folder and installs it, once per session, then writes the storyboard.
4. **Check-in 1: the beats.** The assistant shows the beat list with preview stills (or a Design canvas). Change, cut or reorder beats now: once the voiceover is recorded, a wording change means a new recording, which ElevenLabs charges for.
5. **Check-in 2: the voice.** Before any audio is made, the assistant asks which voice to use, unless you named one or the project has one saved: Kokoro (free), ElevenLabs (paid) or your own recording. Kokoro makes one take. With ElevenLabs, the assistant names the voice it picked and gives you two takes; pick one, or ask for another voice.
6. The assistant builds the deck if you asked for one, checks stills against the real word timings, and renders the video in the background. Render time depends on the machine: on an Apple M4 Max the 75-second example rendered at about 30 frames a second, in 76 seconds. Slower machines take longer.
7. You get the MP4, plus the deck if you asked for one, with the take and voice used and what it cost: $0 with the free voice and no paid pictures.

Say "go ahead without stopping" to skip the check-ins.

### What to provide

- **The subject and its sources:** a repo, README, docs page or notes. The assistant uses real facts only and marks anything missing as `[YOUR FACT]`.
- **Length and audience.** Without them, the assistant aims for 45–80 seconds in 6–10 beats.
- **The call to action:** install, follow, visit.
- **The brand and look:** a design system, a DESIGN.md or design tokens, a reference image or site, a few words such as "light, playful, rounded", colours, or a square PNG logo. Without one, the assistant first looks for an earlier Short, a DESIGN.md, design tokens, the project's stylesheets or a host-specific Design System when its supported tool is available, and asks when it finds more than one. With nothing to use, it takes the product's logo and site, or picks a ground, one accent and one highlight from the subject and tells you. A new look can be saved as a DESIGN.md, which later Shorts find; the assistant offers once you approve the stills.
- **The voice:** "use the free voice", or an ElevenLabs voice such as "a warm, unhurried narrator". Without one, the assistant asks; with no preference it uses the free voice.
- **Where it will be posted.** Shorts, Reels and TikTok get 1080×1920; a YouTube video or a landscape deck gets 1920×1080; name any other size you need.
- **The outputs,** if you want less than the whole pipeline: only the storyboard, only the deck, or a silent preview.

### What you get

The plain layout, one folder beside the engine:

```text
oncue-engine/        the assistant's copy of the engine; every command runs from here
my-short/
  short.json         the spec: beats, scenes, cue words, brand
  NOTES.md           review URL, chosen take, music pick and credit (the skills read and write it)
  story.md           the story behind the video: purpose, tone, status and the prose (story skill; the engine never reads it)
  research.md        sources, facts, topic ideas and visual ideas (research skill; the engine never reads it)
  logo.png
  images/            pictures for image beats (visuals skill): beat-03.png, ...
  shots.md           the shot list of an illustrated video (illustrate skill)
  cover.json, cover/ the story cover and its PNGs and loops (cover skill)
  music.json         the chosen background track's credit; the track itself is music.<ext> (music skill)
  foley.json         the sound-effect kit and where each sound lands (foley skill)
  voiceover.mp3      the chosen take (voiceover-take1.mp3, words-take1.json, ... while you choose)
  words.json         word timestamps for that take
  deck.pptx          editable 9:16 or 16:9 deck, voiceover in the speaker notes
  short.mp4          the spec's size (1080×1920, 1920×1080 or custom), 30fps, H.264 with AAC audio
  build/             scenes/, timeline.json and fit.json (rewritten each run), stills/ (new frames are added, old ones stay)
  publish/           the post kit: captions, platform copy, blog draft and review pages (onair plugin's prepare skill)
```

The [new-project skill](plugins/oncue/skills/new-project/SKILL.md) sets up a media workspace instead: one `oncue-engine/` at the root and, for each video, a numbered folder `projects/<project>/videos/NNN-F-slug/` (`F` is `s` for a 1080×1920 short or `p` for a 1920×1080 presentation) holding these same files, with logos and fonts shared in `projects/<project>/assets/`.

`short.json` is the source of truth. To change the copy, edit it (or ask the assistant to) and rebuild; an edit made only in the `.pptx` leaves the deck and the video out of step.

### Your own recording

Record or generate the narration yourself and attach the MP3. Read it from the script (`node dist/cli.js script short.json`) word for word: each line is found in the transcript by its first word.

The animation is timed from a word-level transcript, not from the audio. With the supported ElevenLabs tools, the assistant can transcribe your MP3; otherwise supply matching word timestamps too. Put a `words.json` from any word-level transcriber beside `short.json`, in this shape:

```json
{ "words": [{ "text": "Ever", "start": 0.12, "end": 0.28 }] }
```

With neither, you still get the storyboard, the deck and a silent preview timed from an estimate.

### Make a video from a deck you already have

Have a finished PowerPoint, Google Slides or Keynote deck? Ask for a video of it:

> Make a narrated video from quarterly-review.pptx

The deck-to-video skill shows each slide exactly as you designed it, narrates it, and changes slide on the word that starts the next one. It takes a .pptx, an .odp or a PDF export; from Google Slides, use File → Download.

- **Your file is never changed.** The work happens on a copy in a separate project folder. The original's SHA-256 checksum and modified time are recorded in `source-manifest.json`, and every step fails if they move.
- **Narration comes from your speaker notes, as written.** A slide without notes gets a line drafted from what is on it. Notes that read like reminders to yourself ("Personal anecdote:") and words a voice would stumble on (`/model`, `200K`, `$0.00014`) are flagged, and you decide whether to have them rewritten as spoken lines. Every line waits in `narration.md`, and nothing is recorded, and no credits are spent, until you set `approved: true` there.
- **Slides are still pictures.** Animations and builds are not carried over; a slide's push or wipe transition is kept and anything else becomes a fade. Hidden slides are skipped. The video keeps the deck's shape, scaled to fit 1920×1080.
- **Rendering needs LibreOffice and poppler** (`brew install --cask libreoffice` and `brew install poppler` on macOS). LibreOffice substitutes missing fonts, so a PDF export is the most faithful input, though a PDF has no speaker notes. Without those tools, export the slides as images from your presentation app and pass the folder with `--pages`.

The same three steps by hand, from the engine folder:

```bash
node dist/cli.js import    deck.pptx --out deck-video    # pages/, slides.json, narration.md, source-manifest.json
node dist/cli.js narration deck-video --approved         # the script to record; fails until narration.md says approved: true
node dist/cli.js assemble  deck-video                    # deck-video/deck.mp4, or preview-silent.mp4 before any recording
```

Save the recording as `voiceover-01.mp3` with its word timestamps as `words-01.json` in the project folder (`recording-plan.json` lists the names when a deck needs more than one take).

### Run one stage at a time

Each stage is its own skill, so you can stop after any of them or start from an existing `short.json`.

| Skill | Ask for | You get |
| --- | --- | --- |
| [setup](plugins/oncue/skills/setup/SKILL.md) | "set up OnCue", "update OnCue" | The plugin version and how to update or share it; Node, ffmpeg, Playwright and ElevenLabs checked, the engine installed, and which outputs are ready |
| [new-project](plugins/oncue/skills/new-project/SKILL.md) | "set up a video project for Gleaner", "start the next short in this project" | A media workspace, a project folder and a numbered folder per video, with every file of a video beside its `short.json`, one shared engine and builds and renders gitignored |
| [explainer-video](plugins/oncue/skills/explainer-video/SKILL.md) | "make an explainer short about our CLI" | The whole pipeline, with check-ins at the beats and the voice |
| [director](plugins/oncue/skills/director/SKILL.md) | "direct a Short about our CLI", "you decide, run it on your own" | The whole video from one idea after a single kickoff interview: three options weighed at every choice, each pick logged with its reason and cost in `decisions.md`, every paid call budgeted under a credit ceiling (2,000 by default), and one stop at the end to review the render |
| [update](plugins/oncue/skills/update/SKILL.md) | "update 03", "update the pricing short", "update video 12 voice" | A voiced or rendered video found by its number or name, then re-rendered or given new beats or a new voice; narration edited after recording is named before rendering, and old outputs are kept in `previous/<date>/` |
| [series](plugins/oncue/skills/series/SKILL.md) | "start a series from 005", "add an episode to Built on cue about pricing" | A series guide written from a finished video, with its look, cover and art style, voice, sound effects and music copied from that video's files; then each new episode built from the guide, with a new cover picture in the series art style and an optional faint wash of that cover behind every beat |
| [codecast](plugins/oncue/skills/codecast/SKILL.md) | "make a video of PR 42", "explain this pull request as a Short" | A pull request read with the GitHub CLI and boiled down to the changes that matter (bots left out, reviewers as initials, secrets masked and flagged), told in the code walkthrough shape, with each change as a code beat: the removed lines fold away and the new lines type themselves in |
| [story](plugins/oncue/skills/story/SKILL.md) | "write a story about the storyboard editor", "write an energetic story that documents voiceover", "apply the feedback", "write a script for this story" | `story.md`: a 250 to 400 word narrative or a concise character-free direct promo brief, shaped by a purpose (inform, document, announce, promote) and a tone (energetic, calm, playful), published as a page for team comments with a prompt to copy for scripting it later |
| [research](plugins/oncue/skills/research/SKILL.md) | "suggest three Shorts about this tool", "fact-check the storyboard", "make beat 2 punchier" | `research.md` with ranked topics, sourced facts and visual ideas; narration rewrites shown before and after, applied only on your approval and never to recorded lines without naming the re-record cost |
| [deck-to-video](plugins/oncue/skills/deck-to-video/SKILL.md) | "make a narrated video from my deck.pptx" | An MP4 of your own slides, narrated from the speaker notes, with the original file unchanged |
| [storyboard-editor](plugins/oncue/skills/storyboard-editor/SKILL.md) | "let me edit my storyboard visually" | Browser editor for scene text, colors, theme, cue fields and beat ordering, with short.json import/export; optional hosted Sites workflow |
| [storyboard](plugins/oncue/skills/storyboard/SKILL.md) | "storyboard a 60-second Short for this plugin" | `short.json`, a beat list, preview stills or a Design canvas |
| [cover](plugins/oncue/skills/cover/SKILL.md) | "make a cover for this story", "make a YouTube thumbnail", "add motion to the cover" | A poster of the story in the project's own brand: the story's moment as art, a bold title and the brand mark, as PNGs for 9:16, 4:5, 1:1 and 16:9 and optional silent loops; works as a standalone promo, with or without a video, and the video can open on it |
| [illustrate](plugins/oncue/skills/illustrate/SKILL.md) | "illustrate this short", "make an illustrated short", "reshoot beat 4" | `shots.md` and full-frame `picture` beats the camera moves across, from generated art within a credit budget or your photos; only when asked, and never changes the narration |
| [visuals](plugins/oncue/skills/visuals/SKILL.md) | "add a diagram of how it works to beat 3", "use my screenshot in beat 4" | `image` beats from your screenshots, drawn diagrams, a generation tool or licensed pictures, with alt text, a cue word and credits; safe after the voiceover |
| [effects](plugins/oncue/skills/effects/SKILL.md) | "blur between scenes", "add a space backdrop", "make the arrow in beat 4 draw itself" | The edit in `short.json` (theme transitions, backdrop and glow, or `data-fx` motion and cue timing in html beats), checked; no narration changes, so safe after the voiceover |
| [motion](plugins/oncue/skills/motion/SKILL.md) | "show the steps flowing through a diagram", "count the numbers up" | A scene that keeps moving on the narrator's words (flow along a path, a camera through a diagram, count-up, one shape morphing into another), approved from stills and a preview, rendered to MP4 and played by a `clip` beat |
| [threejs](plugins/oncue/skills/threejs/SKILL.md) | "3D card entrances", "a subtle 3D background" | 3D effects on the cards themselves: `theme.transition` `3d` swings each scene in on a hinge and tips its cards up into place on their cue words, and `theme.backdrop` `drift` adds a quiet field of slowly turning points; no illustrations and no narration changes |
| [depth](plugins/oncue/skills/depth/SKILL.md) | "make a 3D explainer shot", "pull the model apart" | Lit, shadowed stills of a 3D model for `picture` beats, and orbit or exploded-view MP4 clips for `clip` beats |
| [preview](plugins/oncue/skills/preview/SKILL.md) | "preview it", "the review page is blank" | The review page with every beat's frame, time range and cue words, published for comments or served over local HTTP so the frames load |
| [voiceover](plugins/oncue/skills/voiceover/SKILL.md) | "use the free voice", "voice it with ElevenLabs", "change the voice" | `voiceover.mp3` and `words.json`: one free take from Kokoro, or two ElevenLabs takes to pick from, each with word timings |
| [music](plugins/oncue/skills/music/SKILL.md) | "add music to this Short", "find a calm track for the video" | Three CC0 or CC BY tracks from Openverse that fit the story's tone and run at least as long as the video; the one you pick is downloaded with its credit line and mixed under the voiceover, lowered while the narrator speaks |
| [foley](plugins/oncue/skills/foley/SKILL.md) | "add sound effects", "put a whoosh on the scene changes" | A small kit rendered with earshot on your CPU (a whoosh, tick, pop, title hit and success sound), placed by the engine on every scene change and cue word, over the voiceover and any music |
| [record](plugins/oncue/skills/record/SKILL.md) | "make a production record", "credits sheet for this video" | One page for a finished video: the original request, story, every beat with its time, voiceover, sound effects, music and credit line, and notes, built from the files beside `short.json` |
| [press-kit](plugins/oncue/skills/press-kit/SKILL.md) | "make a press kit for 012", "EPK", "promo kit" | The public face of a finished video: a committed `media-kit/` folder with a page, the logline, a synopsis, watch and channel links, the 16:9 and (for a Short) 9:16 covers, stills, a ready social post and credits, built from what already exists, at no cost |
| [critique](plugins/oncue/skills/critique/SKILL.md) | "critique this video", "what should I fix in 008" | A checklist of findings for a rendered video: the story against its facts, each beat's picture against its line, the music and the sound effects (from free local measurements, not by ear), each with severity, timestamp, a suggested fix and a redo line to paste; saved as `critique.md` and a private page, with nothing changed until you choose. The director runs it after every render; otherwise only when asked |
| [collect-videos](plugins/oncue/skills/collect-videos/SKILL.md) | "collect my videos", "save my videos before I delete worktrees" | Every finished render in every checkout and worktree under a folder, listed in a dry-run table, then copied into the video library on your yes; renders already there, byte for byte, are skipped |
| [vertical-deck](plugins/oncue/skills/vertical-deck/SKILL.md) | "make the 9:16 slides" or "make a 16:9 deck" | An editable .pptx, voiceover in the speaker notes |
| [animate-short](plugins/oncue/skills/animate-short/SKILL.md) | "render it, and animate the slides" | The final MP4, or a silent preview before audio exists |

## How it works

1. **Storyboard.** The assistant writes the beats into `short.json`: each beat's voiceover line, a scene (`hook`, `list`, `card`, `chat`, `steps`, `grid`, `media`, `image`, `picture`, `screen`, `code`, `html` or `cta`), and for each element the word it should enter on. It also sets the look: brand colours and fonts, and an optional `theme` for corners, type size, spacing, background and header, taken from your words, a DESIGN.md, design tokens, Figma, a reference image or a site, or found in an earlier Short, the project's stylesheets or host-specific Design Systems when their supported tool is available. See [the spec reference](plugins/oncue/skills/storyboard/references/spec.md).
2. **Voiceover.** Kokoro reads the script on your computer and reports when it says each word, or the ElevenLabs connector reads the whole script in one take for a consistent voice, then transcribes it with word timestamps.
3. **Deck.** The engine writes real PowerPoint text and shapes in your brand colours, on a 9:16 or 16:9 slide by the spec's orientation.
4. **Video.** Each scene is an HTML page stepped frame by frame in headless Chromium at the spec's size; a scene too big for its frame is shrunk to fit, with a warning, with entrances on cue words, a typing effect, spotlight glows, drawn lines, scene transitions and a progress bar. ffmpeg encodes the frames and lays in the voice, and a background track under it when you add one.

The worked example is a generic sample Short about OnCue itself: [examples/sample/short.json](plugins/oncue/engine/examples/sample/short.json). It uses `hook`, `list`, `card`, `chat`, `steps`, `grid`, `media` and `cta`, not `image`, `picture`, `screen`, `code` or `html`, and the default look, and ships without a voiceover, so its stills and video are timed from the script.

## Where your videos are saved

Renders are gitignored, so OnCue copies finished videos to one library outside the repository: `$ONCUE_VIDEOS`, or `~/Movies/OnCue` when it is not set. animate-short saves each final render as it finishes it.

A Stop hook also saves after each Claude turn, but only what the current session made or changed: a render, its cover, or its post kit. Older videos in the same folder are left alone. To save every finished video under a folder, such as before deleting worktrees, ask to "save all my videos", which runs the [collect-videos](plugins/oncue/skills/collect-videos/SKILL.md) skill. To turn the hook off, set `ONCUE_SAVE_VIDEOS=0` in the environment Claude Code starts with.

## Troubleshooting

| You see | Do this |
| --- | --- |
| The audio download is refused | Use setup’s recovery for the current host, or attach the MP3 and matching word timestamps. Claude network settings do not configure ChatGPT or Codex. |
| `Playwright is not installed` | In the writable `oncue-engine/` copy, install `playwright` with `--save-dev`. Install Chromium where downloads are permitted, or select an existing executable with `ONCUE_CHROMIUM_PATH`. |
| Chromium cannot launch | Check the actual executable, browser compatibility and session permissions. A package install alone does not prove browser readiness. An invalid override fails visibly; unset it to restore Playwright’s default. |
| An `ENOENT` error naming `ffmpeg` or `ffprobe` | Install ffmpeg so both are on `PATH`. |
| `Font file missing` | A font in `brand.fonts` is not installed: `npm install @fontsource/<name>` in `oncue-engine/`. If it is installed, it lacks a weight the video uses (400, 600, 700 and 800 for `sans`; 400 and 600 for `mono`), so pick a font that has them. |
| `Line N (...) not found in the transcript` | The narrator changed that line's first word. Make its `vo` match what was said, or transcribe again. |
| `cue word "..." not heard in this line` | That element is spaced evenly instead of landing on its word. Change its `cue` to a word the narrator said. |
| `Pass --words and --audio together` | The transcript must be of that audio, so pass both or neither. |
| Text hidden behind the Shorts buttons and captions | Portrait layouts keep content out of the bottom ~350px of the frame and the bottom 1.4 inches of the deck; don't move it there. |
| `short.json format.width: must be even` (or `between 320 and 4096`, or `at most 2.4×`) | H.264 needs even sizes, and the layouts need a sensible shape. Use 1080×1920 or 1920×1080; square and 4:5 sizes use the portrait layout, which leaves less room, so dense scenes shrink. |
| `warning: scene N (...) shrunk to ...` | That scene had more than fits its frame, so it was scaled down. Cut its copy (fewer items, shorter titles) to show it full size. |
| `note: the deck is ... applies to the video only` | The deck is drawn for 9:16 and 16:9 only: landscape specs get 16:9, portrait and square ones 9:16. The video keeps the exact size. |

## The engine

The typed engine lives in [plugins/oncue/engine](plugins/oncue/engine). The skills copy it into your working folder and run it there:

```bash
node dist/cli.js check  short.json                       # validate; print the layout, beats and estimated length
node dist/cli.js check  short.json --words words.json   # also name each beat whose narration differs from the recording; exits 1 if any
node dist/cli.js script short.json                       # the voiceover script
node dist/cli.js deck   short.json --out deck.pptx
node dist/cli.js stills short.json --words words.json --audio voiceover.mp3
node dist/cli.js video  short.json --words words.json --audio voiceover.mp3 --out short.mp4
node dist/cli.js video  short.json --words words.json --audio voiceover.mp3 --music music.mp3   # with background music
node dist/cli.js video  short.json --words words.json --audio voiceover.mp3 --foley foley.json   # with sound effects
node dist/cli.js cover  cover.json [--formats 9:16,16:9] [--motion]                         # a story cover: PNGs, and loops with --motion
node dist/cli.js art    short.json --shot "a runner at dusk" [--frame cover]               # the prompt for one generated picture, from brand.art
```

Without `--words` and `--audio`, timing is estimated from the script and the video is a silent preview. Outputs go to `build/` beside `short.json`; `deck` and `video` take `--out` to write elsewhere. `stills` and `video` also write `build/fit.json`, each scene's `scale` (1 unless the fit guard shrank it) and whether it `fits`.

### Background music

`--music` mixes a track under the voiceover. The engine never downloads music: the [music](plugins/oncue/skills/music/SKILL.md) skill finds and fetches a CC0 or CC BY track on Openverse after you pick it, or you supply your own file. The mix, with levels from renders:

- The track is normalized to -36 LUFS, and a sidechain compressor lowers it about 7.5 dB more while the narrator speaks. The first default, -26 LUFS, sat about 12 dB under the test narrator and was too loud in two real videos. A render of a pink-noise track under a synthesized narrator (-19.2 LUFS) measured the bed at -26.2 LUFS with -26 and -36.2 LUFS with -36, so it is 10 dB quieter and the encoded peak stayed at -1.7 dBFS. The 7.5 dB duck and the 12 dB figure are from the earlier real-narrator renders; the narrator-relative gap at -36 was not re-measured on a real voice.
- It fades in over 1 second and out over the last 1.6 seconds, and loops when it is shorter than the video, with a warning.
- The voice keeps its level (-15.8 dB mean with music against -15.9 dB without), and a limiter keeps the encoded peak at or below -1 dBFS, also with a voice that peaks at -0.5 dBFS.
- Without `--words` and `--audio`, the result is a music-only preview, `build/preview-music.mp4`, so it never overwrites a silent preview.

To try it on the bundled sample Short, run `npm install` in the engine folder, then `npm run example:check`, `example:deck`, `example:stills` or `example:video`. The results land in `examples/sample/build/`. `npm install` leaves out Playwright, an optional peer dependency, so run `npm install --no-save --save-dev playwright && npx playwright install chromium` before `example:stills` or `example:video`. Those flags install it on npm 12 too without editing the shipped `package.json`. Any later `npm install` removes it again, so repeat the command after one. `example:video` also needs ffmpeg, and writes a silent preview because the sample has no voiceover.

To use an already installed Chromium, set `ONCUE_CHROMIUM_PATH` to its verified absolute executable path for the session. This applies to stills, video and the visuals skill’s diagram recipe. Playwright must still be installed, and the executable must be compatible with it. An unset or empty value keeps Playwright’s default; an invalid path fails instead of silently falling back. `PLAYWRIGHT_BROWSERS_PATH` selects a cache directory and is not an executable override.

Video frames are drawn on several browser pages at once: half the CPU cores, at most 4. Set `ONCUE_CAPTURE_PAGES` to a whole number from 1 to 16 to change that; `1` draws one frame at a time, as before. A few frames can differ from a one-page render by a few levels of brightness, because Chromium carries a trace of the previous frame into the next one.

To work on the engine, run `npm install` and then `npm run build` in its folder. Sources are strict TypeScript in `src/`; the compiled `dist/` is committed so the skills run without a build step.


### Sound effects

`--foley foley.json` lays short effects on the video's moments. The engine never renders a sound: the [foley](plugins/oncue/skills/foley/SKILL.md) skill renders a kit once with [earshot](https://github.com/Leonxlnx/earshot) (MIT; the sounds belong to whoever renders them), and `foley.json` names each role's file, level, sync point and filters.

- A whoosh's loudest moment lands 0.1 s after each scene change, in the middle of the fade; ticks, pops and hits land on their cue words. The defaults are sparse, and the same role never plays twice within `minGap` (0.25 s). `slots` and `beats` in `foley.json` change or silence any of them.
- Every take gets a 5 ms fade in and a 60 ms fade out, and a role can be low-passed and cut short: a full-band whoosh read as a scratch on scene changes in testing, and so did loud hits squashed by the limiter, so the presets keep effects 8 to 12 dB down.
- The effects are mixed over the voice and the music bed without normalizing (the voice keeps its level) and limited to -1.5 dBFS. Placements follow the timeline on every render and are listed in `build/foley-takes.json`.
- Without a voiceover or music the result is `build/preview-foley.mp4`.
## Development

```bash
npm ci                    # install the marketplace validator dependency
npm run validate          # manifests, skill requirements/wording, recursive links, validator fixtures, Claude validation
npm run engine:typecheck  # strict TypeScript check of the engine
npm run engine:test       # node:test suites; the browser ones skip locally without Chromium, but CI installs Chromium and ffmpeg and sets ONCUE_REQUIRE_BROWSER=1, so there they must run
claude plugin eval plugins/oncue --scaffold --allow-tools Write Edit --trust-plugin   # scored skill evals; run locally before a PR
```

The skill evals in `plugins/oncue/evals/` run real Claude sessions against fixed project folders and a model grades them, so they spend usage and need a Claude login: run them locally, not in CI. `--scaffold` copies each case's fixtures into its workspace; results land in `plugins/oncue/evals/results/`, which git ignores.

The plugin version lives only in `plugins/oncue/.claude-plugin/plugin.json`.

## Publishing with OnAir

OnCue stops at `short.mp4`. A second plugin in this repository, [OnAir](plugins/onair/README.md), publishes a finished video: it builds a post kit (captions, platform copy, credits) and uploads to YouTube as Unlisted or fills an Instagram Reel, with a yes from you before anything goes public. Install it with `/plugin install onair@oncue`. It has its own [changelog](plugins/onair/CHANGELOG.md) and `onair-vX.Y.Z` tags.

## Visual storyboard editing

Ask “design my storyboard” or “open a visual storyboard editor for this Short.” Explicit surface choices come first, followed by an existing project editor. Otherwise the workflow defaults to Sites in ChatGPT, local project review in Codex, or a Design canvas in Claude, only when the corresponding capabilities are available. Missing capabilities fall back to local HTML or a beat table and JSON, with the limitation stated. Planning-only requests do not create an editor.

In Codex, [project review](plugins/oncue/skills/storyboard-editor/SKILL.md#project-review) opens the selected spec on loopback with locked narration and beat order. Refresh preview for engine stills, edit scene copy, save the validated draft and refresh before approving. This requires a working engine and Chromium.

For standalone editing, the `storyboard-editor` skill provides a self-contained HTML editor you can open locally. In ChatGPT sessions with Sites available, ask for a hosted storyboard editor; the skill follows the installed Sites workflow. Hosting is optional and does not require embedding your storyboard in a public page.

Import `short.json`, select a scene, and edit its existing fields, brand colors, format and theme. Unlock narration and beat order to reorder, duplicate or delete beats; recorded narration may then need re-recording or re-alignment. Export JSON to save: edits stay in browser memory, with no autosave or server storage. Pictures selected for previews are not packaged with the export; retain their relative asset paths.

The editor previews supported layouts approximately. It does not support arbitrary positioning, custom HTML scenes, or importing freeform designs. Run the engine's `check` and render stills from the exported spec before approving the design. The local editor is browser-tested. A private Sites deployment succeeded, but hosted sign-in and import/edit/export testing remain incomplete.

## Settings pane in Claude Code

In Claude Code, run `/oncue-settings path/to/short.json` (no path: `short.json` in the working folder, or else the most recently changed `short.json` up to four folders below it, skipping `node_modules`, `build`, `dist` and hidden folders). A pane opens beside the chat with the spec's format, all eleven theme keys, the voice, and the brand name, logo, colours and fonts. A pick or an Enter writes that one field back to `short.json` and runs the engine's `check`. Picking a voice records nothing and charges nothing; when the video already has a recording, the pane says a new voice means recording and rendering again. Render stills runs `stills`, with `words.json` and `voiceover.mp3` when both sit beside the spec. The beats are listed by kind only: narration, beat order and cue words are neither shown nor edited. Each edit replaces the file in one step, so nothing reads it half written. If the file changed since the pane read it, the edit is refused and the pane reloads. That check is not atomic: a change that lands between the check and the write is overwritten. The pane runs the plugin's own engine; set the `enginePath` option in `/config` to use another copy, such as a workspace engine from new-project. An installed plugin's engine has no packages of its own, so when a run fails for a missing package and `oncue-engine/` in the working folder has its packages installed, the pane offers a Use workspace engine button: pressing it runs the same command again with that engine, and later runs keep it.

## Changelog

### 2.68.0 (2026-12-28)

- New `motion` skill: a scene that keeps moving as the narrator speaks, such as steps flowing through a diagram, a camera moving through it, numbers counting up or one shape changing into another. It is a small web page photographed frame by frame into an MP4 that a `clip` beat plays, with stills, a preview with the voiceover and an estimated render time before the full render, and a layout check for text off the frame, crossed by a line or where the Shorts buttons sit. Needs nothing new installed.
- `motion`, `update` and `animate-short` name each motion scene that no longer matches after new word times, another size or new brand colors, before rendering.
- One browser search for the engine, `motion` and `depth`: `ONCUE_CHROMIUM_PATH` if set, then Playwright's browser, then the installed Chrome or Edge. A Playwright browser that is present but cannot start now falls back too, and the error lists what was tried and the one next step.
- `depth` clips now name their color standard, so their colors look the same in every player.
- One-time browser setup: `npm run setup:browser` in the engine folder installs Playwright and downloads Chromium, and the setup skill runs it, so nothing is installed in the middle of a render. Playwright 1.48 or newer is now required.

### 2.67.0 (2026-12-25)

- The cover skill now asks who makes the picture, once the shot is agreed: ElevenLabs, Opus 5.6 or your own photo. It recommends ElevenLabs for any person, animal or character, and Opus 5.6 for inanimate objects and graphics. Naming one in the request skips the question, and a revision keeps the last choice. The choices live in one list, `skills/cover/references/art-makers.md`, so another maker is one more entry.
- Opus 5.6 draws in one helper with a short handoff, so the session keeps its own model and the drawing stays out of the conversation. It uses model tokens and no ElevenLabs credits. ElevenLabs stays a direct tool call after a yes to the estimate.
- New `cover-artist` helper with only the four tools a drawing needs. In one measured run a drawing took about 12,000 tokens, while starting a general helper took about 65,000 and a helper with few tools about 14,000.
- New `skills/cover/scripts/svg-to-png.mjs` turns the drawn SVG into the PNG a cover takes.
- Animals now follow the same rule as people: they are never drawn by hand unless the person asks for that after being told it will look worse.
- Director asks who makes the cover's picture at kickoff, never midway.

### 2.66.1 (2026-12-24)

- After an ElevenLabs recording, OnCue now writes the voice and model in the video's `NOTES.md`, so the next video in the project keeps the same narrator. Before, only the provider was saved.
- Opening a skill with a file path no longer puts that path where a price of zero should be, in `voiceover`, `explainer-video`, `director` and `deck-to-video`. The validator now rejects a dollar sign before a digit in a `SKILL.md`.

### 2.66.0 (2026-12-23)

- New free voice: Kokoro runs on your own computer with Node alone, with no account and no charge. `skills/voiceover/scripts/kokoro.mjs` installs it once (about 350 MB, into `~/.oncue/kokoro`), then `speak` writes the same `voiceover.mp3` and `words.json` as before. Word times come from the voice model, so nothing is transcribed. Direction tags such as `[excited]` are removed, never spoken.
- OnCue now asks which voice to use, once, before any audio is made: Kokoro, ElevenLabs or your own recording. The answer is saved in `short.json` as `voice.use`. With no preference it uses Kokoro and says so. Projects and series that already use ElevenLabs keep it, and its steps are unchanged.
- `short.json` takes an optional `voice`: `use`, and `say` for spellings only the free voice reads. The `/oncue-settings` pane has a Voice section that writes `voice.use`.
- A video with the free voice makes no paid call at any stage, in `explainer-video` and `director` alike, unless you ask for generated pictures. New page: [Make it free](docs/make-it-free.md).

### 2.65.0 (2026-12-23)

- Cover, illustrate, visuals and html beats now decide who makes a picture by what it shows. Objects and graphics may be drawn by the model as SVG, free. A picture with any person or character goes to an image-generation engine or uses a supplied picture, and is never drawn by hand unless the person asks for that after being told it will look worse.

### 2.64.0 (2026-12-22)

- New depth skill: real 3D for explainers. Strict TypeScript scripts render STL models (from 3D Builds or elsewhere) with studio light, soft shadows, an orbit and an exploded view, as PNG stills for `picture` beats or as an MP4 clip. Uses no paid credits.
- New `clip` beat: a local MP4 fills the frame and plays behind a title, caption, up to four cards or custom html, each on its cue word, then holds its last frame. The deck shows the last frame with the words over it. A clip beat needs ffmpeg and ffprobe, even for stills.

### 2.63.0 (2026-12-21)

- The press kit is now a plain `media-kit/` folder beside `short.json`, meant to be committed, instead of `build/press-kit.zip`: `index.html` shows the pictures in `covers/` and `stills/` by relative path, beside `synopsis.txt`, `social-post.txt`, `credits.txt`, `press-kit.md` and, when OnAir's draft is approved, `blog.md`. A rebuild replaces the folder, so stale stills or an old blog draft never stay.
- `press-kit.md` and the page end with "Where to watch and follow": each public post by platform, and the channel or profile of each platform with a public post, the YouTube channel from the `handle` in the project's `onair.json` and any other from a recorded `url`. Unlisted posts and their channels never appear; a missing channel address is named, never guessed.

### 2.62.0 (2026-12-20)

- New press-kit skill: the public face of a finished video. `presskit.mjs build <folder>` writes a page from the OnCue page template (title, logline, a synopsis written to `press-kit.md`, public watch links from `publish/log.json`, covers, up to six review stills, a social post with a copy button, credits) and `build/press-kit.zip` with the covers, stills and text files. It generates nothing and spends no credits, names any missing piece instead of showing "Not recorded", and never reads the notes, critique, decisions or review comments; lines with an open `[YOUR FACT]` are dropped.
- Covers always include 16:9, and 9:16 for a Short: a full cover render adds them to any `formats` list (`requiredFormats`/`coverFormats` in the engine). Both are crops of the same art, so they cost nothing. `presskit.mjs covers <folder>` reports a missing size, and the kit re-renders it from the existing art.
- The kit includes OnAir's approved blog draft (`publish/blog.md`) as `blog.md`, and otherwise points to OnAir's prepare skill, which drafts the post and drops it into an Astro or other Markdown site as an unpublished post. Stills come only from the current render (`build/timeline.json`), never from frames an earlier render left behind.
- The director builds the press kit after the critique, at no cost and with no extra stop, and shows it with the finished video.
- New `press-kit` eval and tests for the kit, its zip, its leave-out rules and the cover formats.

### 2.61.0 (2026-12-20)

- A new story in a project that has a series asks once whether it is part of one, listing the project's series by name plus "No, a one-off" as the default. Projects with no series never see the question, and the director asks it in its kickoff only when the project has a series.
- A series can be found from loose wording: "another one like 011" or "same as the last one" finds that video and uses its series. New `guide.mjs of <video folder>` returns the series a video belongs to (the one its `story.md` names, or the one it is the reference of), or none for a one-off.
- New `guide.mjs list <workspace>`: every series with its project, reference video and episode count, for "what series do I have". A project can hold any number of series.
- Visual notes record a `Story hash:` for the Story they were written for. When the Story changes afterwards, the story page marks the notes out of date, and the storyboard and illustrate skills ask before using them; `page.mjs visuals <folder>` checks it (exit 4 when stale). Refreshing them is text only.
- New `series-start-question` eval and tests for `list`, `of` and the stale check.

### 2.60.0 (2026-12-20)

- Stories now carry Visual notes: for each key moment, a suggested scene kind, where its picture comes from (your own screenshot or photo, generated, or none) and a text-only image prompt in the project's art style. Nothing is generated and nothing costs credits; the storyboard starts its scene kinds from them, and the illustrate skill seeds `shots.md` from the prompts, marked `planned`. The story page shows them.
- After the first draft is shared, the story skill asks an optional follow-up of at most three questions, only about gaps the story raised: a picture's source, a missing art style, or a moment to show or skip. It never re-asks a setting already decided, changes only the Visual notes, and is skipped for "just write it", director and unattended runs.
- A story for a named series reads that series' guide first: its shape, tone, purpose, length, art style and scene kinds count as settled, the image prompts follow its art style, and the story records `series` and `series_guide`. The script prompt passes the series on.
- New `story-visual-notes`, `story-follow-up` and `story-series` evals.

### 2.59.0 (2026-12-18)

- New news story shape for breaking and latest news, such as a product launch or release. The news is the main character, so no named person is needed. Only the headline and the sign-off are fixed; each story's middle is chosen from a piece pool (what happened, key details, why it matters, context, what's next, reaction). It carries one story in depth or a roundup (`news_stories`), with no fixed length per story. Real news (`news_kind: real`, the default) is researched before writing, every fact keeps its source and date, `news_as_of` records when it was checked, and each story's source line goes on screen. Made-up news (`news_kind: fictional`) skips research and is labelled satire or fiction in the logline, the social post and on screen. Pictures are the person's photos, generated illustrations captioned "Illustration", or a mix (`news_photos`, default `mix`), and the cover has no preset news style: the cover skill designs it from what the person describes, or their own image. Requests for news, the latest or a roundup rank it first; the interview asks only for story count and picture source, each with a default.
- New newsroom tone: crisp, neutral, news-anchor delivery that leads with the news, attributes every claim and avoids hype and anchor cliches. It is the news shape's default tone and is listed first for news in the interview; any other tone still works with news. Its voiceover notes ask for a clear, confident anchor voice at a brisk, steady pace.
- New `story-baseline-news` eval.

### 2.58.0 (2026-12-18)

- New critique skill: after a video is rendered it gives a checklist of findings, each with what is wrong, why it matters, severity, timestamp, a suggested fix and a redo line to paste. It judges the story against `story.md` and its facts, each beat's picture against its line, and the music and sound effects from free local measurements made by `scripts/measure.mjs` (loudness, true peak, silences, the voice over the music, each effect against the voice), and says they were not judged by ear. It writes `critique.md` beside `short.json` and a private page, makes no paid call and changes nothing until the person chooses. The director runs it after every render; a video made by hand gets one only when asked. Its page is built from `critique.md` with the shared page template by `node story/scripts/page.mjs critique <folder>`, like the story and decisions pages.
- Fix: a hook headline no longer runs its words together when they swell on its cue ("Hand it over." read "Handitover."). Each word's swell is capped so it grows at most 0.05 em into the space beside it; short words still swell to 1.12.

### 2.57.0 (2026-12-18)

- Every private page OnCue makes for a video is built from the one story page template, `story/references/story-page.html`, by `story/scripts/page.mjs`: the story page, the production record, the beat review page and the director's decisions page now share its look, light and dark toggle and structure, with their content unchanged. The template gained table, figure, sub-heading, code and "Not recorded" styles for those pages, and its copy button script runs only on pages that have the button. Each page has a Markdown copy beside `short.json`: `story.md`, `production.md`, `review.md` and `decisions.md`. The story page is built by the script instead of by hand, and `story.md` gains a `## Script prompt` section so the file and the page carry the same prompt. The director's ledger rebuilds the decisions page on every `decide`, and the director publishes it privately at the end of a run. The beat review page is rebuilt from the engine's stills by `preview/scripts/review.mjs`; the engine is unchanged. The production record no longer takes the brand's colors.

### 2.56.0 (2026-12-18)

- New director skill: hand OnCue one idea and a credit ceiling, answer one kickoff interview, and it makes every creative choice itself, weighing three options at each, logging picks in `decisions.md`, budgeting every paid call through a ledger script, and stopping only to show the finished render. The production record lists the decisions. Story, series, explainer-video and voiceover accept the director's approval handover, given at kickoff for one video; without it, the gates are unchanged.

### 2.55.0 (2026-12-17)

- Review project storyboards in a local browser with engine stills, validated scene text edits, backups and revision-specific approvals.

### 2.54.2 (2026-12-17)

- Prefer built-in artwork generation and reference edits in ChatGPT and Codex. Keep narration independent and ask before switching providers.

### 2.54.1 (2026-12-17)

- `check` now parses an html beat's markup instead of matching it against patterns, and allows only listed elements and attributes (layout, text, tables and static SVG). An event handler is refused however it is separated from the tag, `srcset` is refused, and `src` and SVG `href` values may not hide a remote address behind character references or backslashes. The video page is written from the checked markup, so it holds exactly what `check` allowed. An exported SVG's `xmlns` and URLs written as text, which the old patterns refused, are now allowed.
- Because of that list, `check` now refuses html beat markup that moves or plays by itself and used to pass: SVG `<animate>`, `<animateTransform>`, `<animateMotion>` and `<set>`, and `<marquee>`, `<video>` and `<audio>`. It also refuses an unquoted `data-cue` with no entry in `cues`, an empty `data-cue`, an empty `data-fx` and a `data-screen` attribute (the screen beat's own wiring), which passed `check` and then stopped the render.
- `check` refuses a card's `tags` or an html beat's `points` that is not a list of strings, and an html beat's `cues` that is not an object. Before, a string there passed `check` and crashed `deck`, `stills` or `video`.
- The record, series, codecast, music and voiceover scripts (`record.mjs`, `guide.mjs`, `digest.mjs`, `openverse.mjs`, `download.mjs`) run when launched through a symlinked folder. Before, they exited 0 having done nothing.
- `/oncue-settings` no longer writes a `short.json` the engine refuses: clearing `brand.name`, `brand.logo`, `fonts.sans`, `fonts.mono`, `deckFonts.head` or `deckFonts.body` is refused, and so is a `theme.wash` while no hook beat has `storyCover`.

### 2.54.0 (2026-12-17)

- `cover.mjs --write` and `art-beat.mjs --write` check the edited spec with the engine's `loadSpec` before replacing `short.json`. Before, `cover.mjs` could add `cover` to a hook that already has `storyCover`, and `art-beat.mjs` could turn the storyCover hook into an html beat while `theme.wash` was set; either left a `short.json` that `check` rejected. Now a failing edit prints the engine's message, exits non-zero and leaves `short.json` unchanged.

### 2.53.0 (2026-12-17)

- A new `screen` scene kind makes a software how-to readable in a vertical frame. It shows one uncropped screenshot whole, then on each `focus` cue word the camera zooms until that control's `box` spans half the area under the title on its tighter side (for a control wider than it is tall, a third of a 9:16 frame's width or more), or scrolls the page to it at the same size, and a ring draws around it once the camera settles; `mark: "tap"` adds a ripple. Boxes are in the screenshot's own pixels, and `check` fails naming the field when one runs outside the picture or a focus cue word is not in the beat's narration or comes before the previous focus's. `blur` boxes are blurred in the engine's copy of the screenshot before the stills, the video or the deck read it. The beat paints no background, so `theme.wash` shows around it, and `stills` and `video` now warn when an `html` beat covers the wash. The deck's slide shows the screenshot where the camera ends, with the last ring as a shape. `engine/examples/screen` is a worked example; the visuals skill routes screenshots of software to it.

### 2.52.0 (2026-12-17)

- Narration in any script times its scenes and cues. Before, a word with no a-z or 0-9 letters, such as Russian or Chinese, matched any word, so a scene could start mid-sentence in the beat before it and `check --words` passed a recording that said different words. Accents are dropped when words are compared, so "résumé" matches "resume" instead of "rsum". Chinese and Japanese, written without spaces, are compared a character at a time, so a transcript that splits a sentence into words still matches.
- A cue word with no letters or digits, such as `"—"`, now fails `check` instead of firing on the beat's first word.

### 2.51.0 (2026-12-17)

- codecast masks and reports a PGP private key block. Before, `-----BEGIN PGP PRIVATE KEY BLOCK-----` did not match, so the whole key could reach the on-screen code.
- codecast shows `@logins` in the description, reviews, review threads and commit messages as initials, and `code-digest.json` no longer records the pull request's branch name.
- A secret in a review, a review thread, the title or a commit message is now listed in `secrets`, not only masked.
- codecast masks more secrets: any value after a credential key in a `.env`, YAML, INI, TOML or similar config file, quoted or not, a quoted value of a few words with a digit in it, and GitLab (`glpat-`), Hugging Face (`hf_`) and Slack app (`xapp-`) tokens.

### 2.50.0 (2026-12-17)

- The Stop hook that saves videos now saves only what the current session made or changed: a render, one of its covers, or its post kit's `copy.md` or `log.json`, changed after the session's start, read from its transcript. Before, it saved every finished video in the working folder, including ones from earlier sessions. Older videos are saved by asking to "save all my videos" (collect-videos). `ONCUE_SAVE_VIDEOS=0` turns the hook off. `save-videos.mjs` takes `--since <ms>` for this.
- A save copies each video to `<name>.part` and then renames it, so a sweep stopped partway no longer leaves a cut-off `short.mp4` that later renders are saved beside.
- A lock left by a crashed save is moved aside before it is removed, so two saves waiting on it no longer both take it over.
- README: a new "Where your videos are saved" section.

### 2.49.0 (2026-12-17)

- A video render now stops with ffmpeg's error when ffmpeg exits partway, such as on a bad foley or music file or a full disk, or is not installed. Before, it waited forever at "frame 0/N" with the browser open.
- A project path that contains `#` now renders stills and video. Before, the browser read everything after the `#` as a link fragment and could not find the scenes page.
- An option given no value, such as `--shot --json` or `--out --motion`, no longer takes the next option as its value; the command reports the missing value instead.
- `stills --at` rejects a time that is not a number of 0 or more, naming it, instead of writing `frame-NaNs.png`. A recording whose length ffprobe cannot read stops the render with a message instead of producing a video of NaN frames.

### 2.48.0 (2026-12-17)

- The beats now pass a hard review gate before any voiceover, cover or other paid generation: the explainer-video skill shows the review page (`build/stills/index.html`, published or served by the preview skill) and waits for the person to approve the beats there. A contact sheet, a beat list in chat or a still sent as a file no longer counts as the review. The series, storyboard and preview skills point to the same gate.

### 2.47.0 (2026-12-16)

- A `projects/<project>/renders/<name>.mp4` render is now saved in its own folder, `<repository>/<project>/<name>/<name>.mp4`, with its covers and `<name>.md` beside it, instead of flat in the project folder. Renders already saved keep their paths; the sweep never moves files.

### 2.46.0 (2026-12-16)

- Every story now has a `Social post` section, a condensed one-paragraph post that says what the video is about, written from the finished Story and audited against Facts used. It is approved with the story and can serve as the video's description. The story template and the story skill's audit step are updated; stories already written do not gain the section until they are revised.

### 2.45.0 (2026-12-16)

- A render in the `projects/<project>/renders/<name>.mp4` layout now brings its cover when `projects/<project>/scripts/<name>/short.json` exists. `save-videos.mjs` saves that folder's `cover/cover-<format>.png` and `.mp4` files beside the render as `<repository>/<project>/<name>-cover-<format>.png`, because one library folder holds every render of the project, and writes `<name>.md`, the same index a `short.mp4` gets as `video.md`. The same rules apply: regular files only, checked against that folder, and a changed cover keeps the earlier one beside it. Renders already saved keep their paths, and the Stop hook picks up a cover added later. The publish inputs are still saved only beside a `short.mp4`.

### 2.44.0 (2026-12-16)

- The video library holds what OnAir needs to publish a video after its worktree is deleted. Each `save-videos.mjs --copy` run copies `short.json`, `words.json`, `music.json`, `research.md`, `story.md`, `build/timeline.json` and the post kit in `publish/` into the video's library folder. Only regular files in real folders are copied. An input the newer render's source lacks is removed from the library, but a `publish/log.json` already there is never removed, and it keeps the posts recorded there, so a video is not posted twice. The Stop hook also sweeps when a post kit's `copy.md` or `log.json` changes.

### 2.43.0 (2026-12-16)

- The video library now keeps each video's cover with it. `save-videos.mjs` copies the `cover/cover-<format>.png` stills and `.mp4` loops beside a `short.mp4` into that video's library folder, and a cover made after the video was saved goes in on the next sweep; the Stop hook now watches cover PNGs as well as `.mp4` files, so that happens by itself. A changed cover keeps the earlier one beside it, stamped like a render.
- Each video's library folder gets a `video.md`: front matter with the title, source folder, video and cover file names, and the story, storyboard review and production record links from `story.md` and `NOTES.md`, followed by the same as links, so a publish step can read one folder.

### 2.42.0 (2026-12-16)

- Story skill: every published story page is built from one template, `story/references/story-page.html`, in the OnCue site's look: black ink on white paper, a Georgia headline, DM Sans for reading, DM Mono labels, and rust only on links and buttons. It has a light and dark mode toggle that remembers the reader's choice where the browser allows storage. Stories no longer take a project's look.

### 2.41.0 (2026-12-16)

- Series skill: the faint cover background is now `theme.wash`, drawn by the engine, instead of `series/scripts/wash.mjs` multiplying the cover over the finished render. It no longer tints the cards, survives a re-render, and shows in the stills and the deck. `wash.mjs` is removed. A new guide records the reference video's `theme.wash`, and a guide that gives a strength such as 0.07 maps to `faint`.
- Update skill: a series episode re-renders straight to `short.mp4`; there is no wash step to run again. An older episode whose guide uses the background but whose `short.json` has no `theme.wash` gets it set from the guide first, so a re-render keeps the background.

### 2.40.0 (2026-12-16)

- Finished videos now save themselves. A Stop hook in the plugin's `hooks/hooks.json` runs after every Claude turn and copies any new finished render under the session's working folder into the video library (`$ONCUE_VIDEOS` or `~/Movies/OnCue`) with `save-videos.mjs --copy`, so a render is saved before its worktree can be deleted, with no sweep to remember. It fires on Stop rather than SessionEnd because a worktree's files are certainly still there at the end of a turn. It looks only inside a git checkout, never the home folder or a checkout the home folder itself is, and runs the sweep only when the `.mp4` files outside `node_modules/`, `build/` and the other skipped folders have changed since its last run there, so a turn with nothing new to save costs about the start of a Node process. While any `.mp4` there changed in the last minute (`$ONCUE_SAVE_SETTLE_MS`), as a render still being written in the background does, it waits for a later turn, so it never saves a half-written video. A sweep is stopped after a minute (`$ONCUE_SAVE_TIMEOUT_MS`). It prints nothing unless it saved a video, then one line per video; it never blocks a turn, always exits 0 and appends any error to `save-videos.log` in the plugin's data folder.

### 2.39.0 (2026-12-16)

- New collect-videos skill: "collect my videos" or "save my videos before I delete worktrees" sweeps every checkout and worktree under a folder (`~/repos` by default), shows a table of the finished renders it found and copies them into the video library only on a yes.
- `save-videos.mjs` now finds two more finished layouts: `projects/<project>/renders/<name>.mp4`, saved as `<repository>/<project>/<name>.mp4`, and `<folder>/<folder>.mp4`, saved as `<repository>/<path in the repository>/<folder>.mp4`. It skips `previous/`, `preview-*.mp4`, `short-silent.mp4` and `clean.mp4` as well as `build/` and `node_modules/`, and a render already anywhere in the library, byte for byte, is not copied again.
- `save-videos.mjs` is a dry run unless given `--copy`: it prints the table and copies nothing. animate-short passes `--copy` after every final render, so saving still needs no question.

### 2.37.0 (2026-12-16)

- Renders now outlive the checkout. After every final render, animate-short (and update) copies `short.mp4` to one video library outside the repository, `$ONCUE_VIDEOS` or `~/Movies/OnCue` by default, as `<project>/<video>/short.mp4` in a new-project workspace and `<repository>/<path in the repository>/short.mp4` elsewhere, the same from every worktree. A folder name over 40 characters is cut to its first 33 plus a dash and a 6-character hash, so it stays short and unique. A video already saved there is skipped, and nothing is overwritten: `short.mp4` is the newest render and every other render is kept beside it, stamped with its render time. Point the new `save-videos.mjs` script at a workspace, a repository or `.claude/worktrees/` to save every final render under it before a worktree is deleted. Previews in `build/` are never saved.

### 2.36.0 (2026-12-16)

- New `theme.wash` (`none` by default, `faint`, `light`): the story cover's art laid into the ground behind every beat, at 7% or 12% over the ground colour and cropped around the cover's `art.focus`. Cards, panels and full-frame beats stand over it, so the cards stay clean and the cover carries through the whole video. It is drawn by the engine, so it survives every re-render and shows in the stills and the deck, where it is every slide's background. It needs a hook with `storyCover`, and `check` says so otherwise. The `/oncue-settings` pane lists it.
- Cover skill: opening a video on its cover now offers the wash, and never adds the cover after the render with ffmpeg. A new step matches the video to the cover: it proposes `accent`, `highlight`, `panel` and `chip` from the cover's strongest colours as a before and after table, checks their contrast first, and changes `short.json` only on a yes, keeping the old colours in the project notes.

### 2.35.0 (2026-12-16)

- `/oncue:setup` now creates a `CLAUDE.md` in the project root, naming the engine folder, the `short.json` spec and the OnCue skills, and asks for links to your design system, brand guide, Figma files and voice guide. It writes only the links you give. An existing `CLAUDE.md` gets an `## OnCue` section appended and is never rewritten; one that already has the section keeps every link it has, and only gains the links you give.

### 2.34.0 (2026-12-16)

- New codecast skill: a video of a pull request. `codecast/scripts/digest.mjs` reads the pull request through the GitHub REST API with `gh` (description, diff, inline review threads, reviews, the commits made after the first review, checks), saves `pr.json`, `pr.diff` and `review.json` beside `short.json`, and writes `code-digest.json`: the few changes that matter, ranked by review discussion and size (tests, prose and version bumps count less), each as a code snippet with real line numbers. Bot reviews and comments, and any thread a bot started, are left out; people appear as initials only; lock files, generated and minified files and snapshots are skipped with a reason; anything that looks like a private key, token, password or credentialed URL is masked everywhere and listed so the developer can remove and rotate it.
- New code walkthrough story shape: the change is the main character, from the problem through each change, the reviewer's pushback and the code's answer, to the result and the pull request number. The digest is its only source of facts.
- Engine: new `code` scene kind, an editor card with a file tab, line numbers and built-in syntax highlighting. On `codeCue` removed lines tint red, are struck through and fold away, and added lines open and type themselves out character by character with a block caret, keeping their highlighting, then tint green. A snippet with no diff types every line in. `focus` lines get the spotlight on `focusCue` while the rest dim; `review` pins a comment as an initials badge on its line and a card under the editor. Code is set at 40 px down to 28 px, never smaller; longer lines are cut with an ellipsis. `check` and the render warn when a beat's typing would run past it. The deck draws the change as a still diff. Foley ticks when the code starts and pops on the review.

### 2.33.0 (2026-12-16)

- New series skill: make videos that look, sound and read alike. "Start a series from 005" writes a guide at `projects/<project>/series/<slug>.md`, copying the look, cover layout, art style (`brand.art`), voice, sound effects and music from the finished video's files, and marking anything missing as "Not recorded". "Add an episode to <series> about <topic>" finds the guide by name (several or no matches list every series and ask), makes the next numbered video folder, and runs the stage skills by the guide, stopping for the story, the beats, the cover pick, the music pick and any spend beyond the guide's cost per episode. Every episode gets a new cover picture in the series art style; art is never reused.
- The update skill re-runs the wash when it re-renders a series episode that uses it.
- `series/scripts/wash.mjs` lays a faint wash of the episode's cover art behind every beat after the opening: it crops the art around `art.focus` to the video's frame (art that is not square is filled to a square first, never stretched), lightens it to a strength such as 0.07 and multiplies it over the render from beat 2 on, keeping the audio.

### 2.32.1 (2026-12-16)

- Corrected invalid YAML in the explainer-video skill description. Marketplace validation now parses strict YAML for every skill in both plugins, retaining the metadata and host-independence checks.
- Stills, animated video, story covers and diagram screenshots share default-first Chromium selection. If Playwright's matched executable is absent, try existing browsers on PATH; explicit overrides remain authoritative. No automatic downloads or changes to account settings.
- Preserve the story shape catalog and review gates, and keep text planning, decks and supplied-audio workflows independent of optional browser and voice services.

### 2.32.0 (2026-12-16)

- New explainer story shape, OnCue's home shape for "explain X" requests: one idea made simple and still accurate. The idea is the main character, so no named person is needed. It opens on a hook whose angle fits the request (why it matters, how to, a tip, or the question people actually ask), recorded as `explainer_hook`, and ends on a takeaway the reader could repeat to a friend. Only those two are fixed: the middle is chosen per idea from a piece pool (plain picture, how it works, real example, why it matters, common mistake, tip), with plain words, terms defined on first use and any comparison's limit named. Requests to explain something rank it first in the interview; the inform purpose lists it first and document suggests it when steps need a reason. The storyboard keeps the hook, the chosen pieces in order, and the takeaway on its own beat.
- New `story-baseline-explainer` eval.

### 2.31.0 (2026-12-14)

- New `brand.art`: one art style per project for every generated picture (picture beats, art beats and story covers). Pick from `editorial-photo`, `flat-vector`, `clean-3d`, `line-art` or `print`, then add your own direction in `notes` and your own exclusions in `avoid`. It is saved with the brand, so every video and cover in a project shares it, and it round-trips through DESIGN.md's `oncue` block.
- Engine: `art <short.json|cover.json> --shot "<what it shows>" [--frame cover|9:16|16:9|1:1] [--json]` builds the prompt for one picture. It combines the style, your words, the brand colours, framing that leaves room for titles and captions, and a fixed avoid list that keeps out text, logos, interfaces and the tells of careless generated art: cartoon characters, airbrushed skin, warped hands, neon, lens flares and stock compositions. `--json` adds the list as a separate negative prompt. A cover inherits the project's style from `short.json`.
- Illustrate, visuals and cover build every generated picture's prompt with the `art` command, and ask for a style before the first generation when none is set.

### 2.30.0 (2026-12-14)

- A video can open on its story cover: `storyCover` on the hook beat names a `cover.json`, and the hook draws the cover in place of the built-in poster. The art fills the frame with the cover's motion as its camera, starting from rest on the first frame. The subject stands over the art, a scrim in the brand ground colour sits under the headline and sub, and the brand mark and kicker run along the top. The headline and sub keep their cues, and the fit guard shrinks a long headline. Inside the video the cover always wears the video's brand (a brand in `cover.json` applies to its stills only), and `check` reports its contrast and picture warnings under the hook's beat. The deck's hook slide carries the art, subject and words. `cover` and `storyCover` are exclusive.
- Cover skill: a new step opens the video on the cover when asked, setting the hook's headline to the cover's title.
- Story covers: the brand mark and kicker sit on pills in the ground colour, so they read on dark or busy art.

### 2.29.0 (2026-12-14)

- New cover skill: a story cover, a poster of the story rather than one template. It is built from layers (the art plate, an optional subject cut-out, the title lockup, a meta line and the brand mark) in the project's own colours and font, from `short.json`'s brand or its own for a cover with no video. The person describes the cover in their own words, and choosers (style, main image, mood, art source, formats, motion) fill the gaps. Art comes from generated pictures within a credit budget, the person's photos, or a placed picture from `shots.md`.
- Engine: `cover <cover.json> [--formats 9:16,4:5,1:1,16:9] [--motion]` renders the `cinematic` layout as a PNG per format into `cover/`, with a fit guard that shrinks a long title and warns. `--motion` adds a silent H.264 loop per format: the art pushes in or drifts and the subject floats, starting and ending on the still. `cover.json` is checked field by field, and warns on low title contrast, small art and a subject with no transparency. More layouts slot in under `style` without new art.
- Visuals: the hook poster is unchanged and still picked by `cover.mjs`; it now points to the cover skill for covers with art.

### 2.28.0 (2026-12-14)

- New vlog story shape: a creator tells the story in their own first person. Only the hook and the sign-off are fixed; the middle is chosen from a beat pool (what I built, what I'm thinking about, demo, example, hot take, honest moment, question to the viewer), weighted by a flavour: build log, thinking out loud, quick explainer or reaction. An on-screen host is optional (`host: none` by default), so a vlog plays as voiceover over the usual scenes; the storyboard marks each beat host or B-roll so a generated presenter can be added later.

### 2.27.0 (2026-12-13)

- New record skill: a production record page for a finished video, with the original request, the story, every beat with its time, the voiceover, the sound effects, the music and its credit line, and the notes. It reads only the files beside `short.json` and shows anything missing as "Not recorded". `scripts/record.mjs <video folder>` writes `build/production.html`, which the skill publishes as a page when the session can; otherwise `--format md` writes `build/production.md`.

### 2.26.3 (2026-12-13)

- Voiceover: the MP3 and word-timing downloads use a bundled Node script (`skills/voiceover/scripts/download.mjs`) instead of `curl`, so they no longer stop for a manual download where `curl` is not allowed.

### 2.26.2 (2026-12-13)

- Music: the default bed is now -36 LUFS, 10 dB quieter than -26. Two real videos had to be re-rendered with the level lowered by hand, since the engine has no flag for it.

### 2.26.1 (2026-12-13)

- Foley: an early hit trimmed at the front to land its peak on the cue gets a fresh 5 ms fade in, so it cannot click.
- Foley: `foley.json` refuses a peak-aligned role whose `maxSeconds` is not longer than its peak, which used to leave an empty take.
- Foley: `kit.mjs swap --gain` accepts only -60 to 12 dB, the range the engine loads.
- Foley: `kit.mjs make` and `swap` refuse a take whose peak falls past its role's `maxSeconds`, and leave the old sound and `foley.json` as they were.

### 2.26.0 (2026-12-13)

- New foley skill: sound effects for a Short or a 16:9 video. It renders a kit with earshot on the CPU (a whoosh, tick, pop, title hit and success sound, in a calm or lively preset), writes `foley.json`, and can swap any role for another earshot design.
- Engine: `video --foley <foley.json>` places each sound on its scene change or cue word (a whoosh's peak in the middle of the fade, ticks on cards, rows, steps and tiles, pops on chat turns, a hit on the hook's headline and a success sound on the call to action), mixes them over the voice and any `--music`, and lists every take in `build/foley-takes.json`. Without a voiceover or music it writes `build/preview-foley.mp4`. Videos without `--foley` are unchanged.
- animate-short, explainer-video and effects point to the foley skill.

### 2.25.0 (2026-12-13)

- New music skill: background music for a Short or a 16:9 video from Openverse. It turns the story's tone into a search, offers three CC0 or CC BY tracks at least as long as the video, with a link to listen to each, downloads only the one you pick, and writes its credit line to `music.json`. No-derivatives, non-commercial and share-alike tracks are never offered, because music under a video is an adaptation.
- Engine: `video --music <file>` mixes a track under the voiceover, normalized to a quiet bed, lowered while the narrator speaks, faded in and out, looped or trimmed to the video and limited to -1 dBFS. Without a voiceover it writes `build/preview-music.mp4`. Videos without `--music` are unchanged.
- animate-short, explainer-video and effects point to the music skill.

### 2.24.0 (2026-12-11)

- Add Promote with story-driven and character-free direct promotional shapes. Promo videos default to 30 seconds; requested settings take precedence.
- Require approval of the actual promotional story before scripting. Keep one CTA, sourced claims and explicit placeholders for missing proof, with an offer-led handoff for direct promos.
- Make the promotional behavioral evaluations runnable and cover all twelve original story shapes. Rendering and FFmpeg crossfade behavior are unchanged.

### 2.23.0 (2026-12-10)

- New illustrate skill: illustrated videos now have one skill that owns the shot list, `shots.md`, from the first plan to the last placed picture. Say "illustrate this short" on an existing storyboard, or "make an illustrated short" for a new one: it picks which beats become pictures (the hook, real commands and the `cta` stay as they are), plans each shot with its camera move and cue word, asks where the pictures come from, sources them within a credit budget or from your photos, and places them as `picture` beats. It changes a beat's scene, never its narration, so it is safe after the voiceover.
- Revise shots without redoing the rest: "reshoot beat 4 as a pull-out", "beats 3 to 5, warmer light" or "restyle the pictures" change only those rows and beats.
- The `shots.md` format is written down once, in `skills/illustrate/references/shot-list.md`, with a Status column (`planned`, `placed`, `kept as`) and the rule for matching a shot to its beat after beats move.
- The storyboard skill writes the beats and narration for an illustrated video and hands off to illustrate; it no longer writes `shots.md`. The visuals skill keeps `image` beats, the diagram and art lanes, the cover and the Truth rules, which illustrate applies to every shot. Explainer-video and update route illustrated work to illustrate.
- Skill evals: `storyboard-illustrated` becomes `illustrate-shots` and also checks the hand-off; new `illustrate-trigger` ("illustrate this short" loads illustrate, writes a shot list and changes no `vo`) and `illustrate-voiced-lock` (with a take recorded, every `vo` line is unchanged).

### 2.22.0 (2026-12-10)

- Illustrated mode, only when asked: say "make an illustrated short" and the story is told mostly in full-frame pictures that the camera moves across, between a presentation and a film. Presentation beats stay the default, and a video can mix the two (for example, picture beats for the story, then real `steps` and the `cta`).
- New `picture` scene kind: one PNG or JPEG fills the frame, cropped to it, and `camera` moves across it from the beat's start or from a cue word to its end: `move` is `in`, `out`, `left`, `right`, `up`, `down` or `still`, `amount` is `subtle` (6%), `medium` (12%, the default) or `strong` (20%). An optional `kicker`, `title` and `caption` sit low on the picture over a dark scrim, above the Shorts captions in portrait, each on its cue. The camera is a pure function of time, so stills and video stay deterministic. The video keeps pictures up to 2880 px for the zoom; the deck covers each slide with the picture cropped to the slide's shape, never stretched, with the words on a dark band.
- The storyboard skill plans illustrated videos as a shot list, `shots.md` (picture, camera move and cue word, on-screen words per beat), and never plans a screen's contents into a picture. The visuals skill turns the shots into `picture` beats: it asks each time whether to generate art, use the person's photos or mix them, sets a credit budget per video and stops before passing it, and keeps one style prompt for every picture.
- Picture beats hold still apart from their camera: the slow drift other beats get while held is off for them, so `still` stays still and a cued move waits for its word.
- Illustrated videos never render placeholders: the storyboard and explainer-video skills require every shot in `shots.md` to be placed before the deck or video. Photo shots are copied in with no connector or budget; only generated shots use the budget, style prompt and one flow. Shots quote their beat's opening words, and a picture is placed only after that quote still matches.
- The storyboard editor opens specs with `picture` beats.
- Engine tests for the picture kind (validation, cue slots, scenes page, deck, and the camera in the browser); skill evals `storyboard-default` (a plain request stays presentation) and `storyboard-illustrated` (a shot list with a camera move per picture shot).

### 2.21.0 (2026-12-10)

- Story shapes: a story's structure now fits the request instead of following one arc per purpose. A new `shape` setting picks from twelve files under `skills/story/references/shapes/`: problem and fix, before and after, mystery, told backwards, outsider's view, race against the clock, quiet win, letter or message, two paths, day in the life, mentor and learner, and first time through. Any style the person describes ("tell it as a weather report") is built from their words and recorded as `shape: custom` with `shape_notes`; it is saved as a new shape file only when the person says so.
- A short interview runs when the request leaves the shape, tone or purpose open: up to four multiple-choice questions, with the three best shapes for the subject and a reason for each. "Just write it", or a run with nobody to answer, skips it; the skill then picks the shape, says why in its first line, and names one or two others that would also fit.
- Stories in the same project avoid repeating the last shape and kind of opening.
- Purpose files now set the goal and the ending, and suggest shapes; the arc lives in the shape. A deadline, one turn and an opening struggle are no longer required of every story. Each tone file has its own example moment.
- `story.md` gains `shape`, `shape_notes` and `shape_reason`; the review page and script prompt show the shape. The storyboard skill follows the shape file's storyboard notes; stories without a `shape` script as before.
- Tone does not pick the shape: an energetic story gets its energy from pace, not a deadline, so race against the clock is picked only when saving time is the point.
- The story skill's description leads with its triggers, so a bare "write a story about X" loads it.
- Skill evals: `story-draft` now asks Claude to pick the shape and checks `shape` and `shape_reason`; new `story-shape-named` checks a requested mystery; new `story-interview` checks that a subject-only request asks about shape, tone and goal and writes no `story.md` first. All three score 1.0 over 3 runs.

### 2.20.0 (2026-12-09)

- New story skill: say "write a story about X" and get a real short story before any script exists. It is told in the third person about one invented, named person in one moment, 250 to 400 words whatever the video's length, with everything the subject does sourced from `research.md` or the project's own docs. A story that could be read out as the video's narration is treated as a script and written again.
- Two separate settings shape it. Purpose sets the arc: `inform` (the default), `document` or `announce`. Tone sets the voice: `calm` (the default), `energetic` or `playful`. Each is one file under `skills/story/references/`, so a new one is a new file.
- The story is saved as `story.md` beside `short.json` and published as a page for team comments. Comments are proposals: the skill lists them with the change it suggests and applies only what the person agrees to in the conversation. Only the person approves a story.
- Every shared story carries a script prompt with a copy button, a standalone prompt that starts the storyboard from the story in a new session.
- The storyboard skill reads `story.md` as its source: it takes the idea and the arc, writes new narration and keeps the story's logline, turn and ask. The voiceover skill picks its voice and pace from the story's tone. The explainer-video stage table and the new-project layout and notes checklist list the story.
- Skill eval `story-draft` in `plugins/oncue/evals/`, scoring 1.0 over 3 runs.

### 2.19.0 (2026-12-09)

- New update skill: say "update 03" or "update the pricing short" to change a video that is already voiced or rendered. It finds the folder by number or name across every project and asks which one when several match. A bare "update" asks what to redo (re-render, beats, voice, or beats and voice) and states the cost; a word in the request (`re-render`, `beats`, `voice`) skips the question. Old outputs move to `previous/<date>/` just before they would be overwritten.
- `check` takes `--words words.json` and compares every word of the narration with that transcript. It prints `narration: beat N differs: said "…" / written "…"` for each beat edited after recording, and `narration: recorded but in no beat, between beats N and M: "…"` (or `after the last beat`) for recorded words the script no longer has there: words cut from the start or end of a beat, or a beat removed or moved. Then it exits 1, and the summary line leaves out "OK.". Before, only a changed first word or an added beat was caught, at `stills` or `video`; any other edit rendered with the screen and the voice saying different things. It needs no `--audio`, and `--words` with no file is an error.
- Not reported as a difference: case, punctuation, numbers, percentages and dollar prices spelled out or in digits ("fifty percent" for "50%", "two point five" for "2.5"), words joined or split differently ("on cue" for "OnCue"), and one near-identical word (four letters or more, at most two letters apart, such as "plans" for "plan") in a beat of eight or more words. A reworded, added or removed word is always reported, in a beat of any length.
- A transcript word with no `text` now stops `check`, `stills` and `video` with a message naming the file, where it ended in a raw `TypeError` before.
- `check` without `--words` prints what it printed before, and `stills` and `video` timing is unchanged.
- The explainer-video, research, voiceover and storyboard skills point at the update skill and `check --words`.

### 2.18.0 (2026-12-08)

- Html beats no longer leave dead space under their content. `stills` and `video` now measure how much of the safe area's height each portrait html beat's content spans and write it to `build/fit.json` as `fill`. Below 0.9 they print `warning: scene N (html) spans N% of its safe area's height`. Text, pictures and anything with a visible fill or border count as content. Full-frame backgrounds and wrappers that paint nothing (no fill, transparent borders, a zero-alpha colour in any syntax) don't. The safe-area insets are resolved as lengths, so `calc()` and percentages work. Fixed scene kinds and landscape beats are not measured.
- The threshold comes from the Serve513 explainer: its top-stacked beats measured 0.51 to 0.86, and the same beats redesigned to fill measured 0.94 to 1.
- The storyboard spec reference has a new section, Fill the frame. It says to give each html beat one graphic that carries its line and takes the remaining height, lists graphics by kind of line, says never to add padding to `--safe-b`, and says to keep the lower background transparent so a backdrop shows through. The storyboard, preview and animate-short skills now redesign a flagged beat before showing the review page.
- New tests in `test/fit.test.mjs` check that a top-stacked beat is flagged over a full-frame background or inside an invisible stretching wrapper (plain, with a transparent border, or with a transparent `oklch` background). They also check that a beat filling its safe area is not flagged, including one drawn with only a left border, an opaque `rgb(255, 200, 0)` block, `calc()` or percentage insets, or beat css that targets bare `div`s, and that landscape beats are not measured.

### 2.17.0 (2026-12-07)

- Videos render faster. The engine drew one frame at a time on a single browser page. It now draws on several pages at once, half the CPU cores and at most 4, and hands the frames to ffmpeg in order. On an 8-core Mac the 81-second example rendered in 34s instead of 81s. `ONCUE_CAPTURE_PAGES` sets the number of pages, from 1 to 16; `1` keeps the old one-page capture, and any other value fails with a message. Stills still use one page.
- A few frames can differ from a one-page render by a few brightness levels, because Chromium carries a trace of the frame drawn just before into the next one. In the example, the largest difference was 26 of 255 on 17 pixels of one frame.
- If a scenes page times out while starting, the browser is now closed instead of left running. If a frame fails during a video render, ffmpeg is stopped and the browser closed before the error is reported; before, both kept running.
- A new test, `test/parallel-capture.test.mjs`, checks that frames reach ffmpeg in order, that no page draws two frames at once, and that bad `ONCUE_CAPTURE_PAGES` values are refused.

### 2.16.0 (2026-12-07)

- Every video gets its own cover. Before, every video opened on the same poster layout, only recoloured. The hook takes a new `cover` with three keys. `style` is the composition: `poster` (the old one and still the default), `blueprint` (a monospace headline on top and a small logo tile on a grid), `burst` (centred, with rays), `split` (a colour block over an ink headline on the ground) or `orbit` (oversized type with orbits off a corner). `fill` is `accent` or `ink`, and on ink the figure is drawn in a light tint of the accent. `flip` moves the figure to the other side: in portrait for every style but the centred `burst`, and in landscape for `poster` and `split`. Portrait and landscape frames each have their own layout per style; square frames keep the compact poster and draw the new figures smaller. The figures move after the cover frame, because `data-spin` now takes a speed, so rays, squares and orbits turn at their own rates. The deck's hook slide is unchanged.
- A new script, `skills/visuals/scripts/cover.mjs`, picks the cover from the prompt the video was asked for. The prompt's words pick the style, and a hash of the prompt picks the fill and side, so the same prompt always gets the same cover. `--write` sets it in `short.json`, and `--out` renders the cover frame as a PNG from a scratch copy. The visuals skill documents it, and the explainer-video skill runs it after the beats are approved.
- `engine/examples/covers/` has four covers made from the prompts of a real session, and a new test, `test/visuals-cover.test.mjs`, covers the spec checks, the choice from the prompt, `--write` and the rendered fill.

### 2.15.3 (2026-12-07)

- The visuals skill's diagram and art lanes work on an installed plugin. `diagram.mjs` and `art-beat.mjs` loaded the engine bundled beside the skill, which never has `node_modules`, so both stopped with "Cannot find module 'sharp'". They now use the engine folder they are run from, the workspace `oncue-engine/`, and stop with a message naming the folder when run anywhere else. The skill now runs them as `node <skill folder>/scripts/…` from that folder.
- `check` refuses a storyboard that `deck`, `stills` and `video` would crash on. `loadSpec` now checks each built-in scene kind's required fields (for example a `list` beat's `items`, each item's `icon` and `title`, a `card` beat's `card.rows`, an `image` beat's `kicker` and `title`, a chat turn's `from`), that optional text such as `sub` or `desc` is a string, and every cue's shape (`word`, a whole number `nth` from 1, a numeric `offset`), and names the field to fix. Before, such a spec passed `check` and then crashed with "Cannot read properties of undefined". What rendered before still passes: `null` counts as unset, and an empty list is allowed for every kind but `steps`. The one new refusal of a spec that rendered is an `nth` written as a string, such as `"2"`.
- `npm run validate` fails when `plugin.json`'s version has no `### X.Y.Z` changelog heading in README, so a version bump cannot reach `main` without release notes.
- Docs: the voiceover skill names the ElevenLabs connector's real upload tools; the README says a deck's push and wipe transitions are kept, lists `html` among the scene kinds, and says the sample skips `image` and `html`; the spec reference documents the reserved `data-cue="line"`.

### 2.15.2 (2026-12-07)

- The person now sees the review page before approving the beats and again after the voiceover. The storyboard skill used to say only to make a contact sheet and "show it", so a run could look at the frames itself, ask for approval, and never open `build/stills/index.html`; the preview skill was reached only at render time. Storyboard, explainer-video and voiceover now open the page with the preview skill (published, served over HTTP or opened in the system browser) once stills render, republishing to the same URL after the voice-timed stills, and ask for approval only once it shows every frame or no route works They show the page that run just wrote rather than rendering again, so an older recording or take named in the project notes cannot replace or delete it.

### 2.15.1 (2026-12-06)

- The `/oncue-settings` pane's Render stills and Check no longer dead-end on an installed plugin. Its own engine copy never has `node_modules` (setup never installs into the plugin cache), so every run failed with "cannot load sharp". When `oncue-engine/` in the working folder has its packages installed, the pane now shows a Use workspace engine button (hotkey `w`) beside that error. Pressing it runs the failed command again with the workspace engine and keeps that choice for later runs. If that folder later loses its packages, the choice is dropped and the plugin's own engine runs again, so the button can come back. The workspace engine still never runs unasked, and a set `enginePath` option still wins. A new hook test covers the press, the rerun and the next Check.

### 2.15.0 (2026-12-06)

- The video's first frame is now a finished cover. Players show frame 0 before play, and it used to catch the first beat before anything had entered: an empty background with a fading headline. Now every element of the first beat that is not tied to a cue word (logo, kicker, title, hook headline, an html beat's uncued parts) is fully shown from frame 0; cued elements still enter on their word.
- The hook beat is redesigned as a poster that works as that cover. The brand `accent` fills the frame, with every graphic in a tint of `ground`: two thin rings and a dashed ring that turns slowly, the logo on a `ground` disc at their centre, a dot grid, a band of diagonal stripes along the bottom, and a pill with `brand.name` at the top. The headline is larger (128 px on the stage, up from 104), left-aligned and set in `ground`, and each `{accent}` word gets a highlighter mark that sweeps in on `headlineCue`. Text is `ground` on `accent`, the same pair as `accent` text on `ground`, which `check` already warns about below 4.5:1, so a brand that passes that check passes on the poster too, in either colour mode. Portrait, landscape and near-square frames (under 3:2 either way, such as 1080×1080 or 1200×1080) each get their own arrangement. No `short.json` field changed, and the deck's hook slide is unchanged.
- The poster moves once the video starts, and every motion is at rest at 0 s, so the cover frame is unchanged: two rings ripple out from the logo disc and fade (every 2.4 s, the second from 1.2 s), the stripe band drifts sideways, the dashed ring turns, and on `headlineCue` the headline words swell and settle one after another while the logo disc gives one bounce.
- New effect `data-fx="pulse"`, usable in html beats too: the element stays shown, then swells and settles on its cue. It is emphasis, not an entrance. New scenes-page attributes `data-spin` (turns with time), `data-pan` (slides its background with time) and `data-ripple` (spreads and fades on a 2.4 s cycle); each is a pure function of time, like `data-float`.
- The landscape "stays inside the frame" test now skips the hook's `.poster` layer, a full-bleed background that bleeds off the edges on purpose; the hook's text is still checked. Nine new browser tests cover the cover, the poster and its motion, and a validation test accepts `pulse` in an html beat.

### 2.14.4 (2026-12-06)

- `/oncue-settings` pane: every field row (size, width, height, the ten theme selects, brand name, logo, fonts and colours) now has a blank line under it, so rows no longer touch. Layout only; the controls keep their keys and nothing about what a pick writes to `short.json` changes.

### 2.14.3 (2026-12-06)

- `/oncue-settings` pane layout: Render stills, Check and Reload now sit under the header instead of below every field. The result of a check or stills run is one line: the verdict, with a count of any warnings the engine printed after it, and a Show details button (`d`) that opens the full output. Details close again when a new run starts or another file opens. Long paths are cut from the start so the file name stays visible. Format, Theme and Brand are bordered sections, terminal labels line up in one column, and brand colours sit in two columns with a swatch beside each valid hex. Six new mod tests cover it.

### 2.14.2 (2026-12-05)

- `/oncue-settings` now opens a path picked as a file mention. The app puts an `@` in front of a file picked in the prompt, and the pane looked for a file whose name began with that `@`, so `/oncue-settings @projects/oncue/scripts/002/short.json` replied "No ... here" for a file that was there. The leading `@` is now dropped. One new mod test covers it.
- When the engine is missing a package, the pane now says it is not installed and names the package, instead of a stack trace that cut off the package's name. The desktop app's copy of the plugin can ship without `node_modules`, so `check` there failed with a `MODULE_NOT_FOUND` trace for `sharp`. If an installed `oncue-engine/` sits in the working folder, the message suggests setting the `enginePath` option to it. The pane never runs that folder on its own, because it is the repository's code. Two new mod tests cover it.

### 2.14.1 (2026-12-05)

- `/oncue-settings` with no path now finds a spec that is not in the working folder: it opens the most recently changed `short.json` up to four folders below, skipping `node_modules`, `build`, `dist` and hidden folders, and says when it picked one of several. The search lists at most 400 folders and says so when it stops there, whether or not it found a spec. Before, a bare command in a media workspace, where specs sit in `projects/<name>/<NNN>/`, replied "No short.json here" and opened no pane. Seven new mod tests cover it.

### 2.14.0 (2026-12-05)

- New settings pane for Claude Code: `/oncue-settings` opens a pane that shows a `short.json`'s format, brand and theme, writes each edit back to the file, refuses an edit when the file changed since it was read (a change landing between that check and the write is still overwritten), and runs the engine's `check` and `stills`. It is a hooks module (`hooks/register.tsx`) in this plugin, with eleven tests run by `claude plugin test plugins/oncue`.

### 2.13.0 (2026-12-05)

- The visuals skill gains two lanes that write `html` beats, so a picture animates on cue words and fills the frame instead of sitting letterboxed in an `image` beat. `skills/visuals/scripts/diagram.mjs` turns a grid, list or steps beat into a diagram that strokes one branch per item on that item's own cue word (fan-out for grid and list, a flow for steps), laid out for portrait and landscape from one set of numbers so each branch ends at its row. `skills/visuals/scripts/art-beat.mjs` places a local image as a full-frame background behind a hook or cta beat's own text, re-encoded to a JPEG of at most 1600 px and refused over 150 KB. Neither changes a `vo`. The skill tells the model to estimate and ask before spending ElevenLabs credits on art; the research skill's Visual ideas table gains a Lane column.

### 2.12.0 (2026-12-05)

- The threejs skill now puts 3D on the cards themselves instead of drawing illustrations. New `theme.transition` `3d`: each scene swings in on a hinge in depth as the previous one swings away, and every card that enters with `up`, `left`, `right` or `pop` tips in from a 3D angle on its cue word and settles flat. New `theme.backdrop` `drift`: a sparse field of points turning slowly behind fixed cards, with no camera travel, cue pulse or card tilt. Both stay a pure function of time.
- Removed the threejs recipe scene (`skills/threejs/assets/scene.html`) and its `scripts/render.mjs`: the skill no longer renders hero, network, stack, bars, burst or wave PNGs for image beats.

### 2.11.1 (2026-12-05)

- Fixed: an `html` beat element with class `b1`, `b2`, `b3` or `blob` no longer picks up the background glow's size, position and opacity (a full-frame `b3` shrank to 620px and faded to 0.048). The engine's glow now uses `oc-blob` and `oc-blob-1` to `oc-blob-3`, so class names in an `html` beat are the author's own, as `spec.md` promises. Frames are unchanged.

### 2.11.0 (2026-12-02)

- New threejs skill: Three.js recipes for beats and screens (hero object, connected network, layer stack, data bars from real numbers, particle burst, rolling wave) in one sample scene, `skills/threejs/assets/scene.html`, and `scripts/render.mjs`, which renders a chosen frame to a PNG for an `image` beat, styled from `short.json` when its path is passed as the last argument: brand colours, `theme.background` as a glow and `theme.stroke` as line strength. With `beat=N` the scene takes its shape from that beat: the recipe from its kind, one `network` node or `stack` slab per item, and the last item highlighted. Every frame is a pure function of `t`, so the same time renders the same picture.

### 2.10.0 (2026-12-02)

- New new-project skill: sets up a media workspace, a project and a numbered folder per video (`projects/<project>/videos/NNN-s-slug/`), with a bundled script that creates only what is missing. Each video keeps its notes, spec, voiceover, deck and render side by side, where the other skills already look; one engine copy at the workspace root serves every project, and `build/`, renders and the engine are gitignored.

### 2.9.0 (2026-12-02)

- New preview skill: renders the stills and opens the review page (`build/stills/index.html`) where its frames load. It publishes the page for comments, or serves the folder over local HTTP, because an embedded preview pane shows a `file://` page as a snapshot where the relative frame paths never resolve. It also warns against reusing a launch configuration that points at another video's folder.
- New effects skill: maps plain requests (blur transitions, a space backdrop, glow, slide, pop, typing, drawn arrows, handwritten notes, spotlight, cue timing) to the `theme` keys and `data-fx` attributes the engine already supports, without touching narration.
- The explainer-video skill shows the review page through the preview skill before the full render, instead of only reading the stills.

### 2.8.1 (2026-12-02)

- The explainer-video skill now also triggers on requests for a promo or product video, and runs even when the repo documents its own engine commands, so the brief interview and review page come first.
- This repository's `.gitignore` ignores `oncue-engine/dist`, the build output of a local engine copy. Projects that set up OnCue are unchanged.

### 2.8.0 (2026-12-02)

- The explainer-video skill now interviews the person before any storyboard, for every new video: subject and message, size, length, style, design system, three.js backdrop, captions, voiceover and ending, with a follow-up on any vague answer. It checks the brief's feature claims against a source it can read, drafts the brief in chat and waits for the person to confirm it before storyboarding. The questions live in `skills/explainer-video/references/interview.md`. The engine does not draw captions, so the interview says so instead of promising them.

### 2.7.0 (2026-12-02)

- `video` no longer waits for design approval. The `approve` command, `design-approval.json` and the hash check on `short.json`, the logo, image beats and the html style kit are gone, so a render always runs once the spec validates. The animate-short skill still shows the stills for review, but only as a courtesy: it renders when the person asks. This reverses the gate added in 2.3.0.

### 2.6.0 (2026-12-01)

- The review page from `stills` now shows each beat's time range (`m:ss.s-m:ss.s`) and marks the words that bring each element in, at the occurrence the video cues on, with a list of those words and their times. Each beat has a `Beat N` heading and an `id="beat-N"`, the page uses the spec's `brand.colors`, and it is ASCII only, so it reads right wherever it is served. `contactSheetHtml` now takes the timeline the stills were taken from.
- When the session can publish HTML artifacts, the animate-short skill publishes the review page and its frames as one private claude.ai artifact per project, republishing to the same URL after changes. A comment a viewer sends to Claude from it comes back to the session as a change request: Claude replies in the thread and asks in chat before editing `short.json`, and a comment never counts as design approval. Without an Artifact tool, or when the frames exceed the size limits, the skill opens the local page and says comments are unavailable. Setup's storyboard routing names this page as the Claude surface when the Design type is missing.

### 2.5.0 (2026-12-01)

- Hand-drawn annotations for `html` beats: two new `data-fx` values, `draw`, which strokes an SVG line or arrow from one end to the other, and `write`, which reveals a label left to right like a pen. The new `st-note` class sets a handwriting face (Caveat, now an engine dependency), shipped only with pages that have an `html` beat.
- New `theme.transition` key, `fade` (default) or `blur`. With `blur`, the outgoing scene grows and blurs as if pushed through the lens and the next one pulls into focus; with a `backdrop`, its points defocus in step during the camera move. A spec without the key, or with `fade`, renders as before.
- `theme.backdrop` (`space` and `calm`) no longer draws a crystal per scene, rings on cue words or the lights for them: it is the particle field and the camera alone, so the cards stay the subject. Cue words now swell and brighten the points. Existing videos with a backdrop will look different when rendered again.

### 2.4.0 (2026-12-01)

- Style kits for `html` beats: `theme.htmlStyle` picks how a shared set of `st-*` classes looks, from five built-ins (`basic`, the default, which follows the brand colours, plus `organic`, `indie`, `neon` and `corporate`, which carry their own palettes) or your own `.css` file beside `short.json`. Each kit lays out the same markup in 9:16 and 16:9. A custom kit is checked like a beat's `css`, and `approve` hashes it with the spec, so editing it after approval asks for approval again. The storyboard editor gets a `theme / htmlStyle` picker. A beat's own `css` now wins over the kit and the engine's defaults in the landscape frame as it does in the portrait one, so a beat that sets `--safe-t` or `--safe-b` now keeps that value at 16:9 too; other beats that do not use the `st-*` classes look the same as before.

### 2.3.0 (2026-12-01)

- Design review before rendering: `video` now refuses to run until the person has approved the design. The animate-short skill shows the stills, lets them change the design, and records their yes with the new `approve <short.json> --by <name>` command, which writes `design-approval.json` beside the spec with a hash of `short.json`, the logo and every image beat's picture. Changing any of them afterwards, even replacing a picture in place, asks for approval again. A `stills` run without `--at` also writes `build/stills/index.html`, one page showing every beat's frame with its number, kind and narration, to open in a browser for the review. Every `stills` run removes the previous page first, so a page that exists always matches the last run; `--at` writes none. `stills`, `deck` and `check` are not gated, and the deck route (`assemble`) is unchanged. `npm run example:video` approves the bundled sample itself, a deliberate exception for the demo that your own scripts should not copy. The gate stops a design being rendered by mistake or after it changed; `approve` takes a name on trust, so the review step in the skill is what makes it a person's decision, not a lock against someone who runs `approve` on purpose.

### 2.2.0 (2026-12-01)

- New `html` scene kind: a beat can be a hand-designed HTML fragment with its own scoped CSS, drawn full-bleed on the stage, instead of one of the fixed templates. Elements animate with `data-fx` and `data-cue`, each cue naming an entry in the scene's `cues`; `{{icon:FiName}}` inlines a Feather icon. `check` refuses scripts, remote URLs, `transition`, `animation` and `@keyframes`, so capture stays deterministic. The deck gets the beat's `kicker`, `title` and `points`. The fixed kinds' styles are nested under their own scenes, so class names in an html beat never pick them up; stills of the existing kinds are unchanged.

### 2.1.0 (2026-11-30)

- New `theme.backdrop` value `calm`, a quieter `space` for long landscape videos: a fifth of the particles, no rings on cue words, and half the camera sway, crystal spin and card tilt. Cue words still swell the crystal. Video only, deterministic like `space`, and it needs the same WebGL.

### 2.0.0 (2026-11-30)

- New default look in the engine: a spec that leaves a `theme` key out now gets soft corners, a flat ground with no glow, 1px hairline borders and semibold headings (`radius: "soft"`, `background: "flat"`, `stroke: "hairline"`, `weight: "semibold"`). It used to get round corners, three blurred background lights, 2px borders and weight 800. This changes the video and the deck of every spec without those keys. To keep the old look, set `"theme": { "radius": "round", "background": "glow", "stroke": "bold", "weight": "heavy" }`.
- The bundled Gleaner example is gone. `engine/examples/sample/` holds a generic Short about OnCue itself, in the Astro light palette with Inter, using every scene kind except `image`. It ships without a voiceover, so `example:stills` and `example:video` time the frames from the script, and `example:video` writes a silent preview.
- `chat` scenes no longer draw the highlight-coloured thread line and tick marks beside the bubbles in the video; the bubbles take the full width. The deck never drew them.
- Tests and eval fixtures use the sample. Tests that need a recorded take generate a tone and estimated word timings instead of reading the old voiceover.

### 1.14.0 (2026-11-30)

- New `theme.backdrop` key, `none` (default) or `space`. With `space`, the video draws a Three.js layer behind the cards that follows the voiceover: the camera travels to a new place at each scene, every cue word pulses that scene's crystal and sends out a ring, and the cards tilt with the camera. Frames stay deterministic. Video only, about twice the render time, and it needs WebGL (software WebGL works). The engine now depends on `three`.

### 1.13.0 (2026-11-19)

- deck-to-video keeps a .pptx slide's own transition: `import` records it in `slides.json`, and `assemble` plays a push or wipe as a push or wipe from the same side. Any other transition becomes a fade. The length still comes from `--fade`.

### 1.12.0 (2026-11-19)

- deck-to-video fades each slide into the next over half a second, centred on the moment it used to cut, so the video keeps its length and soundtrack. `assemble --fade <seconds>` changes the length (0 to 5) and `--fade 0` keeps hard cuts.

### 1.11.0 (2026-11-18)

- Add deck-to-video: turn a finished .pptx, .odp or PDF export (including Google Slides downloads) into a narrated MP4, one still picture per visible slide, each changing on the first spoken word of the next.
- The original file is never changed: `import` works on a copy, records its SHA-256 checksum and modified time in `source-manifest.json`, refuses the deck's own folder as output, and `import`, `narration` and `assemble` fail if the file no longer matches.
- Narration uses speaker notes as written and drafted lines for slides without notes, held in `narration.md` behind an approval gate: `narration --approved` fails until the file says `approved: true`.
- `narration` flags notes that read as reminders to the presenter and words a voice may read wrongly (commands, placeholders, prices, 200K-style amounts, web addresses, flags, code names), so they can be rewritten, with the person's agreement, before credits are spent.
- A slide whose first word would be found inside an earlier slide is recorded as its own clip instead of having its notes reworded; `recording-plan.json` lists the takes.
- Engine: new `import`, `narration` and `assemble` commands that need no browser; `jszip` is now a declared dependency. Rendering slides needs LibreOffice and poppler, or slide images passed with `--pages`.

### 1.10.0 (2026-11-18)

- Automatically route interactive storyboard requests by explicit choice, existing editor and verified host capabilities; preserve editor references for reuse.
- Add storyboard-editor: a portable browser editor with a capability-gated Sites workflow, JSON round trips, existing scene fields, brand/theme controls and narration/order locks.
- Document the distinction between approximate editor previews and exact engine-rendered stills; preserve custom fields and require asset-aware validation on handoff.

### 1.9.0 (2026-11-10)

- New default look: a Short with no look of its own starts from the Astro theme in `engine/themes/astro.json`, a calm flat look with a teal accent, Inter headings and hairline borders, in a light mode (the default) or a dark one. The storyboard skill copies it into `short.json`, so the engine still reads only the spec.
- Two new theme settings. `stroke` (`bold` default, `hairline`) sets the card border and panel rule width in the video and outlines the bordered shapes at 0.75pt in the deck. `weight` (`heavy` default, `semibold`) sets the heading weight, in the video only.
- A new theme is one JSON file in `engine/themes/`; `test/themes.test.mjs` checks every preset in every mode for contrast, fonts and its look.
- Light is now the default mode everywhere: a claude.ai Design System artifact with light and dark values gives its light values unless the person asks for a dark look.
- Specs without `stroke` or `weight` render as in 1.8.0. The engine now depends on `@fontsource/inter`.

### 1.8.0 (2026-11-01)

- Setup distinguishes Claude Code, Codex and ChatGPT, checks the current execution environment, and reports each output independently. All eight skills declare their requirements; text research and storyboarding remain available without rendering tools.
- `ONCUE_CHROMIUM_PATH` selects an installed Chromium for stills, video and diagram PNGs. Default browser selection is unchanged; an invalid override fails visibly.
- Shared skills and references use host-neutral download and delivery guidance. Claude’s Design System adapter remains conditional on its supported tool. Voiceover checks tool schemas and retains supplied audio with matching timestamps as a fallback.
- Validation checks requirements and host assumptions, including nested references; browser regression tests cover the override through the CLI. The existing Claude marketplace layout and optional Playwright dependency are retained.
- ChatGPT workspace import and rendering remain untested: no test workspace was available. Setup reports observed capabilities rather than promising cloud runtime support.


### 1.7.2 (2026-10-30)

- `stills` now takes each beat's default frame just before the beat fades out, instead of 85% of the way through it. An element cued late in its line used to be missing or half faded in, such as the fourth tile of a `grid`, the third item of a `list` or the last row of a `media` scene; now it shows in the frame you approve the beat from.
- The default frames move, so `stills` and `example:stills` output changes: new times, new file names, and a late-cued element can show its highlight ring, as the video does at that moment. Old frames stay in `build/stills/`, so clear it before making a contact sheet from a project rendered with an earlier version.
- An element cued on a line's very last word, typed chat text and the slow progress lines in `chat`, `steps` and `media` scenes can still be moving when the beat ends, in the still and in the video. `--at` works as before.

### 1.7.1 (2026-10-30)

- `check` now warns when the split would start a beat inside an earlier beat, usually because its first word also starts a sentence there, naming both beats. A beat is found by its first word at a sentence start, so a beat opening "Fernleaf is a phone app" after one ending "yesterday? Fernleaf reminds you." started inside that earlier beat, and the only sign was a misleading `cue word ... not heard in this line` from `stills`.
- The warning runs the same split the timeline uses, on the script, so a repeat the split walks past stays silent, as in the Gleaner example. It is a warning, not an error, because a transcript punctuated differently may still place the beat.

### 1.7.0 (2026-10-30)

- The storyboard skill now looks for a design system before inventing a look. It searches for an earlier Short, a DESIGN.md, token files, local stylesheets (`:root` custom properties, a Tailwind `@theme` block or `tailwind.config.*`), your claude.ai Design Systems (when the session has the Artifact tool) and the product's site, and stops at the first source with a hit. One hit is named and used; several are listed with "none of these"; a Design System marked as your default is used without asking. Any words you gave adjust what it finds and win where they conflict, and a file, image or site you name turns the search off.
- A later Short copies an earlier Short's `brand` and `theme` exactly, along with its logo, including a logo in a subfolder such as `assets/logo.png`, so a brand's Shorts match.
- The bundled Gleaner Shorts are never treated as yours: the search skips `oncue-engine*` and any `engine/examples/`, `evals/` or `fixtures/` folder.
- The theme guide now reads claude.ai Design System artifacts: dark values by default, light ones for a light look, 3-digit hex expanded, the brand layer ahead of the base layer, and an SVG logo turned into a square PNG with `sharp`. It no longer says an installed design system's `tokens.json` reads like W3C design tokens, which was wrong.
- After you approve the stills, the skill offers to save a new look as a DESIGN.md at the project root. It writes the file only on a yes and never over an existing one. An `oncue:` block holds `type`, `background` and `deckFonts`, so a later Short reads the same look back.
- Skills only: the engine and `short.json` are unchanged.

### 1.6.1 (2026-10-28)

- `check` now reads each image beat's picture, not just its name. A text file or a truncated download named `.png` or `.jpg` fails `check` naming `lines[i].scene.src`, instead of passing and then failing inside `stills`, `video` or `deck` with sharp's decode error.
- A WebP, GIF or other format renamed to `.png` or `.jpg` now fails `check` too, naming the same field. Those used to render, so a spec that passed before can now fail: convert the picture instead of renaming it.
- Every command runs the check, `script` included. Real PNG and JPEG files pass as before.

### 1.6.0 (2026-10-28)

- New `image` scene kind: a PNG or JPEG under the title (beside it in the landscape layout), letterboxed on the `card` colour and never cropped, and never smaller than a third of the frame's short side (a frame too short for that, such as a square one, shrinks the scene to fit, with a warning), with required `alt`, an optional one-line `caption`, and `imageCue` and `captionCue`. It pops in on its cue with the spotlight glow, in the portrait and landscape layouts and the deck. `check` rejects a missing file, an extension other than `.png`, `.jpg` or `.jpeg`, and an empty `alt`, naming the field. Specs without image beats render as before: the Gleaner example's stills and slide XML are byte-identical to 1.5.0.
- The video uses an upright copy of each picture, at most 2160 px on the long side, in `build/scenes/images/beat-<n>.<ext>`; the deck places a full-size copy at its own aspect ratio with `alt` as its alt text. Both copies are upright and carry no metadata, so a phone photo's location never reaches a shared deck.
- New visuals skill: places the person's screenshots and photos, draws diagrams, charts and timelines as PNG with `npx playwright screenshot`, uses an image-generation tool only when the session has one, and records openly licensed images under Credits in `research.md`, flagging any licence it could not confirm. It never generates or draws a product's interface, a real person, a logo or a chart of real data; asked for one with nothing supplied, it asks for the real picture or offers a labelled diagram.
- The storyboard, research, animate-short and explainer-video skills and the spec reference point at the image kind and the visuals skill.
- New engine tests for image beats (`image-spec`, `image-scene`, `image-stills`), and a fourth skill eval, visuals-no-fake-ui.

### 1.5.0 (2026-10-28)

- New research skill. It joins at any stage and works out the stage from the files in the project folder: no `short.json`, a storyboard, any recorded take (unchosen ones such as `voiceover-take1.mp3` included) or a rendered `short.mp4`. It suggests 3 to 5 ranked topics with a hook line, an audience and sources; fact-checks a storyboard; rewrites narration before and after with sources, keeping each line's first word and cue words; and recommends icons and pictures per beat. Everything goes into `research.md` beside `short.json`.
- Once a take exists, the research skill changes no `vo` without asking, and names the re-record cost first (about 1,100 ElevenLabs credits a take, two takes by default, plus about 600 to transcribe).
- The explainer-video stage table, the storyboard skill's first step and the setup report now point at research.
- Skill evals in `plugins/oncue/evals/` (`claude plugin eval`): research-topics, research-narration and research-voiced-lock, each scoring 1.0 over 3 runs.

### 1.4.0 (2026-10-26)

- Theme tokens in both outputs. An optional `theme` in `short.json` sets `radius` (`sharp`, `soft`, `round`), `type` (`small`, `regular`, `large`), `density` (`compact`, `regular`, `airy`), `background` (`glow`, `subtle`, `flat`) and `header` (`brand`, `logo`, `none`). Each picks a scale for today's design, and the same scale drives the video and the deck; `background` is video only. `check` rejects an unknown key or value, naming the field and the allowed values.
- New optional `brand.deckFonts.mono`: the deck's font for kickers, inline code, tags and timestamps. It defaults to Courier New, which the deck always used, whatever `fonts.mono` said.
- `check` warns when a text-and-fill colour pair the renderers draw is under 4.5:1 contrast, naming both keys. It is a warning, not an error.
- The deck draws icon-dot glyphs and "you" chat bubble text in `ground` on `highlight` instead of `panelInk`: 6.42:1 instead of 2.71:1 for the Gleaner palette. This changes those shapes in every deck.
- The storyboard skill's first step now gathers the look: plain words, a DESIGN.md, design tokens, Figma, a reference image or a reference site, mapped to colours, fonts and `theme` by the new `references/theme.md`. A theme changes no `vo`, so restyling after the voiceover means rendering again, not recording again. Light palettes work: pair a light `ground` with `background: "flat"`, or `"subtle"` with a light `panel`.
- Specs without `theme` render the same video frames as 1.3.0.

### 1.3.0 (2026-10-26)

- Widescreen and custom sizes from the same `short.json`. A 1920×1080 `format` renders a landscape layout built for YouTube, with each scene kind arranged for the wide frame (header beside the body for lists, cards, chats and steps; above it for grids and media; hook and call to action centred). Any other size uses the layout for its orientation.
- A fit guard shrinks any scene that would overflow its frame instead of cutting it off, warns about each one, and records every scene in `build/fit.json`.
- The deck is 10×5.625 in for landscape specs, arranged like the video; other aspects snap to 9:16 or 16:9 with a note.
- `loadSpec` rejects sizes that would fail later: odd, fractional or non-number sides, sides outside 320 to 4096 px, and a long side over 2.4× the short one. Specs that passed before but break these limits now fail `check` with the field named.
- `check` prints the layout, and the 3-minute Shorts warning applies to portrait only.
- 9:16 output is unchanged for specs that fit their frame: the Gleaner example's stills and slide XML are byte-identical to 1.2.0. A 9:16 scene that overflowed now shrinks to fit instead of being cut off. In the deck, card rows close up when they would run past the card, and a steps scene with four steps and a result drops its connector lines instead of writing them with a negative height.
- New `npm run engine:test` (node:test), run in CI; the browser suites skip there without Chromium.
- Every skill description now names widescreen, landscape, 16:9 and YouTube video, so those requests reach OnCue.

### 1.2.0 (2026-10-25)

- The setup skill now covers the plugin itself: it reports the loaded version and install scope, flags an update waiting to load, and gives the commands to update OnCue or install it for collaborators at project scope.
- After an update, the setup and explainer-video skills replace an `oncue-engine/` copy made by an older version (found with `diff -rq` against the plugin's `engine/dist`) instead of reusing it, so the new engine actually runs.
- README: updating and project-scope installs.

### 1.1.0 (2026-10-25)

- New setup skill: checks Node, ffmpeg and ffprobe, Playwright with Chromium and the ElevenLabs connector, installs the engine, and reports which outputs are ready.
- Playwright installs now work on npm 12, which skips optional peer dependencies unless they are saved as dev dependencies. The skills, the engine's "Playwright is not installed" message and the README use `npm install --save-dev playwright`; `engine:typecheck` and the README's example step use `--no-save --save-dev`, so the shipped `package.json` stays unchanged.
- README: requirements by output, a usage guide and troubleshooting.

### 1.0.0 (2026-10-25)

- First release: the explainer-video, storyboard, voiceover, vertical-deck and animate-short skills, the typed engine, and the Gleaner example.
