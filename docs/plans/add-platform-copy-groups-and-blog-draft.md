---
status: in-progress
type: feature
created: 2026-12-17
effort: medium
workflow: never
glance: Episode 011's YouTube title, description and blog post were written by hand in chat because nothing produced them per platform. OnAir's prepare skill already writes YouTube and Instagram copy; this grows it to write copy for every platform in a few groups set by character limits, plus a blog post draft, and to show it all on one review page with copy buttons.
---

# Plan: Write every platform's post and a blog draft from one approved kit

## Objective

After a video is finished, one run of OnAir's prepare skill gives the person ready-to-paste copy for YouTube, Instagram and TikTok, LinkedIn and Facebook, and X, Threads and Bluesky, each within that platform's limits, plus a blog post draft, all on one published review page they approve once. Done when: running prepare on Serve513 episode 011 publishes a review page whose every section fits its platform's limits, with a copy button each, and the blog draft states only facts in the video's `story.md`.

## Context

`plugins/onair/skills/prepare/` builds `publish/copy.md` with YouTube and Instagram sections, `publish/captions.srt` and `publish/checks.json`, then waits for an `Approved:` line that the youtube and instagram connectors check. For episode 011 the copy was written by hand in chat, the `#Shorts` hashtag was missed, and a separate session wrote the Serve513 blog post (shawn-sandy/513#971) from the same story.

Grouping by limit keeps the number of drafts small: platforms with similar limits share one draft, with a per-platform trim only where a hard limit differs.

Risks: limits change (mitigate: keep them in one table in `prepare.mjs`, with the date checked, and count characters in code, not by eye); the blog draft inventing facts (mitigate: same rule as copy, facts only from `story.md`, `vo` lines and `research.md`); the existing approval gate (mitigate: keep `copy.md` and its `Approved:` line as the single gate, so connectors need no change).

## Decisions

- Grow `prepare`, no new skill: one kit, one approval, one gate the connectors already read.
- Groups: **Video** (YouTube title within 100 characters, description), **Caption** (Instagram, TikTok: caption within 2,200, hashtags), **Professional** (LinkedIn, Facebook: a few short paragraphs, link last), **Short** (X within 280, Bluesky within 300, Threads within 500: one draft cut to 280 so it fits all three).
- The blog draft is `publish/blog.md`: a title, a summary line and 300 to 600 words in sections, with the video's link left as a marked spot. It is platform independent: it is published as its own artifact page, with a Copy button for the whole post as Markdown, one for plain text, and one per section, so it can be pasted into any blog.
- A project can name a blog destination in its notes (for Serve513, the shawn-sandy/513 posts collection). When it does, prepare also drops the approved draft there as an unpublished post on a branch, copying an existing post's frontmatter, and opens a pull request. Without one, the artifact is the only output.
- The review page is published as an artifact when the host can publish HTML, otherwise `copy.md` is shown in chat, as today.

## Files

- plugins/onair/skills/prepare/scripts/prepare.mjs (modified) — platform limits table, new sections and markers in `copy.md`, `blog.md` skeleton, a length check per section
- plugins/onair/skills/prepare/SKILL.md (modified) — writing rules per group, the blog draft, the review page
- plugins/onair/skills/prepare/scripts/review-page.mjs (new) — builds `publish/review.html` from `copy.md` and `publish/blog.html` from `blog.md`, both with Copy buttons
- plugins/onair/skills/prepare/scripts/blog-destination.mjs (new) — writes the approved draft into a project's named site repo on a branch
- scripts/test/onair-prepare.test.mjs (modified) — sections, limits, blog skeleton, review page
- plugins/onair/CHANGELOG.md, plugins/onair/.claude-plugin/plugin.json (modified) — version and entry

## Steps

1. [x] Add a limits table to `prepare.mjs` (platform, group, field, limit, date checked) and write the new `copy.md` sections with `<!-- write: ... -->` markers: Video, Caption, Professional, Short, keeping the existing YouTube and Instagram content and the `Music:` line. Why: every platform gets a draft from one run. Verify: `node --test scripts/test/onair-prepare.test.mjs` passes new cases for the four sections on a fixture video.
2. [x] Add a length check: after the copy is written, `prepare.mjs --check-copy` counts each section against its limits and prints any over-limit field with its count. Why: copy never goes out cut off. Verify: a fixture with a 300-character Short draft fails naming X; a 270-character one passes.
3. [x] Write `publish/blog.md` from `story.md` with markers for title, summary, sections and the video link. Why: every video gets a blog draft from the same facts. Verify: the fixture's skeleton has every marker and the facts list from `story.md`.
4. [x] Add `review-page.mjs`: one self-contained HTML page with a section per group, the platforms it covers, each field (title, description, caption, hashtags) with its live character count and its own Copy button that copies exactly that field's text, plus a Copy all button per platform, and the approval status. Build a second page from `blog.md` the same way: the post laid out to read, with Copy as Markdown, Copy as plain text and a Copy button per section. Publish both as artifacts. Why: the person reviews everything on a phone and pastes each field with one tap. Verify: on a phone, each Copy button puts exactly that field's text on the clipboard (checked by pasting into a notes app), and the blog page's Markdown copy matches `blog.md`.
5. [x] Add the blog destination: read an optional `Blog:` line in the project notes (repo, posts folder, an example post); when present and the kit is approved, write the draft there as an unpublished post on a new branch and open a pull request, never merging. Why: for Serve513 the draft lands in the site without a hand copy, as shawn-sandy/513#971 was done by hand. Verify: on a fixture with a `Blog:` line pointing at a temp git repo, the post file appears on a branch with the example's frontmatter and `publish: false`.
6. [x] Update `SKILL.md`: the writing rules per group (Short: one line and a link, no hashtag wall; Professional: who it helps and one takeaway; Caption: first line hooks, hashtags last), `#Shorts` kept on YouTube, publishing the review page, and that one approval covers all groups and the blog draft. Why: the skill writes good copy for each group without being told. Verify: `npm run validate` passes.
7. [x] Run prepare on Serve513 episode 011 (scratch copy) and publish its review page. Why: proves the objective on a real episode. Verify: `--check-copy` passes, the page shows every group, and the blog draft matches the facts in its `story.md`.
8. [x] Bump OnAir's version and add the changelog entry. Why: the release workflow needs it. Verify: `npm run validate` passes.

## Tests

Tier 1 — This plan changes application code
- Objective: episode 011 kit. File: scripts/test/onair-prepare.test.mjs; Type: smoke; Asserts: prepare on a fixture shaped like 011 writes all four groups and `blog.md`, and `--check-copy` passes once the fixture's copy is filled; Run: node --test scripts/test/onair-prepare.test.mjs
- Unit: limits. File: scripts/test/onair-prepare.test.mjs; Targets: the limits table and `--check-copy`; Key cases: X at 280 and 281, YouTube title at 100 and 101, a missing section, a leftover marker
- Unit: review page. File: scripts/test/onair-prepare.test.mjs; Targets: review-page.mjs; Key cases: every section present, copy text equals `copy.md` text, approval shown

## Acceptance Criteria

- [x] One prepare run gives drafts for YouTube, Instagram, TikTok, LinkedIn, Facebook, X, Threads and Bluesky, grouped into four sections.
- [x] Every section fits its platform's limits, and an over-limit field is reported with its count before approval.
- [x] A blog post draft is written with every fact traceable to `story.md` or `research.md`.
- [x] One published review page shows every section, and every field has its own Copy button that copies exactly that text.
- [x] The blog draft is published as its own artifact with Copy as Markdown, Copy as plain text and per-section Copy buttons.
- [ ] For a project with a blog destination (Serve513), the approved draft lands in its site repo as an unpublished post in an open pull request.
- [x] The youtube and instagram connectors still read the same approved `copy.md` with no change.

## Verification

Run `npm run validate` and `node --test scripts/test/onair-prepare.test.mjs`. Then run prepare on a copy of Serve513 episode 011 and fill the copy, run `--check-copy`, publish the review page, open it on a phone, copy each field into a notes app, and compare the blog draft with `story.md` line by line.

## Next Steps

- Add the video to the blog post once it is live
  After the YouTube upload, fill the post's video link and embed from the publish log.
  ```text
  In shawn-sandy/oncue, plan an OnAir step that, after log.mjs records a YouTube post, adds the video link to the approved blog draft and to the open blog pull request named in the project's Blog: line.
  ```

## Unresolved Questions

- Should TikTok join the Caption group now, or wait until OnAir has a TikTok connector?
- Should the blog draft follow a project's own post format when the project names a site repo?
