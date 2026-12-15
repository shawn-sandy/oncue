---
status: in-progress
type: feature
created: 2026-12-15
issue: https://github.com/shawn-sandy/oncue/issues/105
artifact-url: https://claude.ai/artifact/RnfyQEsxwJmqJDrFEWnCNB
glance: OnCue makes the video; OnAir gets it out. A second plugin in this repo publishes one finished video at a time: it turns that video into a post kit and uploads it to YouTube or Instagram through a saved browser login, with a human yes before anything goes public.
---

# Plan: Put OnCue videos On Air

## Objective

Shawn can take one finished OnCue video, right after making it, and get it onto YouTube or Instagram from one skill call, with captions, platform copy and credits filled in, and nothing going public until he says yes. Done when: running `onair:youtube` on one finished video leaves the video uploaded to YouTube as Unlisted with its title, description and captions, and `log.mjs --check <folder> youtube` exits 0 because the URL is recorded in `publish/log.json` and the `NOTES.md` Published line.

## Context

The engine stops at `short.mp4`. Nothing in the repo uploads, writes a captions file or writes platform copy. The `NOTES.md` `Published:` line and the project README's Published column are scaffolded by `new-project.mjs` but never filled. Every input a post needs is already in the video folder: `short.mp4`, `short.json` (`title`, `format`), `words.json`, `music.json` `credit`, `research.md` sources and `cover/cover-*.png`.

Source: the converged proposal at `docs/prompts/proposal-add-onair-plugin.md`.

Risks carried from the proposal:
- **Terms of service.** YouTube's terms bar automated access without permission, and Meta's terms are similar. Mitigation: one human-paced upload at a time in a visible browser, and official-API connectors as a later phase.
- **Upload pages change without notice.** A failed step stops and reports. A half-filled post is never shared.
- **Runs only on Shawn's computer.** The cloud workspace cannot reach youtube.com or instagram.com.
- **Saved sessions act as credentials.** They are stored in `~/.onair/`, outside every repo.

## Decisions

- OnAir publishes one video at a time. Every skill takes a single video, named by its number, name or folder (`projects/<project>/videos/NNN-F-slug/`), the same way `oncue:update` finds a video. Publishing a whole folder of videos at once is a later option, not part of this plan.
- One connector skill per platform, called by name; YouTube and Instagram first.
- Connectors drive the platform's web upload page with agent-browser on a saved named session (`onair-youtube`, `onair-instagram`). There are no fixed Playwright scripts, so a connector is prose steps plus a page-landmarks reference.
- Never public without a yes: YouTube uploads as Unlisted until approved (decided 2026-12-15, over Private, so the link can be watched and shared for review); Instagram stops before Share.
- The plugin is `plugins/onair`, displayName OnAir, and its skills are invoked as `onair:<skill>`.
- Captions: an SRT built from `words.json` goes to YouTube; Reels rely on Instagram's auto-captions.
- Each plugin keeps its own changelog. OnCue keeps `vX.Y.Z` tags and its README changelog. OnAir uses `plugins/onair/CHANGELOG.md` and `onair-vX.Y.Z` tags.
- Scripts are `// @ts-check` `.mjs`, Node 22, `node:` built-ins only, matching `record.mjs` and `validate.mjs`.
- Post now only in 0.1.0; scheduling is a later follow-up. OnAir starts at 0.1.0 while connectors are experimental.
- Wording the validator rejects outside a `setup` skill (host and tool names) lives in `onair:setup`.
- Not red-green-verify phased: lanes carry the shape, and each lane writes its tests before the code they cover.

## Files

- scripts/validate.mjs (modified) — read each plugin's changelog from `<source>/CHANGELOG.md` when it exists, else root `README.md`
- scripts/test/validate.test.mjs (modified) — cases for a second plugin with its own changelog
- scripts/release.sh (modified) — release every marketplace plugin; `vX.Y.Z` for oncue, `<name>-vX.Y.Z` for others
- .github/workflows/release.yml (modified) — trigger on any `plugins/*/.claude-plugin/plugin.json` or `plugins/*/CHANGELOG.md`
- plugins/onair/.claude-plugin/plugin.json (new) — name, displayName, version 0.1.0, author, keywords
- plugins/onair/skills/setup/SKILL.md (new) — install agent-browser, log in per platform, status, logout
- plugins/onair/skills/prepare/SKILL.md (new) — build and approve the post kit
- plugins/onair/skills/prepare/scripts/prepare.mjs (new) — writes `publish/captions.srt`, `publish/copy.md`, `publish/checks.json`
- plugins/onair/skills/prepare/scripts/log.mjs (new) — records a confirmed post; `--check` mode
- scripts/test/onair-prepare.test.mjs (new) — fixture-folder tests for prepare.mjs and log.mjs
- plugins/onair/skills/youtube/SKILL.md (new) — YouTube Studio connector
- plugins/onair/skills/youtube/references/studio-landmarks.md (new) — page landmarks per upload step
- plugins/onair/skills/instagram/SKILL.md (new) — Instagram Reel connector
- plugins/onair/skills/instagram/references/web-landmarks.md (new) — page landmarks per create step
- .claude-plugin/marketplace.json (modified) — add the `onair` entry
- plugins/onair/README.md (new) — what OnAir does, setup, risks
- plugins/onair/CHANGELOG.md (new) — `### 0.1.0 (date)` entry
- CLAUDE.md (modified) — two plugins, per-plugin versioning and tags
- README.md (modified) — point to OnAir

