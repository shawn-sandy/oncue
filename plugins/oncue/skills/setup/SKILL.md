---
name: setup
description: Get OnCue ready to run. Report the installed plugin version and installation state and how to update it or install it for collaborators, check Node, ffmpeg and ffprobe, set up the engine with Playwright and Chromium, check the free voice and the ElevenLabs connector, fix what can be fixed in the session, and report which outputs (storyboard, deck, stills, voiceover, video) will work. Use when the user has just installed the plugin, asks to set up, check, update or share OnCue, asks what they need to make a Short or a widescreen landscape 16:9 YouTube video, or a stage failed because Playwright, ffmpeg or ElevenLabs is missing.
compatibility: 'A shell for runtime checks and a writable workspace. Node.js 22+ for the bundled engine; Playwright Chromium for stills/video; ffmpeg for video; ffprobe for audio timing. External accounts are optional.'
---

# Setup

Check the plugin and the capabilities of this session, fix what can be fixed, and report each output separately. Never generate or transcribe during setup: those actions spend credits. Keep going after a missing capability so the report covers everything at once.

## Host and paths

Use the product running this conversation: Claude Code, the Claude app, Codex, or ChatGPT. Do not infer it from a CLI on PATH; the same machine may have several. Distinguish local execution from a cloud container. If the host is unclear, report it as unknown and run only the available capability checks.

`<plugin>` below is the absolute folder two levels above this skill's folder, holding `skills/` and `engine/`. Resolve it from the loaded skill location, not the working directory. Confirm the sibling engine and reference files exist. If the host mounts skills without `engine/`, report rendering blocked by missing bundled files; text research and a beat table can still work.

## Storyboard surface routing

Use this routing for requests such as "design my storyboard", "let me edit the storyboard", or "use the ChatGPT storyboard". Planning-only requests still produce beats and `short.json`; they do not require creating an editor. Routing alone does not run full setup, install tools, connect accounts, publish a site, or record audio.

Choose in this order:

1. **Explicit choice:** honor a requested local editor, Sites/hosted editor, Design canvas, or text-only output. "ChatGPT storyboard" means the Sites editor; it does not mean an unavailable built-in canvas. Verify the requested surface's tools before acting. If unavailable, explain the limitation and offer the available fallback; do not silently replace an explicit choice.
2. **Existing project surface:** inspect the project's recorded editor URL, Sites checkout and `.openai/hosting.json`, local `storyboard-editor.html`, or Design artifact reference. Reuse a supported existing editor before choosing a host default. A marketing website is not an editor. If several editor references exist and none is selected, clarify which to use instead of creating another.
3. **Host default, gated by capabilities:** identify the host from session context, not installed CLIs. Use the first applicable row below. Announce the selected surface and reason in one sentence; do not ask the person to choose a tool when the route is clear.

