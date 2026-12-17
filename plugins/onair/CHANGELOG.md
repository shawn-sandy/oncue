# Changelog

### 0.3.0 (2026-12-16)

- Publish from the video library. `prepare`, `youtube` and `instagram` take a library folder saved by oncue's collect-videos, or its `video.md`. `prepare.mjs` and `log.mjs` use the `source` folder named in `video.md` while it still holds `short.json`, and the library folder once it is gone, so a deleted worktree no longer stops a video from being posted, and a post recorded before is still found. `prepare.mjs` prints the folder it used as `video folder: <path>`. When `log.mjs` is given a library folder whose source is back, it first adds the posts from the library's own log to the source's records.
- `publish/checks.json` names the `16x9` and `9x16` covers it finds, in `cover/` or beside `short.mp4`; the connectors attach those.

### 0.2.0 (2026-12-16)

- `youtube` reads `onair.json` in the project folder to pick the channel, switches to it in Studio when the login is on another, and asks (offering to save the answer) when there is no config. Optional `profile` selects a separate saved login for a different Google account.
- `setup channel youtube <name> [profile]` checks the channel exists in Studio (read-only), reports found, not found or unchecked, then writes `onair.json` for the current project, including the channel's `@handle`, which the youtube skill matches first.
- `setup` documents named logins (`~/.onair/youtube-<profile>`).

### 0.1.0 (2026-12-15)

- First release, experimental. Four skills: `setup`, `prepare`, `youtube` and `instagram`.
- `prepare` builds a post kit beside `short.json`: `publish/captions.srt` from the word timings, `publish/copy.md` with the title, music credit and research sources, and `publish/checks.json`.
- `youtube` uploads one video through YouTube Studio and saves it as Unlisted; `instagram` fills a Reel and stops before Share. Neither goes public without a yes.
- `log.mjs` records each confirmed post in `publish/log.json`, the `NOTES.md` Published line and the project README, and refuses a second post for the same platform.
