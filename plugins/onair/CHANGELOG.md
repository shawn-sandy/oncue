# Changelog

### 0.2.0 (2026-12-16)

- `youtube` reads `onair.json` in the project folder to pick the channel, switches to it in Studio when the login is on another, and asks (offering to save the answer) when there is no config. Optional `profile` selects a separate saved login for a different Google account.
- `setup channel youtube <name> [profile]` checks the channel exists in Studio (read-only), reports found, not found or unchecked, then writes `onair.json` for the current project, including the channel's `@handle`, which the youtube skill matches first.
- `setup` documents named logins (`~/.onair/youtube-<profile>`).

### 0.1.0 (2026-12-15)

- First release, experimental. Four skills: `setup`, `prepare`, `youtube` and `instagram`.
- `prepare` builds a post kit beside `short.json`: `publish/captions.srt` from the word timings, `publish/copy.md` with the title, music credit and research sources, and `publish/checks.json`.
- `youtube` uploads one video through YouTube Studio and saves it as Unlisted; `instagram` fills a Reel and stops before Share. Neither goes public without a yes.
- `log.mjs` records each confirmed post in `publish/log.json`, the `NOTES.md` Published line and the project README, and refuses a second post for the same platform.
