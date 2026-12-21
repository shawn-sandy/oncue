# Changelog

### 0.5.0 (2026-12-21)

- `prepare` drafts a `### Tags` line in the YouTube block of `copy.md`: four or five tags drawn from the video's own files, approved with the rest of the copy. `--check-copy` counts them against YouTube's 500 characters, commas and the quotes around a multi-word tag included.
- `youtube` pastes the approved tags into Studio's Tags box under `Show more` and reads them back. It never writes or edits a tag.
- `youtube` always sets the video's cover as the thumbnail: `cover/cover-9x16.png` for a Short, `cover/cover-16x9.png` for a 16:9 video, used as it is. `publish/checks.json` names it as `platforms.youtube.thumbnail`, and YouTube is not ready when that cover is missing, is not a PNG or JPEG, or is 2 MB or more. The cover file set is recorded in the video's notes.
- `youtube` no longer waits for YouTube's checks. Once the file has uploaded it saves as Unlisted, then reads the Details page once for a copyright or policy notice and says if the checks were still running. An issue already shown on the Checks step still stops the upload, and going Public reads the Details page again first.
- `youtube` publishes the subtitle track from the video's Languages page when the upload dialog's `Done` left it as a draft, and reads the Details page's `Notices` box for copyright or policy notices. The Studio landmarks are updated from a live upload on 2026-12-21: `Checks` is now `Initial check`, tags need Enter to become chips, and the Subtitles page is now `Languages`.
- `publish/checks.json` has YouTube `warnings`: no Tags line or an empty one (a kit approved before this release still uploads), or tags over 500 characters.

### 0.4.1 (2026-12-17)

- `log.mjs` given a video's source folder also reads the publish log of every library folder whose `video.md` names that source, under `$ONCUE_VIDEOS` (default `~/Movies/OnCue`). A post made from the library while the source was gone now stops the youtube and instagram gate, and is added to the source's records, so the video is not posted twice. Paths are compared with symlinks resolved, every library copy of a video is read, and a library that cannot be read exits 3 (records damaged) rather than 1 (not posted).
- `log.mjs --check` no longer writes anything. A post found only in a library log is merged in memory; the source's records are filled in on the next write.
- `prepare.mjs` accepts a Reel of up to 3 minutes, not 90 seconds. Instagram takes Reels up to 20 minutes but does not recommend one over 3 minutes to new audiences.
- `prepare.mjs`, `review-page.mjs` and `blog-destination.mjs` run when started through a symlinked folder; before, they exited 0 having done nothing.
- The README no longer names a version and documents publishing from a library folder.

### 0.4.0 (2026-12-17)

- `prepare` writes copy for every platform in four groups set by character limits: YouTube; Instagram (also TikTok); LinkedIn and Facebook; X, Threads and Bluesky (one draft of at most 280 characters). `prepare.mjs --check-copy` counts each field against the `LIMITS` table and names any platform whose limit it passes.
- `prepare` writes `publish/blog.md`, a blog post draft built from the facts in `story.md`, approved together with `copy.md`.
- `review-page.mjs` builds `publish/review.html` and `publish/blog.html`, with a Copy button on every field, Copy all per section, and Copy as Markdown, Copy as plain text and Copy per section for the blog draft, for publishing as review pages.
- `blog-destination.mjs` drops an approved blog draft into the site repo named in the project's `onair.json` as an unpublished post on a new `blog/<slug>` branch, for a pull request the site owner merges.
- A music credit saved with its own `Music:` label is no longer printed as `Music: Music:` in `copy.md`.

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
