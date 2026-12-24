---
name: new-project
description: Create and set up a folder for OnCue video work - a media workspace, a project for a product or brand inside it, and a numbered folder for each new Short or 16:9 YouTube video, laid out so every OnCue skill finds its files beside short.json and one shared engine serves every project. Use when the user wants to start a new video project, set up a folder or repo for their Shorts or videos, add a project or brand to an existing media folder, or start the next numbered video in a project.
compatibility: 'Node.js 22+ to run the bundled scaffold script, and write access to the chosen folder. No network, engine or browser needed.'
argument-hint: '[project slug] [s|p video-slug]'
---

# New project

Set up the folders before any storyboard, so every later stage writes to a known place. The bundled script does the work; this skill picks the arguments, runs it and hands over to the pipeline.

## Layout

```
<workspace>/
  README.md, .gitignore
  oncue-engine/            one engine copy for every project (gitignored)
  projects/<project>/
    README.md              about, links, brand reference, videos table
    assets/                logos, fonts, screenshots shared by the project
    series/<series-slug>.md  a series guide, written by the series skill
    videos/<NNN-F-slug>/   one folder per video: NOTES.md, story.md, short.json, research.md, images/,
                           voiceover.mp3, words.json, deck.pptx, short.mp4, build/
```

Why this shape:

- **Usability.** Each video keeps every file beside `short.json`, which is where the [preview](../preview/SKILL.md), [voiceover](../voiceover/SKILL.md) and [animate-short](../animate-short/SKILL.md) skills look first, so commands take short paths and no extra flags. `NOTES.md` is the notes file those skills read and write (review URL, chosen take). Archiving or deleting a video is one folder. `brand.logo` from any video points two folders up, into the project `assets/` folder.
- **Performance.** The engine is copied and installed once at the workspace root, with one browser, instead of once per project. `build/` (stills and scenes, several MB per video), renders (`*.mp4`), `node_modules/` and the engine are gitignored, so the repository holds only sources: specs, notes, assets, the chosen voiceover and the deck.

Names: project `^[a-z0-9]+(-[a-z0-9]+)*$`; video `NNN-F-slug`, where `NNN` is one sequence per project across both formats and `F` is `s` (short, 1080x1920) or `p` (presentation, 1920x1080).

## 1. Choose the arguments

- **Workspace.** The folder the person named. Otherwise the current working folder when it already has a `projects/` folder, or else ask once where to put it and offer the current folder. If it has its own layout (for example stage folders such as `scripts/`, `audio/`, `decks/`, `renders/` under each project, with its own scripts and rules), follow that repository's rules instead of this skill and say so.
- **Project.** A kebab-case slug for the product or brand. Suggest one from the person's words.
- **Video (optional).** Format `s` or `p` from where it will be posted (Shorts, Reels and TikTok are `s`; a YouTube video or a talk is `p`), and a short kebab-case slug for the topic. Ask only for what the request leaves open.

## 2. Run the script

The script is bundled at `scripts/new-project.mjs` in this skill's folder:

```bash
node <skill folder>/scripts/new-project.mjs <workspace> <project> [s|p <video-slug>]
```

It creates only what is missing and never overwrites a file, so it is safe on an existing workspace or project: adding a video to an existing project is the same command. It appends any missing ignore lines to an existing `.gitignore`, numbers the video after the highest `NNN` already in `videos/`, adds the video's row to the project README, and prints `video: <path>` and what it created.

| Exit | Meaning |
| --- | --- |
| 0 | Done, or nothing needed creating |
| 1 | A slug or format broke the rules, or the video slug is already used in this project; nothing was created |
| 2 | Wrong number of arguments; prints usage |

Without shell access or Node, create the same folders and files by hand from the layout above and say the script was not run.

## 3. Finish setup and hand over

1. If the project has a logo, put it at `projects/<project>/assets/logo.png` (square PNG). For a second video in a project, copy `brand`, `theme` and `voice` from the reference video named in the project README.
2. If the workspace is not a git repository and the person wants one, run `git init` there. Do not commit, push or create a remote unless asked.
3. Report the video folder and the next step: the [explainer-video](../explainer-video/SKILL.md) skill, run from the workspace root with the video folder as the place to write `short.json`. Its setup makes the shared `oncue-engine/` there. Do not start the brief or storyboard unless the person asked for the video too.
