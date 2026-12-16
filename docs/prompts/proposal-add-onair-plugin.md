---
type: proposal
intent: Build OnAir, a second plugin in the oncue repo that publishes finished OnCue videos, starting with YouTube and Instagram connectors driven by agent-browser.
techniques: long-context grounding, XML structure, comparison tables, positive framing, output format
created: 2026-12-15
modified: 2026-12-15
status: converged
generated-sha: 2905701a858d16ee88712caa1b3a01b49789f5af4dc1d3ee9498aa7749c4097c
---
# Proposal: Add OnAir Plugin

> This is a proposal for review, not an execution plan. It carries the
> grounded research and the decisions already made; the final instruction
> below hands off to drafting an execution plan from it.

<tldr>
- OnCue's engine stops at `short.mp4`; nothing in the repo uploads, captions or writes platform copy.
- Each finished video folder already holds nearly everything a post needs: the MP4, covers in every aspect, word timings, the music credit, research sources and the title.
- Build **OnAir** (`plugins/onair`), a second plugin in the oncue marketplace, with **one connector skill per platform** that the person calls by name. Start with **YouTube** and **Instagram**.
- Connectors drive the platform's own web upload page with **agent-browser**, using a login saved once per platform, and never make anything public without a yes.
- Official-API connectors come later, after a research phase on cost and existing API tools.
</tldr>

<context>
Shawn considers OnCue's production engine mostly done and keeps checking and double-checking what to do with a video once it is rendered. He wants a separate set of skills, in the same repo, that publishes finished videos to social platforms: YouTube, Instagram, LinkedIn, Facebook and X, starting with YouTube and Instagram.

What exists (shawn-sandy/oncue at `dd24010`):

- One plugin, `plugins/oncue` (v2.31.0, 21 skills). `.claude-plugin/marketplace.json` already describes "Claude plugins" (plural) and lists one entry with `source: ./plugins/oncue`.
- Each video lives in `projects/<project>/videos/NNN-F-slug/`, where `F` is `s` (Short, 1080x1920) or `p` (16:9, 1920x1080) (`skills/new-project/scripts/new-project.mjs:12`). The render is always `short.mp4`; orientation comes from `short.json` `format`.
- `NOTES.md` is scaffolded with `- [ ] Render: short.mp4 (local only)` and `- [ ] Published: URL: ______ Date: ______` (`new-project.mjs:127-148`). The project `README.md` has a `| Video | Format | Status | Published |` table. Nothing fills the Published fields today.
- Nothing generates captions files, hashtags, descriptions or uploads. `explainer-video/references/interview.md:27` says the engine draws no captions and points to `words.json` "for a captions tool".
- Agentics (shawn-sandy/agentics) is the model for a multi-plugin repo: 15 plugins under `kit/plugins/<name>/`, each with its own `CHANGELOG.md`, and a `check-plugin-versions.yml` workflow that requires a version bump on any changed plugin.

Approach: one connector skill per platform, using agent-browser with saved logins, chosen over a single posting hub (Buffer), a copy-only publish kit and posting by hand.
</context>

<finding>
The video folder is already a complete publish package, so OnAir only adds three things: platform copy and captions built from those files, a saved login per platform, and a connector that carries the upload. The upload is the only part that has to talk to the outside world.
</finding>

<comparison>
| Dimension | Per-platform connectors via agent-browser (chosen) | Posting hub (Buffer connector) | Official platform APIs | Keep the current approach (post by hand) |
|---|---|---|---|---|
| Platforms at start | YouTube, Instagram; one skill each, more added one at a time | All five through one connector | All five, one OAuth app each | All, manually |
| Setup | Install agent-browser; log in once per platform in a visible browser | Buffer account, connect channels | Google Cloud project; Meta app + Facebook Page + pro IG account | None |
| Cost | Free | Free for 3 channels; Essentials $5/channel/month | Free for YouTube and Instagram; X is pay per post ($0.015) | Free |
| Approvals | None | None | YouTube uploads locked private until a Google audit (2-4 weeks); Meta permissions | None |
| Metadata control | Anything the web page allows, including captions and Shorts settings | Caption, YouTube title and category | Full | Full |
| Fragility | Breaks when a site changes its upload page; model re-finds elements each run | Stable API | Stable API | None |
| Terms risk | YouTube terms bar automated access without permission; Meta similar | None | None | None |
| Where it runs | Person's own computer only | Anywhere the connector loads | Person's computer (cloud sandbox cannot reach the APIs) | n/a |
</comparison>

