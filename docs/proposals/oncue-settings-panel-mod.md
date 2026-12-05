---
status: proposal
type: feature
created: 2026-12-05
repo-name: oncue
---

# Proposal: an OnCue settings panel mod for Claude Code

> Exploration notes and a short proposal, not an execution plan. Nothing is built. Grounded in a read of `engine/src/spec.ts`, `engine/src/cli.ts`, `skills/storyboard/references/spec.md`, `skills/storyboard-editor/SKILL.md`, and the Claude Code mod API (the `plugin-authoring` skill, build 2.1.335: its `reference.md`, `examples/pane.tsx` and `types/claude-code.d.ts`).

## TL;DR

- **Host app: Claude Code.** The repo is a Claude Code plugin marketplace (`.claude-plugin/marketplace.json`, `plugins/oncue/.claude-plugin/plugin.json`, CLAUDE.md line 7). A "mod" is a Claude Code hooks-module plugin that changes Claude Code's own interface. It can open a **pane** beside the chat in the terminal and the desktop app.
- **What it shows:** every setting in the project's `short.json` that is not narration: `format`, `brand` (name, logo, 13 colours, fonts, deck fonts), and all ten `theme` keys. Per-beat scene fields are read-only in v1.
- **How edits reach the video:** the pane writes `short.json` (via `$.fs.write` with a version check), runs `node <engine>/dist/cli.js check` (via `$.process.run`), and on demand runs `stills` (or `video`). The spec file stays the one source of truth, exactly as CLAUDE.md already describes it.
- **Follow-on step:** undo/redo plus named presets. Every applied edit is pushed onto a per-session history in `$.state`; presets (a saved `brand` + `theme` pair) are kept across sessions in `$.store`.
- **Safety line:** the panel never edits `vo`, beat order, or cue words. Those can invalidate a recorded voiceover and its word timestamps (the same rule the storyboard editor uses: "narration and order locked").

## 1. The host app

Evidence from the repo:

| Where | What it says |
| --- | --- |
| `CLAUDE.md` | "A Claude Code plugin marketplace (`oncue`) shipping one plugin" |
| `.claude-plugin/marketplace.json` | the marketplace manifest Claude Code reads |
| `plugins/oncue/.claude-plugin/plugin.json` | the plugin manifest (version 2.11.0) |
| `skills/setup/SKILL.md` | setup covers Claude Code first, then the Claude app, Codex, ChatGPT |

The OnCue plugin today is skills (prose) plus a Node engine. Claude Code also loads a second kind of plugin: a **hooks module** (a `.tsx` file whose `register` function adds hooks). That is what a mod is. A mod can draw UI (a pane, a band above the prompt, a status entry), register slash commands, read and write files, and run programs. So the mod targets **Claude Code**: the terminal CLI and the desktop app's Code tab. Both draw panes; the API's element table (`Box`, `Text`, `Button`, `Input`, `Select`) exists on terminal, desktop, vscode and mobile surfaces.

Other hosts named in `setup` (Codex, ChatGPT) have no mod system, so they keep the existing browser editor (`storyboard-editor`).

## 2. How this differs from what exists

The `storyboard-editor` skill already ships a static HTML editor (`assets/editor.html`). It works, but:

- it runs in a separate browser tab, away from the chat;
- it has no autosave: you export JSON, then import it back, then run `check` by hand;
- it cannot run the engine, so it shows approximate previews only.

The mod sits beside the chat, edits the real file in place, and runs the real engine `check` and `stills`. It does not replace the HTML editor; it covers the settings half of it for Claude Code users. Beat editing stays in the HTML editor and the `storyboard` skill.

## 3. The settings it exposes

All of these are already validated by `loadSpec` in `engine/src/spec.ts`, so the panel adds no new fields and needs no engine change.

**Format**

| Setting | Control | Values |
| --- | --- | --- |
| `format` | Select + two Inputs | presets 1080x1920 (Shorts), 1920x1080 (YouTube), 1080x1080, 1080x1350; custom: even whole numbers 320 to 4096, long side at most 2.4x short |

**Brand**

| Setting | Control |
| --- | --- |
| `brand.name` | Input |
| `brand.logo` | Input (path relative to `short.json`) |
| `brand.colors.*` (13 keys: `ground`, `card`, `chip`, `rule`, `ink`, `muted`, `accent`, `highlight`, `you`, `panel`, `panelInk`, `panelMuted`, `panelRule`) | Input per key, `#rrggbb`, with a colour swatch beside it |
| `brand.fonts.sans`, `brand.fonts.mono` | Input (`@fontsource` package name) |
| `brand.deckFonts.head`, `.body`, `.mono` | Input |