## Steps

### Lane: tooling (owns: scripts/validate.mjs, scripts/test/validate.test.mjs, scripts/release.sh, .github/workflows/release.yml)

1. [x] Add failing cases to `scripts/test/validate.test.mjs`. A fixture marketplace with a second plugin whose `### 0.1.0 (date)` entry lives in `plugins/<name>/CHANGELOG.md` passes. The same plugin with no entry fails. Why: multi-plugin releases must not need a shared root changelog. Verify: `node --test scripts/test/validate.test.mjs` fails on the new cases only.
2. [x] Change the changelog check in `scripts/validate.mjs` to read `<source>/CHANGELOG.md` when that file exists and fall back to root `README.md`. Why: OnCue keeps its README changelog while OnAir gets its own. Verify: `node --test scripts/test/validate.test.mjs` passes, and `node scripts/validate.mjs` still passes on the current repo.
3. [x] Make `scripts/release.sh` loop over `.claude-plugin/marketplace.json` plugins. Tag `oncue` as `vX.Y.Z` (unchanged) and any other plugin as `<name>-vX.Y.Z`, titled with its displayName and taking notes from that plugin's changelog. Keep the existing skip when the tag exists. In `.github/workflows/release.yml`, widen the paths to `plugins/*/.claude-plugin/plugin.json` and `plugins/*/CHANGELOG.md`. Why: releases keep working with two plugins without clashing tags. Verify: `DRY_RUN=true scripts/release.sh` in a checkout with `gh` prints "already exists" for the current oncue version and nothing for missing plugins.

### Lane: onair-core (owns: plugins/onair/.claude-plugin/**, plugins/onair/skills/setup/**, plugins/onair/skills/prepare/**, scripts/test/onair-prepare.test.mjs)

4. [x] Create `plugins/onair/.claude-plugin/plugin.json` with name `onair`, displayName `OnAir`, version `0.1.0`, author Shawn Sandy, homepage and repository matching oncue's, and keywords youtube, instagram, publishing, captions. Why: the validator and marketplace need a manifest. Verify: `node -e "JSON.parse(require('fs').readFileSync('plugins/onair/.claude-plugin/plugin.json','utf8'))"` exits 0.
5. [x] Write `scripts/test/onair-prepare.test.mjs` against a temp fixture video folder (`short.json`, `words.json`, `music.json`, `research.md`, a tiny `short.mp4` stub, `NOTES.md` from the new-project template). It asserts:
    - `captions.srt` cue times match `words.json`
    - `copy.md` holds the title, the music credit and every research source URL, with `#Shorts` on a vertical YouTube block
    - `checks.json` flags a missing `short.mp4`
    - `log.mjs` writes log.json, ticks the NOTES.md Published line with URL and date, and refuses a second youtube entry without `--force`
    - `--check` exits non-zero before a log entry and 0 after
   Why: the post kit and the log are the parts that can be proven without a live platform. Verify: `node --test scripts/test/onair-prepare.test.mjs` fails because the scripts do not exist.
6. [x] Write `plugins/onair/skills/prepare/scripts/prepare.mjs` (`// @ts-check`, `node:` built-ins).
    - It reads the folder, groups `words.json` into cues of at most 42 characters and about 3 seconds, and writes `publish/captions.srt`.
    - It writes `publish/copy.md`, with one block per platform. Each block carries the facts (title, credit, sources) and marked spots for the description and hashtags.
    - It writes `publish/checks.json`: the file exists, the aspect comes from `format`, and the duration comes from ffprobe when present. It flags a Reel outside 3-90 s or a vertical YouTube Short over 3 minutes.
   Why: one deterministic kit both connectors read from. Verify: the prepare cases in `node --test scripts/test/onair-prepare.test.mjs` pass.
