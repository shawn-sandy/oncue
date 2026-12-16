# OnAir

OnCue makes the video; OnAir gets it out. OnAir publishes one finished video at a time: it turns the video's own files into a post kit, then uploads it to YouTube or fills an Instagram Reel through a browser signed in on your own computer. Nothing goes public until you say yes.

OnAir 0.1.0 is experimental. It drives each platform's web upload page, which can change without notice.

## Install

In Claude Code, run `/plugin marketplace add shawn-sandy/oncue`, then `/plugin install onair@oncue`. To try it from a clone, run `claude --plugin-dir ./plugins/onair`.

## Skills, in order

| Skill | Ask for it like this | What you get |
| --- | --- | --- |
| [setup](skills/setup/SKILL.md) | "set up OnAir", "log in to YouTube for OnAir" | agent-browser checked or installed, one saved login per platform, and which platforms are signed in |
| [prepare](skills/prepare/SKILL.md) | "prepare 03 for posting" | `publish/captions.srt`, `publish/copy.md` and `publish/checks.json` beside `short.json`, with the copy approved by you |
| [youtube](skills/youtube/SKILL.md) | "upload 03 to YouTube" | The video on YouTube as Unlisted with its title, description and captions; Public only on your yes |
| [instagram](skills/instagram/SKILL.md) | "make a Reel from 03" | A filled Reel that stops before Share; shared only on your yes |

Each skill takes a single video, named by its number, name or folder (`projects/<project>/videos/NNN-F-slug/`).

## What it reads and writes

OnAir reads the files OnCue leaves in a video folder: `short.mp4`, `short.json` (title and format), `words.json`, `music.json` (the credit line), `research.md` (source links) and `cover/cover-*.png`. It writes only `publish/` in that folder, the `Published:` line of the video's `NOTES.md` (`CHECKLIST.md` in an older project that has no `NOTES.md`) and the Published cell of the video's row in the project README.

`publish/log.json` records each confirmed post. A second post of the same video to the same platform is refused.

## Requirements

- Your own computer, with a desktop. A cloud workspace cannot reach youtube.com or instagram.com.
- Node.js 22 or newer.
- A browser signed in to the platform: the session's built-in browser, or [agent-browser](https://github.com/vercel-labs/agent-browser), which setup installs.
- `ffprobe` (optional), for the length checks.

## Risks

- **Terms of service.** YouTube's terms bar automated access without permission, and Meta's are similar. OnAir keeps to one human-paced upload at a time in a visible browser; the risk is yours to accept.
- **Upload pages change.** A step whose page landmark is missing stops and reports. A half-filled post is never shared.
- **Publishing to a specific channel.** Add `onair.json` to a project folder (beside `videos/`): `{ "youtube": { "channel": "Your channel name", "handle": "@yourhandle", "profile": "optional-login-name" } }`. The youtube skill uploads only to that channel, switching to it when the login is on another. With no file it asks which channel once and offers to save the answer. Or run `/onair:setup channel youtube "Your channel name"` to write the file for you.
- **Saved logins act as credentials.** agent-browser profiles are kept in `~/.onair/`, outside every repo. Never copy or commit that folder.

## Log out

Ask to "log out of YouTube for OnAir". Setup closes that platform's session and, after you confirm, deletes its profile folder under `~/.onair/`.

## Tests

From the repository root:

```bash
node --test scripts/test/onair-prepare.test.mjs
```

The changelog is [CHANGELOG.md](CHANGELOG.md). Releases are tagged `onair-vX.Y.Z`.