**Theme** (every key optional; unset shows the default from `DEFAULTS` in `spec.ts`)

| Key | Control | Values |
| --- | --- | --- |
| `radius` | Select | sharp, soft*, round |
| `type` | Select | small, regular*, large |
| `density` | Select | compact, regular*, airy |
| `background` | Select | glow, subtle, flat* |
| `stroke` | Select | bold, hairline* |
| `weight` | Select | heavy, semibold* |
| `header` | Select | brand*, logo, none |
| `backdrop` | Select | none*, space, calm, drift |
| `transition` | Select | fade*, blur, 3d |
| `htmlStyle` | Select + Input | basic*, organic, indie, neon, corporate, or a `.css` path |

(* = default)

**Read-only summary** (v1): title, beat count, each beat's kind and first words of `vo`, estimated length, and whether a recording exists (`words.json` / audio beside the spec). Shown so the person knows what they are styling, not edited.

Not exposed: `lines[].vo`, beat order, `cue` words, scene content. Changing them after recording means recording again.

## 4. How edits reach the video

The chain, in the order it runs:

1. **Find the project.** On `/oncue-settings` the mod looks for `short.json` in the session's working directory (and one level down, for the `new-project` layout). If there are several, a Select picks one. The chosen path is kept in `$.state`.
2. **Read.** `$.fs.read(path)` then `JSON.parse`. `$.fs.stat` gives a `version` for that file.
3. **Draw.** A `ui.render` hook on `{ component: 'Pane', requestId: 'oncue-settings' }` draws the controls from the parsed spec. A `Select` change or an `Input` submit calls an `update(...)` on a `draft` value in `$.state`, which redraws the pane.
4. **Apply.** An "Apply" button writes the draft back with `$.fs.write(path, json, { ifVersion })`. The version check means that if Claude or the person edited `short.json` meanwhile, the write is refused instead of overwriting their change; the pane re-reads and says so. Unknown fields are kept untouched (the pane edits a copy of the whole object, not a rebuilt one).
5. **Validate.** The mod runs `$.process.run(['node', '<engine>/dist/cli.js', 'check', path])` and shows the result: "OK", errors (field named, as `loadSpec` reports them), and contrast warnings. A failed check offers "Undo" right there.
6. **Preview.** A "Render stills" button runs `stills` with `--words`/`--audio` when both exist beside the spec. It writes `build/stills/*.png` and `build/stills/index.html`. The pane links the review page. A "Render video" button runs `video` the same way; it is slow (WebGL backdrop especially), so it is a separate, explicit press, run with `$.process.spawn` so progress lines stream into the pane.
7. **Keep Claude in the loop.** After an apply, the mod adds a short note to the session (`$.session.append`, or simply a toast and status line in v1) such as "theme.backdrop: none -> space; check OK". Claude then sees the change in the next turn instead of working from a stale read.

Where the engine lives: the mod needs the path to `dist/cli.js`. The `new-project` skill sets up one shared engine per media workspace. v1 takes it from a `userConfig` option (`enginePath`), defaulting to `plugins/oncue/engine` inside the installed OnCue plugin.

Why no engine change: `short.json` is already the contract between skills and engine. Theme and brand changes touch no `vo`, so the spec reference already says restyling after recording is safe: "render the stills, deck and video again; nothing is re-recorded." The panel is that rule with buttons.