<decisions>
Locked and resolved — treat these as settled; do not reopen them:
1. **Approach: one connector skill per platform, the person calls the one they want.** Chosen 2026-12-15 over a single Buffer hub, a copy-only publish kit and posting by hand. Start with **YouTube** and **Instagram**.

Resolved in the 2026-12-15 review:

2. **Connector transport: browser automation with agent-browser, log in once and save the session.** Chosen over the official APIs and a posting service, because the Claude browser extension is too slow. agent-browser is a native Rust CLI with a background daemon over the Chrome DevTools Protocol, named `--session`s, saved state and an `upload` command (Apache-2.0).
3. **agent-browser drives every step; no fixed Playwright upload scripts.** Chosen over scripted Playwright with agent-browser as fallback. Consequence: each connector skill is written as step-by-step instructions plus page landmarks, not selectors in code. Uploads are slower per run but survive small page changes.
4. **Never public without a yes.** YouTube uploads as Private, Instagram stops before Share. The connector shows the filled post and goes public (or schedules) only after the person confirms.
5. **Name: OnAir.** Plugin folder `plugins/onair`, skills invoked as `onair:<skill>`.
6. **Terms and fragility risk accepted; official-API connectors as a later phase.** That phase starts with research on what the APIs cost and whether existing API tools can be used before building connectors in-house.
7. **Instagram API sign-in (for the later API phase): Facebook Login for Business.** It allows direct resumable upload, so no video needs public hosting. It needs the Instagram account linked to a Facebook Page.
</decisions>

<workstreams>
### A. Multi-plugin groundwork in the repo
- Add the `onair` entry to `.claude-plugin/marketplace.json` (`source: ./plugins/onair`).
- `scripts/validate.mjs`: read each plugin's changelog from its own `CHANGELOG.md`, not the root `README.md`; check skill links per plugin. Note `hostInstructions` rejects skill text that names `claude|codex|chatgpt|WebFetch|mcp` outside a skill named `setup`, so agent-browser and login instructions live in `onair:setup`.
- `scripts/release.sh` and `.github/workflows/release.yml`: tag per plugin (`oncue-vX.Y.Z` keeps working as `vX.Y.Z`, OnAir uses `onair-vX.Y.Z`), triggered by either plugin's `plugin.json`.
- `CLAUDE.md`: "shipping two plugins", and where each version and changelog lives.

### B. `onair:setup`: install and log in
- Check Node 22+ and agent-browser (`npm install -g agent-browser`, `agent-browser install`).
- Per platform, open a visible browser on the login page under a named session (`onair-youtube`, `onair-instagram`). The person logs in, including 2FA, and the session state is saved.
- Store sessions outside every repo (for example `~/.onair/`), never committed, and report which platforms are logged in.
- Say plainly that connectors run on the person's own computer only.

### C. `onair:prepare`: the post kit
Reads the video folder and writes `publish/` beside `short.json`:
- `captions.srt` built from `words.json` (word start/end seconds), grouped into short lines.
- `copy.md`, with one block per platform: title, description, hashtags, the music credit from `music.json` `credit`, and sources from `research.md`. The person reviews it, and connectors use the approved copy as-is.
- The cover to use per platform: `cover/cover-9x16.png` for Shorts and Reels, `cover-16x9.png` for a 16:9 YouTube video.
- Checks: `short.mp4` exists, duration and aspect fit the target (Reels 3-90 s, 9:16; YouTube Shorts vertical and up to 3 min).

### D. `onair:youtube`: YouTube connector
- In the `onair-youtube` session, open YouTube Studio upload and use `upload` to attach `short.mp4`.
- Fill title and description from `copy.md`, set audience (not made for kids unless told), and set visibility **Private**.
- Upload `captions.srt` under Subtitles. Add the custom thumbnail only for 16:9 videos; YouTube does not take one for Shorts.
- Show the filled draft and the video URL, then ask before switching to Public, Unlisted or a scheduled time.

### E. `onair:instagram`: Instagram connector
- In the `onair-instagram` session, open Create, choose Reel, attach `short.mp4`, and set the cover from `cover-9x16.png` or a frame.
- Paste the caption from `copy.md`.
- Stop before Share, show the filled post, and share only after a yes.

### F. Publish log
- After a confirmed post, fill `- [x] Published: URL: <url> Date: <YYYY-MM-DD>` in `NOTES.md` (one line per platform) and the Published column of the project `README.md`.
- Write `publish/log.json` with platform, URL, visibility and time, so a rerun does not post twice.

