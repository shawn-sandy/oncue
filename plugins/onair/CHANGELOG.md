# Changelog

### 0.1.0 (2026-12-15)

- First release, experimental. Four skills: `setup`, `prepare`, `youtube` and `instagram`.
- `prepare` builds a post kit beside `short.json`: `publish/captions.srt` from the word timings, `publish/copy.md` with the title, music credit and research sources, and `publish/checks.json`.
- `youtube` uploads one video through YouTube Studio and saves it as Unlisted; `instagram` fills a Reel and stops before Share. Neither goes public without a yes.
- `log.mjs` records each confirmed post in `publish/log.json`, the `NOTES.md` Published line and the project README, and refuses a second post for the same platform.