7. [x] Write `plugins/onair/skills/prepare/scripts/log.mjs`. `log.mjs <folder> <platform> --url <u> --visibility <v>` appends to `publish/log.json` and rewrites the `NOTES.md` `Published:` line, one line per platform. It fills the project README Published cell for that video when the table row exists. `--check <folder> <platform>` exits 0 only when the entry exists. It refuses duplicates without `--force`. Why: nothing posts twice, and the status Shawn checks by hand is recorded. Verify: all cases in `node --test scripts/test/onair-prepare.test.mjs` pass.
8. [x] Write `plugins/onair/skills/prepare/SKILL.md`. It runs `prepare.mjs`, drafts each platform's description and hashtags in `copy.md` from `story.md`, the narration and the facts, shows the kit, and waits for approval. Approval is recorded as `Approved: <date>` at the top of `copy.md`, and connectors refuse an unapproved kit. Why: copy is reviewed once and reused, so connectors never improvise text. Verify: `node scripts/validate.mjs` passes the `skill prepare` check.
9. [x] Write `plugins/onair/skills/setup/SKILL.md`.
    - It checks Node 22+, installs agent-browser if missing (`npm install -g agent-browser`, `agent-browser install`), and opens each platform's login page in a visible browser under the named session so Shawn signs in once, 2FA included.
    - Session state is saved under `~/.onair/`. Confirm the exact session and state commands from `agent-browser --help` while building.
    - It reports which platforms are logged in, and offers `logout <platform>`, which deletes that session.
    - It states that OnAir runs only on this computer, and names the terms-of-service risk once.
   Why: logins and tool wording live in one place the validator allows. Verify: `node scripts/validate.mjs` passes `skill setup`. On Shawn's machine, a second run reports both platforms logged in without asking for a password.

### Lane: connectors (owns: plugins/onair/skills/youtube/**, plugins/onair/skills/instagram/**; after: onair-core)

10. [x] Write `plugins/onair/skills/youtube/SKILL.md` and `references/studio-landmarks.md`.
    - Require an approved kit, and refuse if `publish/log.json` already has youtube.
    - In the `onair-youtube` session, open YouTube Studio's upload dialog, use agent-browser's `upload` to attach `short.mp4`, and fill the title and description from `copy.md`.
    - Set "not made for kids" unless the kit says otherwise. Upload `captions.srt` under Subtitles. Set the thumbnail from `cover/cover-16x9.png` only for 16:9 videos.
    - Set visibility to Unlisted and save. Show the watch link and a summary, then ask Public or keep unlisted. No scheduling in 0.1.0.
    - Call `log.mjs` with the final visibility. Stop and report at any step whose landmark is missing.

    Why: this is the Objective's path. Verify: on Shawn's computer, run it on a test video. Studio shows it Unlisted with the title, description and captions, and `log.mjs --check <folder> youtube` exits 0.
11. [x] Write `plugins/onair/skills/instagram/SKILL.md` and `references/web-landmarks.md`.
    - Require an approved kit and a vertical video that passes checks, and refuse a duplicate.
    - In the `onair-instagram` session, open Create, choose Reel, and attach `short.mp4`.
    - Set the cover from `cover/cover-9x16.png` or a frame, and paste the caption from `copy.md`.
    - Stop before Share and show the filled post. Share only on yes, then read the post URL and call `log.mjs`.

    Why: second platform with the same gate. Verify: on Shawn's computer, a test run stops at Share with everything filled. Answering no leaves nothing posted and no log entry.

### Lane: lead (after: tooling, onair-core, connectors)

12. [x] Add the `onair` entry to `.claude-plugin/marketplace.json` (`source: ./plugins/onair`, description, category productivity, tags). Write `plugins/onair/README.md`, covering what OnAir does, the skill order setup → prepare → youtube/instagram, local-only and terms risk, and logout. Write `plugins/onair/CHANGELOG.md` with `### 0.1.0 (2026-12-15)`. Update `CLAUDE.md` for two plugins and per-plugin versioning and tags, and point root `README.md` to OnAir. Why: the plugin becomes installable as `onair@oncue` and the docs match the repo. Verify: `npm run validate` passes with both plugins, and `claude plugin validate .` passes where the CLI is installed.

## Tests

Tier 1 — This plan changes application code
- Objective: a YouTube upload is recorded and unlisted. File: plugins/onair/skills/prepare/scripts/log.mjs; Type: smoke; Asserts: after `onair:youtube` runs on a finished video folder, the video is Unlisted on YouTube with title, description and captions, and its URL is in publish/log.json and the NOTES.md Published line; Run: node plugins/onair/skills/prepare/scripts/log.mjs --check projects/test/videos/001-s-onair-test youtube
- Unit: post kit and publish log. File: scripts/test/onair-prepare.test.mjs; Targets: prepare.mjs, log.mjs; Key cases: SRT cue timing from words.json, copy.md carries title + credit + sources, #Shorts on vertical, missing short.mp4 flagged, duplicate refused, --check before and after
- Integration: multi-plugin validator. File: scripts/test/validate.test.mjs; Targets: validate.mjs changelog check; Key cases: per-plugin CHANGELOG.md entry passes, missing entry fails, oncue README entry still passes