### G. Later: official-API connectors (research first)
- Research spike: cost, quotas, approvals and existing API tools for each platform, then decide build vs. use.
- Grounded so far:
  - YouTube `videos.insert` has its own bucket of 100 calls a day, and `captions.insert` costs 400 of the 10,000 default units. Projects that are not audited can only upload as private.
  - Instagram Reels need a professional account and allow 100 API posts per 24 hours. Facebook Login for Business allows resumable upload.
  - Unified APIs: Buffer has a free plan (3 channels) and charges $5/channel/month beyond that. Upload-Post costs $24/month, with a free tier of 10 uploads/month. Ayrshare starts at $149/month.
</workstreams>

<risks>
- **Terms of service.** YouTube's terms bar accessing the service "using any automated means" without prior written permission, and Meta's terms are similar. An account could be flagged. Mitigation: human-paced, one upload at a time, a visible browser by default, and API connectors as the long-term path.
- **Page changes.** Both upload flows change without notice. agent-browser re-reads the page each run, so small changes are absorbed. A failed step stops and reports instead of guessing, and never shares a half-filled post.
- **Runs locally only.** The cloud sandbox's network allowlist cannot reach youtube.com or instagram.com, so OnAir works on the person's computer (Claude Code or the desktop app with a linked computer).
- **Saved sessions are credentials.** Anyone with `~/.onair/` can post as the person. Keep it outside repos, gitignore `publish/` session data, and document how to log out (`onair:setup --logout <platform>`).
- **Slower than scripts.** agent-browser has a model decide each step, which costs tokens and time per upload. Accepted in decision 3.
- **validate.mjs wording rule.** Connector skills cannot name the host or tooling words the validator rejects, so tool-specific wording sits in `onair:setup` and references.
</risks>

<open-questions>
Decisions still owned by the human — surface them, do not answer them:
- Default visibility after a yes on YouTube: Public, or Unlisted first?
- Should connectors offer scheduling (YouTube Studio's schedule, Instagram's schedule option) in the first release, or post now only?
- OnAir version start: `0.1.0` while connectors are experimental, or `1.0.0`?
</open-questions>

<roadmap>
| Phase | Work | Size | Depends on |
|---|---|---|---|
| 1 | A. Multi-plugin groundwork (marketplace entry, validate, release, CLAUDE.md) | S | — |
| 2 | OnAir scaffold (`plugin.json`, README, CHANGELOG) + B. `onair:setup` | M | 1 |
| 3 | C. `onair:prepare` (captions.srt, copy.md, checks) | M | 2 |
| 4 | D. `onair:youtube` | M | 2, 3 |
| 5 | E. `onair:instagram` | M | 2, 3 |
| 6 | F. Publish log into NOTES.md, README and log.json | S | 4 or 5 |
| 7 | G. API research spike, then API connectors or adopt an existing API tool | L | 6 |
| 8 | Further platforms (LinkedIn, Facebook, X), one connector each | M each | 6 |
</roadmap>

<appendices>
## Appendix A: video folder inputs per OnAir file

| OnAir needs | Source in the video folder |
|---|---|
| Video | `short.mp4` (both orientations) |
| Orientation, size | `short.json` `format.width/height`; folder letter `s`/`p` |
| Title | `short.json` `title` |
| Narration text | join of `short.json` `lines[].vo` |
| Captions | `words.json` (word, start, end in seconds) |
| Music credit | `music.json` `credit` |
| Sources | `research.md` lines `- <fact>. Source: <URL>` |
| Covers | `cover/cover-9x16.png`, `cover-16x9.png`, `cover-4x5.png`, `cover-1x1.png` |
| Status | `NOTES.md` `Published:` checklist line; project `README.md` table |

## Appendix B: proposed plugin layout

```
plugins/onair/
  .claude-plugin/plugin.json   name "onair", displayName "OnAir", version
  README.md
  CHANGELOG.md
  skills/
    setup/        install agent-browser, log in and save sessions
    prepare/      scripts/prepare.mjs (// @ts-check, Node 22, node: built-ins only)
    youtube/      connector steps + page landmarks
    instagram/    connector steps + page landmarks
```
</appendices>

Author an execution plan that builds the OnAir plugin in the oncue repo: deliver the Roadmap phases 1 to 6 (groundwork A, setup B, prepare C, YouTube D, Instagram E, publish log F) in roadmap order, and leave phase 7 (API research spike) and phase 8 (further platforms) as named follow-ups. Draft real, actionable steps naming the files each one touches; do not restate the headings above as steps. Treat the locked decisions as settled inputs, keep all JavaScript type-safe (`// @ts-check` .mjs, Node 22, node: built-ins only), and carry the open questions into the plan's unresolved-questions section rather than answering them.
