---
name: collect-videos
description: Find finished video renders in every repository checkout and worktree under a folder and copy them into one video library, $ONCUE_VIDEOS or ~/Movies/OnCue, before worktrees are deleted. Shows a dry-run table first and copies only on a yes. Use when the user says "collect my videos", "save all my videos", "back up my videos", "save my videos before I delete worktrees" or "find videos in my worktrees".
compatibility: 'Node.js 22+ and read access to the folder to scan; write access to the video library to copy. git (optional) names each repository so every worktree saves to one folder.'
argument-hint: '[folder to scan, default ~/repos]'
---

# Collect videos

Finished renders are gitignored, so deleting a worktree or clone loses them. This sweep copies every finished render under a folder into the video library animate-short already saves to: `$ONCUE_VIDEOS`, default `~/Movies/OnCue`. It never moves, deletes or overwrites a file.

The plugin's Stop hook already saves, after each turn, what the current session rendered or changed. This sweep is for everything else: videos from earlier sessions, or every worktree before deleting it.

## Steps

1. Dry run. Scan the folder the person names; with none, `~/repos`:

   ```bash
   node <skills folder>/animate-short/scripts/save-videos.mjs <folder>
   ```

   Without `--copy` it copies nothing: it prints a table of every finished render it found and where it would go.

2. Show the table as printed. `copy` rows are new. `in library` rows match a file already somewhere in the library, byte for byte, and `duplicate` rows match another render in this run; both are skipped.
3. Ask before copying. Only on a clear yes, run the same command with `--copy` and report the `saved:`, `copied:` and `removed:` lines. With 0 to copy, say every render is already saved, and still offer the `--copy` run: it also brings each video's `video.md`, publish files and post kit up to date, and is how a library folder saved before they were kept gets them.

## What counts as finished

- `short.mp4` beside a `short.json`, saved as `<project>/<video>/short.mp4` in a [new-project](../new-project/SKILL.md) workspace and as `<repository>/<path in the repository>/short.mp4` elsewhere
- `projects/<project>/renders/<name>.mp4`, saved as `<repository>/<project>/<name>/<name>.mp4`, in its own folder; when `projects/<project>/scripts/<name>/short.json` exists, its cover is saved beside it too (see below)
- `<folder>/<folder>.mp4`, saved as `<repository>/<path in the repository>/<folder>.mp4`

A `short.mp4` beside a `short.json` brings its cover along: every `cover/cover-<format>.png` and `cover-<format>.mp4` loop from the [cover](../cover/SKILL.md) skill is saved into the same library folder, so each video's folder holds everything needed to publish it. A cover made after the video was saved is saved on the next run; a changed cover keeps the earlier one beside it, stamped like a render. That folder also gets `video.md`, rewritten on each `--copy` run: front matter with `title` (from `short.json`), `source` (the video's folder), `video`, `covers`, and when recorded `story_url` (from `story.md` or `NOTES.md`), `review_url` (the storyboard review page in `NOTES.md`) and `production_record`, then the same as a short list of links. When several worktrees save renders of one video, it describes the one kept as `short.mp4`, the newest. Each `--copy` run also copies, from that same source, what onair needs to publish the video once its worktree is gone: `short.json`, `words.json`, `music.json`, `research.md`, `story.md`, `build/timeline.json` and the post kit `publish/copy.md`, `captions.srt`, `checks.json` and `log.json`, under the same names, regular files in real folders only. One the source no longer has is removed from the library, so the files always belong to the saved `short.mp4`, but `publish/log.json` is never removed. A `publish/log.json` already in the library keeps every post recorded there for a platform the source's log does not have, so a video posted from the library is never posted twice; a library log that cannot be read is left alone and reported. The Stop hook sweeps when `publish/copy.md` or `publish/log.json` changes, as it does for covers. A `projects/<project>/renders/<name>.mp4` whose `projects/<project>/scripts/<name>/` holds a `short.json` brings that folder's covers the same way. The render's own folder holds that render, so its covers are saved there as `<name>-cover-<format>.png` and `.mp4`, and the index as `<name>.md` with the same fields. It gets none of the publish files, which are saved only for a `short.mp4`. Other `renders/` renders and `<folder>/<folder>.mp4` renders get no cover, no index and none of these files.

Never collected: anything under `build/`, `previous/` or `node_modules/`, and `preview-*.mp4`, `short-silent.mp4` and `clean.mp4`.

The repository name comes from the shared git folder, so every worktree of a repository saves to the same place. When a different render already has the name, the newest keeps it and the other is kept beside it as `<name>-<YYYYMMDD-HHMMSS>.mp4`, stamped with its render time. Folder names over 40 characters are cut to their first 33 plus a dash and a 6-character hash.