## Acceptance Criteria

- [x] `npm run validate` passes with both `oncue` and `onair` in the marketplace
- [x] `prepare.mjs` on a finished video folder writes captions.srt whose cues match words.json, and copy.md containing the title, music credit and research sources
- [x] `onair:youtube` leaves the video Unlisted with title, description and captions, and posts nothing public without a yes
- [ ] `onair:instagram` fills a Reel and shares nothing without a yes (not run live: Shawn said to skip Instagram on 2026-12-15; the skill and its landmarks are written but untested against instagram.com)
- [x] After a confirmed post, NOTES.md and publish/log.json carry the URL and date, and a second run for the same platform is refused
- [x] `DRY_RUN=true scripts/release.sh` plans `onair-v0.1.0` and leaves oncue's `vX.Y.Z` tags unchanged

## Verification

On Shawn's computer, after installing both plugins from the local marketplace:
1. Run `onair:setup` and log in to YouTube and Instagram.
2. Pick a finished test video, run `onair:prepare`, and approve the kit.
3. Run `onair:youtube`. Check YouTube Studio shows the video Unlisted with title, description and captions.
4. Run `log.mjs --check` and confirm it exits 0.
5. Run `onair:instagram` and answer no at Share. Confirm nothing posted and no log entry.
6. In the repo, `npm run validate` and `DRY_RUN=true scripts/release.sh` behave as the criteria state.

## Completion Report

- Instagram live check — not run. Shawn said to skip Instagram on 2026-12-15, and the built-in browser is signed out of instagram.com. The skill and its landmarks are written but untested against the site, so that criterion stays open and the plan stays in-progress.
- Setup with agent-browser logins — not run. Shawn asked for the session's built-in browser instead of the agent-browser window, so step 9's second-run check and Verification step 1 were not exercised.
- Live YouTube run — passed on video `004-s-write-the-story-first` (a 56.7 s vertical Short), uploaded through YouTube Studio in the built-in browser. Studio showed it Unlisted with the approved title and description and a Published subtitle track, and `log.mjs --check` exited 0.
- Older project layout — that video lives in `scripts/`, `audio/` and `renders/` with `CHECKLIST.md` in place of `NOTES.md`, so `log.mjs` gained a tested `CHECKLIST.md` fallback and the kit was built in a scratch folder and copied beside `short.json`.
- Picking the file — the built-in browser attaches at most 10.4 MB, so Shawn picked the file in the upload dialog. The connector now reads the dialog's Filename back before filling anything.
- Skill invocation — the skills were followed by hand in this session, not invoked from an installed copy of the plugin.
- Repo checks — `npm run validate` passed with both plugins (97 tests), and `DRY_RUN=true scripts/release.sh` printed `v2.31.0 already exists` and `Would create release onair-v0.1.0`.

## Next Steps

- Publish a whole folder of videos at once
  A later option. It runs the one-video flow for each unpublished video in a project, with one approval per video.
  ```text
  Add batch publishing to OnAir (plugins/onair in shawn-sandy/oncue): given a project folder, list its videos whose publish/log.json has no entry for the chosen platform, run onair:prepare and the platform connector on each one in turn, and ask for approval per video. Reuse log.mjs so nothing posts twice.
  ```
- API research spike: cost, quotas, approvals and existing API tools
  Phase 7 of the proposal. Decide build vs. use before writing API connectors.
  ```text
  Research official-API publishing for OnAir (shawn-sandy/oncue, plugins/onair): YouTube Data API (videos.insert 100/day bucket, captions.insert 400 units, private-until-audit), Instagram Graph API via Facebook Login for Business (resumable upload, 100 posts/24h), plus unified APIs (Buffer, Upload-Post, Ayrshare). Compare cost, approval time and effort, and recommend whether to build onair:youtube-api / onair:instagram-api or adopt an existing tool. Write the result as a proposal with /plan-agent:build-proposal.
  ```
- LinkedIn, Facebook and X connectors, one skill each
  ```text
  Add onair:linkedin, onair:facebook and onair:x to plugins/onair following the youtube and instagram connector pattern: approved kit required, named agent-browser session, stop before posting, log.mjs after a yes. Extend prepare.mjs copy.md blocks for each platform.
  ```

## Resources

- [Proposal prompt](../prompts/proposal-add-onair-plugin.md) — the decisions this plan implements
- [agent-browser](https://github.com/vercel-labs/agent-browser) — sessions, state, upload command
- [YouTube Terms of Service](https://www.youtube.com/static?template=terms) — the automated-access clause behind the risk
- [Instagram content publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing/) — for the later API phase