| Host | Preferred interactive surface | Required evidence |
| --- | --- | --- |
| ChatGPT | Hosted editor via Sites | Sites tools and installed Sites workflow are available; use [storyboard-editor](../storyboard-editor/SKILL.md) |
| Codex | Project review in the local browser | Reuse a running review for the selected spec or start [project review](../storyboard-editor/SKILL.md#project-review) with a writable project, built engine, Chromium and reachable loopback. Otherwise offer the standalone HTML editor. |
| Claude | Design canvas | An available Artifact tool explicitly supports the Design type; follow the canvas instructions in [storyboard](../storyboard/SKILL.md) |
| Claude, no Design type | Published review page | The Artifact tool publishes HTML but lacks the Design type; publish `build/stills/` as the commentable review page, as [animate-short](../animate-short/SKILL.md) sections 1 and 2 describe |
| Other, unknown, or preferred surface unavailable | Local HTML editor, then beat table and JSON | Use local HTML only with writable files and preview/download support; otherwise return the text storyboard |

Engine-rendered stills supplement every route when the engine and browser are ready. Host names never establish tool availability. A generic artifact or presentation tool is not proof of Design support. For an automatically selected surface that fails, report what failed before using the next supported fallback. Sign-in or approval pauses keep the selected route pending; do not create a duplicate site, change its audience, or work around a denied action.

For Sites reuse, preserve the exact project ID from the editor's hosting manifest or verified Sites response. Follow the installed Sites workflow for opening and publishing that editor. After creation, retain the editor's checkout/manifest and record its confirmed URL in the storyboard project's notes so later sessions can find it; never save credentials. For a local editor, retain its project-relative path; for Design, retain the returned artifact reference. Surface metadata belongs in project notes, not invented fields in `short.json`.

A canvas is a planning surface, not an automatic freeform-to-engine converter. Keep `short.json` authoritative, map only supported scene fields back into it, and report any design that requires a renderer extension. Existing narration and beat order remain locked unless the person requests changes and understands recording/alignment consequences.

## 1. Plugin version, install and update

Read the loaded version from `<plugin>/.claude-plugin/plugin.json`, or `<plugin>/.codex-plugin/plugin.json` when the host converted the package. Use host-provided version metadata when files are unavailable. Report unavailable metadata and continue; do not infer a version from the engine's package.json.

Give the branch below for the current host. Change installation, account or persistent configuration only when the person has asked for that change. If they asked only to update or install for collaborators, stop after this step and report the result.

### Claude Code

Run `claude plugin list --json`. Entries with `id: "oncue@oncue"` report scope and version on disk. The applicable entries are the user entry and entries whose `projectPath` matches this working directory or its repository; local overrides project, which overrides user. With no matching entry, report scope unknown; use `--plugin-dir` installation advice only when session information confirms a clone load.

- Install: `claude plugin marketplace add shawn-sandy/oncue`, then `claude plugin install oncue@oncue`.
- Update: `claude plugin update oncue@oncue`, or choose **Update now** on the Installed tab of `/plugin`. Marketplace auto-update is optional: select `oncue` on the Marketplaces tab and choose **Enable auto-update**. Run `/reload-plugins` or start a new session to load the update.
- Collaborators: `claude plugin install oncue@oncue --scope project` records the repository setting. Each collaborator installs once with `claude plugin install oncue --marketplace shawn-sandy/oncue --scope project` (2.1.292+); older versions first add the marketplace.
- A confirmed clone load updates with `git pull` in that clone. Preserve local changes.

### Codex

Run `codex plugin list --json` and inspect the installed `oncue@oncue` entry. Report its version and enabled state; do not assign Claude installation scopes to it.

- Install: `codex plugin marketplace add shawn-sandy/oncue`, then `codex plugin add oncue@oncue`.
- Update a Git marketplace: `codex plugin marketplace upgrade oncue`. This refreshes the installed copy too; confirm the new version with `codex plugin list --json`. Start a new session to load it. For a marketplace added as a local folder, update that source folder and run `codex plugin add oncue@oncue` to refresh the installed copy.
- Do not run login or change the person's configuration merely to report setup. A missing CLI limits installation checks, not engine capability checks.

### ChatGPT

Report the loaded version and the session's actual execution capabilities. A workspace administrator imports the repository URL `https://github.com/shawn-sandy/oncue` through **Admin → Plugins → Add → Import marketplace**, leaving Path empty. They can select a branch, tag or commit to test a candidate. Marketplaces sync daily; **Sync now** requests a refresh. Read the import report, then start a new session and confirm the loaded version before testing the update. Import does not connect external accounts or grant access to apps.

ChatGPT workspace import and rendering are unverified. Check the current session rather than promising Node, package installation, a browser or a particular network policy. Never give another product's CLI or settings as a ChatGPT fix.

### Claude app or unknown host

Report the loaded metadata and available capabilities. Use this host's actual plugin management UI; do not assume a CLI installation or scope.

## 2. Node.js

Run `node --version` when shell execution is available. Engine operations need Node 22+. Without it, skip engine installation and rendering checks, continue the other available checks and report text research/storyboard as available. A file draft or beat table does not require Node.

On a local machine, suggest Node 22+ from nodejs.org or the person's version manager. In a managed container, report its observed version and limitations rather than instructing the person to change their local Node installation.

## 3. ffmpeg and ffprobe

Run `ffmpeg -version` and `ffprobe -version` separately and inspect each exit code. Do not use a combined `command -v ffmpeg ffprobe`: it can hide one missing binary.

Video encoding needs ffmpeg. Voice-timed stills and video also need ffprobe; the deck and estimated preview stills need neither, except for a spec with a `clip` beat, which needs both for `check`, stills, video and the deck. On a local machine, a single ffmpeg package usually supplies both (`brew install ffmpeg` or `sudo apt install ffmpeg`). Ask before installing system software; the person runs sudo themselves. In a managed container, report what is present and use only an available, permitted installation route. Do not assume npm metadata proves that a binary can install or run.

### LibreOffice and poppler, for decks made elsewhere

Only the deck-to-video skill (`../deck-to-video/SKILL.md`) uses these, and only to draw slides as pictures. Check each on its own: `soffice --version` (on macOS also try `/Applications/LibreOffice.app/Contents/MacOS/soffice --version`) and `pdftoppm -v`. `soffice` turns a .pptx or .odp into a PDF; `pdftoppm` turns PDF pages into images, so a PDF export needs only `pdftoppm`.

Missing either one blocks only that rendering. Reading a deck's notes, drafting narration and assembling the video do not need them, and slide images exported from the deck by the app that made it can stand in for both. On a local machine: `brew install --cask libreoffice` and `brew install poppler` on macOS, `sudo apt install libreoffice-impress poppler-utils` on Debian or Ubuntu. LibreOffice is a large download; ask before installing either, and the person runs sudo themselves. Report each as ready or missing; never report slide rendering as working because the other tool is present.

## 4. Engine in a writable workspace

Never install into the plugin cache. If `oncue-engine/` exists in the working folder, compare it against the loaded engine:

```bash
diff -rq <plugin>/engine/dist oncue-engine/dist
```

Exit 0 means reuse it with `npm install` from that copy. Exit 1 means the copies differ: rename the old folder to an unused name such as `oncue-engine.old`, copy afresh, and preserve the old copy until the new one works. An error reading either folder is not evidence of an old version; report it and fix the path. Never copy into an existing folder, which nests one engine inside another. Reinstall any extra `@fontsource/*` packages from the old copy when needed.

For a fresh copy:

```bash
cp -R <plugin>/engine ./oncue-engine
```

Run `npm install` from `oncue-engine`, then `npm run example:check`. Only an observed successful installation and the example's `OK.` establish engine readiness. An npm registry metadata lookup alone does not test native packages such as sharp. When installation fails, report the actual error and which operations it blocks; keep text planning available.

Run subsequent engine commands from this writable copy. The engine is bundled and precompiled; no TypeScript build is needed for normal use.

## 5. Playwright and Chromium

Stills, video and diagram PNGs need the Playwright package, 1.48 or newer, plus a browser it can launch. The deck does not. Install both here, during setup, so that nothing has to install them in the middle of a test or a render. Check `node -p "require('playwright/package.json').version"` from the engine copy and reuse 1.48.0+ when a still renders with it. Otherwise, if network installation is permitted, run this once in that copy:

```bash
npm run setup:browser
```

It saves Playwright to the copy, so later font installs keep it, and downloads Chromium into Playwright's cache on this computer, where other engine copies find it. The download takes a few minutes: run it in the background and wait for it to finish. Do not change the cached plugin. If a render later reports that Playwright or a browser is missing, stop and run this step before rendering again.

Try the actual browser using the stills command below. The engine, the motion skill and the depth skill find a browser the same way: `ONCUE_CHROMIUM_PATH` if set, then Playwright's matched browser, then the Chrome or Edge already on the computer, without downloading anything. When none starts, the error lists what was tried and the one next step. For an installed browser outside PATH or to select one explicitly, set its verified absolute executable path:

```bash
export ONCUE_CHROMIUM_PATH="/absolute/path/to/chromium"
```

Do not guess this path, reuse another product's observation, or confuse it with `PLAYWRIGHT_BROWSERS_PATH`, which selects a download cache. The override still needs Playwright and a compatible browser. A bad override must fail visibly; unset it to return to default-first selection. Keep any export session-local unless the person asks to persist it.

Prove the actual selection renders:

```bash
node dist/cli.js stills examples/sample/short.json
```

Open a frame from `examples/sample/build/stills/`: it must show the styled scene, not a blank page. The sample has no voiceover, so its frames are timed from the script. Record browser-launch or sandbox permission failures as unverified rendering; an installed package alone is not ready. Do not render the full example video during setup.

`theme.backdrop: "space"` also needs WebGL. To check it, copy `examples/sample/short.json` and `logo.png` to a scratch folder, add `"theme": { "backdrop": "space" }`, and run `stills` on the copy. A frame that shows a field of points behind the cards means WebGL works; `Scenes page failed to start: backdrop failed to start` means it does not, and every other output is unaffected.

## Image tool defaults

In ChatGPT and Codex prefer the available built-in image tool for generation and reference edits unless a provider was explicitly selected. Check the specific operation. On other hosts ask for a provider. When unavailable explain and ask, including after tool failures. Follow [image routing](../visuals/references/image-routing.md). Setup only checks capability. Keep ElevenLabs voice setup independent.

## 6. Voices and downloads

### The free voice

Kokoro runs on this computer with Node alone: no account and no Python. Run `node <plugin>/skills/voiceover/scripts/kokoro.mjs status`: exit 0 is ready, exit 3 is not installed. Installing it downloads about 350 MB into `~/.oncue/kokoro`, never into the plugin, so say the size and ask once; on a yes run the same script with `setup` and play or send the `sample.mp3` it writes. Saving a voiceover also needs ffmpeg. Its pronunciation package contains eSpeak NG, which has its own licence, so OnCue downloads it and does not ship it. A session with no shell, or one whose network refuses the download, cannot use this voice: report it blocked and name ElevenLabs or the person's own recording. Do not choose a voice during setup; the voiceover skill asks.

### ElevenLabs

Discover the available tools and read their schemas. The voiceover workflow expects the `creative_*` flow, including create-flow, list-voices, generate-speech, status, attach-reference and transcription tools. Never call a generation/transcription tool during setup, invent a tool, or silently choose another provider.

Use the connection instructions for this host only, and change account configuration only when requested:

- **Claude Code:** `claude mcp add --transport http elevenlabs https://api.elevenlabs.io/v1/mcp`, then `/mcp` to sign in.
- **Claude app:** add a custom connector with that URL where the product supports it.
- **Codex:** `codex mcp add elevenlabs --url https://api.elevenlabs.io/v1/mcp`, then `codex mcp login elevenlabs` when the person asks to connect. Confirm with `codex mcp list`; signing in is a separate account action.
- **ChatGPT:** discover an allowed ElevenLabs plugin/connection in this workspace. If none exposes the documented tools, report generated voiceover unavailable; do not substitute a Claude configuration command.

Without the connector, accept a supplied MP3 plus matching `words.json` (voiceover skill, `../voiceover/SKILL.md`, step 4). An MP3 alone still needs a supported word-timestamp transcription route. Generation spends credits: the existing reference read cost about 1,100 credits per 75-second take and about 600 per transcription; actual charges can vary. Do not spend credits to check setup.

Audio links can use `storage.googleapis.com`. If a download is denied, honor that denial and report it:

- **Claude sandbox:** where the setting exists, allow the domain under claude.ai Settings → Capabilities, or supply attachments.
- **Codex:** use this session's actual network permissions and approval mechanism. Do not assume a global allowlist command or change persistent settings.
- **ChatGPT:** inspect the tools and network options actually offered in this session. Do not claim it has or lacks an allowlist. Ask for the MP3 and matching transcript as attachments when direct download is unavailable.

## 7. Project CLAUDE.md

Give the project a `CLAUDE.md` so later sessions find the engine, the specs and the design references without being told. Do this on Claude hosts (Claude Code and the Claude app) when the working folder is writable; skip it on other hosts and say so in the report.

The project root is the working folder, the folder that holds `oncue-engine/`. Create the file there.

First ask the person, in one message, for links to the design system, brand guide, Figma files and voice guide, and say any can be skipped. Wait for the answer before writing anything. Then:

1. **Missing file:** write `CLAUDE.md` from the template below, keeping a Design references line only for each link given. Never write a `<link>` placeholder or invent a URL; with no links, omit the `### Design references` heading.
2. **File exists, no `## OnCue` heading:** append the OnCue section only, with the same rule for links. Never rewrite or reorder what is there.
3. **File exists with `## OnCue`:** leave it, and keep every link already there, including for categories the person skips. Add only the links they give now. If the section has no `### Design references` list, add one at the end of the section only with their yes; otherwise report that the links were not saved.

```markdown
# CLAUDE.md

## OnCue

Explainer videos are made with the OnCue plugin. Each video is a folder with a `short.json` spec beside its voiceover and `build/` output.

- Engine: `oncue-engine/` (shared copy; run `npm run example:check` there to test it). Do not edit its source or bundled files; setup installs Playwright there once (`npm run setup:browser`), and the skills add `@fontsource/*` packages.
- Skills: `/oncue:explainer-video` runs the whole flow; `/oncue:setup` rechecks the tools.
- `short.json` is the source of truth. Do not change narration after the voiceover is recorded without asking.

### Design references

- Design system: <link>
- Brand guide or logo files: <link>
- Figma or design files: <link>
- Voice and tone guide: <link>
```

Tell the person where the file is so they can add links later.

## 8. Report

Give a short table of the host/execution surface, loaded plugin version and installation state, Node, engine install/example check, Playwright/browser render, ffmpeg, ffprobe, `soffice`, `pdftoppm`, the free voice, ElevenLabs and the project `CLAUDE.md` (created, appended, left alone or skipped). Mark each **ready**, **missing**, **blocked** or **not tested** from observed evidence. Name any engine copy replaced or update waiting for a new session. Then report outputs independently:

| Output | Needs |
| --- | --- |
| Research and text storyboard | Supplied material; search for outside claims; write access only to save files |
| Spec checks and script | Node 22+, installed engine dependencies and readable spec/assets |
| Deck | Spec-check requirements plus a writable output folder |
| Preview stills and diagram PNGs | Engine, Playwright package and a successful Chromium launch |
| Silent preview video | Stills requirements plus ffmpeg |
| Free voiceover (Kokoro) | A shell, Node 22+ with npm, ffmpeg, and its one-time download of about 350 MB |
| ElevenLabs voiceover | Connected supported ElevenLabs tools and generation authorization |
| Supplied voiceover | MP3 and matching word timestamps; transcription tools if timestamps are absent |
| Voice-timed stills | Stills requirements, matching audio/timestamps and ffprobe |
| Final video with audio | Video requirements, matching audio/timestamps and ffprobe |
| Video from a finished deck | Node 22+, engine, ffmpeg and ffprobe; `soffice` and `pdftoppm` to render slides, or slide images exported from the deck; narration as for a voiceover |

End with the fix that unlocks the most, or a request such as “make an explainer short about our CLI” (explainer-video skill, `../explainer-video/SKILL.md`). Never claim an output works because a different host's check passed.
