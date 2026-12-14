---
name: music
description: Find ready-made background music for an OnCue explainer, a vertical Short or a 16:9 YouTube video, on Openverse, the openly licensed media search. Turns the story's tone into a search, offers three CC0 or CC BY tracks at least as long as the video with title, artist, length, license and a link to listen, downloads only the one the person picks, writes its credit line, and mixes it under the voiceover with the engine's --music option, looped or trimmed, faded and lowered while the narrator speaks. Use when the user wants background music, a soundtrack or a music bed for a short or video, such as "add music to this Short", "find a calm track for the video" or "give me some music options".
compatibility: 'Node.js 22+ and network access to api.openverse.org and the track host for search and download; the bundled engine with Playwright Chromium, ffmpeg and ffprobe to mix the track into the video. A supplied track file skips the search.'
argument-hint: '[path to short.json] [mood or search words]'
---

# Music

Put a ready-made background track under a video. The search finds openly licensed music on Openverse; the person picks one of three; the engine fits it to the video. Nothing is generated and nothing costs credits.

Files beside `short.json`: `music.<ext>` (the track) and `music.json` (its title, creator, license, source and credit line).

## Licenses: what is offered and why

Putting music under a video makes the video an adaptation of the track under Creative Commons, even when the track is not edited. So:

- Offered: **CC0** (no conditions) and **CC BY** (credit the creator). Both allow commercial use, so a monetized channel is fine.
- Never offered: no-derivatives (ND), because syncing to video is a change; non-commercial (NC), because a Short can earn money; share-alike (SA), because it would put the whole video under the track's license.

The script enforces this; do not offer a track from anywhere else as a substitute. Say plainly that you cannot verify a license beyond what Openverse reports, and that any track, even CC0, can still draw an automated copyright claim on YouTube. When the person brings their own file instead, ask where it came from and its license, flag anything unknown or not fitting the use, and leave the call to them.

## 1. Know the video's length

The track must be at least as long as the video so it never loops. Use, in order:

- With a voiceover: its length plus 1.9 seconds (`ffprobe -v error -show_entries format=duration -of csv=p=0 <folder>/voiceover.mp3`), passed as `--seconds`. This comes first because `build/timeline.json` may still hold an estimate from a stills run made before the recording.
- Without one: `<folder>/build/timeline.json`, written by any `stills` or `video` run (pass `--folder`).
- With neither: the estimate `node dist/cli.js check <folder>/short.json` prints, plus 10 seconds of margin for the real read.

## 2. Turn the tone into a search

When `story.md` sits beside `short.json`, read its `tone:` and `purpose:` lines. Start from this table and add one or two words from the subject when they help (for example "tech" or "nature"):

| Tone or purpose | Search words |
| --- | --- |
| energetic | upbeat electronic |
| calm | calm ambient piano |
| playful | playful quirky ukulele |
| document | cinematic documentary |
| announce, promote | uplifting corporate |
| inform (no tone) | light background instrumental |

What the person asks for wins: "lo-fi", "no drums" or a named genre replaces the table's words. Without a story, ask for the mood in a few words, or use "light background instrumental" and say so.

## 3. Search and offer three

Run from the engine copy (`oncue-engine/`, set up as in `../explainer-video/SKILL.md`):

```bash
node <skills>/music/scripts/openverse.mjs search --query "calm ambient piano" --folder <folder>
```

It prints up to three tracks as JSON, each with `title`, `creator`, `seconds`, `license`, `source`, `page` (the track's page, to listen to) and `audio`. Show them as a short numbered list: title, artist, length (m:ss), license and the page link, and ask which one to use, or whether to search again with other words. When fewer than three come back, say how many and suggest a broader search; do not lower the length or license bar.

If the script says it could not reach `api.openverse.org`, the session's network does not allow it. Say so, and offer to continue on a machine that can reach it or with a track file the person supplies. Do not route the request through another tool.

## 4. Fetch the pick

Only after the person picks, and after saying the file name, the source and its size where Openverse reports one:

```bash
node <skills>/music/scripts/openverse.mjs fetch <id> --folder <folder>
```

It writes `music.<ext>` and `music.json` and prints the saved `file` path and the credit line. The extension follows the track's format (`.mp3`, `.ogg`, `.flac` and so on), so use that path, or `file` in `music.json`, in the next step; never assume `music.mp3`. It refuses to overwrite an earlier pick; to change tracks, move both files into `previous/` first and say so.

## 5. Mix it in

```bash
node dist/cli.js video <folder>/short.json --words <folder>/words.json --audio <folder>/voiceover.mp3 --music <folder>/<file from music.json> --out <folder>/short.mp4
```

The engine normalizes the track to a quiet bed, 10 dB quieter than the original 12 dB bed, lowers it about 7.5 dB more while the narrator speaks, fades it in over a second and out over the last 1.6 seconds, and limits the peak to -1 dBFS. The voice keeps the level it has without music. Without `--words` and `--audio` it writes a music-only preview, `build/preview-music.mp4`, timed from an estimate. A track shorter than the video repeats, with a warning; offer to pick a longer one.

Follow the render, review and delivery steps of `../animate-short/SKILL.md`; this step replaces only the render command.

## 6. Deliver the credit

Give the person the credit line from `music.json` to paste into the video description, and say whether it is required (CC BY) or a courtesy (CC0). Record the track and its credit in the project notes beside `short.json`.

## What this skill does not do

- Generate music, edit a track, or build beats from loops and samples.
- Normalize the final loudness of the whole video.
- Guarantee a track is free of copyright claims.