The reverse direction: when Claude edits `short.json` (the `effects` or `storyboard` skill, say), the pane should redraw. The mod hooks `tool.call`, awaits `next(e)`, and if the tool was `Edit` or `Write` on the tracked path, re-reads the file. (Unverified: whether `$.fs` raises an event for writes made outside the mod; the `tool.call` hook covers Claude's own edits, which is the common case.)

## 5. Follow-on: undo/redo and presets

### Undo/redo

- Every successful Apply pushes `{ before, after, label, at }` onto `history` in `$.state`, with a `cursor`. The entries are whole-spec snapshots of `format` + `brand` + `theme` only (small: under 2 KB each), capped at 50.
- **Undo** writes `before` back through the same Apply path (version check, then `check`), and moves the cursor. **Redo** writes `after`. A new edit after an undo drops the redo tail, as every editor does.
- Because undo goes through Apply, it also re-validates, and the person can re-render stills to compare.
- Hotkeys on the pane's buttons (`hotkey: 'u'` / `'r'`) work while the pane holds the keyboard.
- The history lives in `$.state`, so it survives a mod reload but not a new session. That is the right scope: across sessions, git (the project folder) is the history.

### Presets

- **Save preset** stores the current `brand` + `theme` (and optionally `format`) under a name in `$.store`, which is shared across sessions and projects. Key: `presets`, a map of name to settings, written with `ifVersion` so two sessions do not clobber each other.
- **Apply preset** merges it into the draft; the person reviews and presses Apply, which makes it one undoable step.
- Built-in starters: the engine's `themes/` folder already holds theme files (the `add-astro-default-theme` plan used it). The preset list can show those read-only next to the person's own.
- **Export/import** a preset as a JSON file beside `short.json`, so a team can share a brand look through the repo.

How it fits: both features ride on the single Apply path from section 4. Undo is "apply an older snapshot"; a preset is "apply a saved snapshot". No second write path, so the version check and `check` run every time.

## 6. Shape of the mod

```
oncue-settings/
  .claude-plugin/plugin.json   name, version, description, types, userConfig.enginePath
  hooks/hooks.json             { "modules": ["./register.tsx"] }
  hooks/register.tsx           session.start (register /oncue-settings), command.run, ui.render Pane, tool.call watch
  types/index.d.ts             PluginState: specPath, draft, history, cursor, lastCheck
  hooks/register.test.tsx      claude plugin test: apply, refused stale write, undo/redo, on terminal and desktop
```

Size guess: one module, roughly 400 to 600 lines including the pane. Not measured.

Where it ships: either a second plugin in this marketplace (`plugins/oncue-settings/`), or inside `plugins/oncue` if a plugin can carry both skills and a hooks module. Open question, see below.

## 7. Risks and open questions

- **Packaging.** Can one plugin carry both skills and `hooks/hooks.json` modules? If yes, ship inside `oncue`; if not, a sibling plugin with `dependencies: ["oncue"]`. Needs a check against the plugin loader.
- **Engine path.** The installed plugin's engine needs `npm install` before `check` runs. The pane should detect a missing `node_modules` and point to the `setup` skill rather than fail silently.
- **Colour input.** There is no colour-picker element; v1 uses a hex Input plus a swatch. Contrast warnings from `check` cover the accessibility side.
- **Large renders.** `video` can take minutes. Run it as a stream with a Stop button; never on Apply.
- **Validation duplication.** The pane should not re-implement `loadSpec`. It offers only allowed values in Selects and lets `check` be the judge for the rest.
- **Surfaces.** The pane must be tested on `terminal` and `desktop` (the test kit loops over both). Mobile and VS Code draw panes too, but stills links only help where a browser is near.

## v1 as built (2026-12-05)

The v1 pane ships inside the `oncue` plugin (OnCue 2.13.0): `plugins/oncue/hooks/register.tsx`, its tests in `hooks/register.test.tsx`, and its state contract in `plugins/oncue/types/index.d.ts`. One plugin carries both the skills and the hooks module, so the sibling-plugin question in section 7 is settled. It differs from sections 3 and 4 in these ways:

- **No draft, no Apply button.** Each Select pick or Input submit writes that one field to `short.json` straight away, then runs `check`. Fewer controls, and each change is one step that a later undo can reverse.
- **No version-checked write.** Before each write, the pane reads the file again and compares it with the text it last loaded. If the two differ, it reloads and refuses the edit. Otherwise it writes the new text to `short.json.oncue.tmp` and renames that over `short.json` in one step, so no reader finds a half-written spec. The compare is not atomic: another writer in the gap between the read and the rename is lost. `ifVersion` would not close that gap: it is atomic only against other `ifVersion` writers, not Claude's Edit and Write tools or an editor.
- **No `video` button yet.** Only Check, Render stills and Reload. Stills pass `--words words.json --audio voiceover.mp3` when both files sit beside the spec.
- **Light input guards.** Colours must be `#rrggbb` and width and height whole numbers, or nothing is written. Everything else is left for `check` to judge.
- **Engine path** defaults to the plugin's own `engine/` folder. The optional `enginePath` user option points at another copy, such as a new-project workspace engine. When the engine's packages are missing, the pane suggests running OnCue setup.
- **Claude's edits:** a `tool.call` hook reloads the pane after an `Edit` or `Write` on the open file.

Checks run: `claude plugin validate` passes (its only remaining items are README, LICENSE and icon, which the catalog asks for), `tsc` against the 2.1.335 types exits 0, and `claude plugin test` passes 5 of 5. The tests cover a theme pick written with unknown fields and narration kept, `check` run with the configured engine path, an edit made elsewhere not overwritten (this test was confirmed to fail with the guard removed), a bad colour refused, and a run with no `enginePath` using the plugin's own engine. The pane has not yet been seen running in a live session.

## Next step

Load the mod in a live session and try it on a real project. Then add undo/redo and presets (section 5) as a second change.
