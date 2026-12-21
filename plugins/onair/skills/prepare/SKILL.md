---
name: prepare
description: Build and approve the post kit for one finished video - a captions file made from the word timings, platform copy grouped by character limits (YouTube; Instagram and TikTok; LinkedIn and Facebook; X, Threads and Bluesky), a blog post draft, pre-flight checks, and review pages with a copy button on every field, written to publish/ beside short.json. The copy is reviewed once here and reused by every connector. Use when the user wants to publish, post or upload a finished video, asks for captions, an SRT, a YouTube description, an Instagram, TikTok, LinkedIn, Facebook, X, Threads or Bluesky post, hashtags, or a blog post for a video, or says "prepare 03 for posting".
compatibility: 'Read and write access to the video folder. Node.js 22+. ffprobe (optional) adds the video length to the checks. No browser and no login needed.'
argument-hint: '<video number, name or folder>'
---

# Prepare

One video at a time. This skill turns a finished video folder into a post kit and gets the person's yes on the words. Connectors never write copy; they paste what was approved here.

## 1. Find the video

Take one video, named by number, name or folder. The workspace root is the folder holding `projects/`; videos live in `projects/<project>/videos/NNN-F-slug/`.

| Request names | Match | Several matches | None |
| --- | --- | --- | --- |
| A number: `3`, `03` | Pad to three digits; match `^003-[sp]-` in every `projects/*/videos/` | List each as `project/NNN-F-slug` and ask | List the five most recently changed videos and ask |
| Words: `pricing short` | Case-insensitive part of the slug after `NNN-F-` | List and ask | Same |
| A folder holding `short.json` | Use it as given | - | Say no `short.json` was found there |
| A library folder holding `video.md`, or that `video.md` (the oncue collect-videos skill saves one per video, by default under `~/Movies/OnCue`) | Pass it as given: the scripts resolve it | - | - |

A library folder stands for its `source` folder (the one with `short.json`, named in `video.md`) while that folder still holds `short.json`, so the kit and the publish log stay in one place; once the source is gone, such as a deleted worktree, the library folder itself is used. It holds what collect-videos saved with the video: `short.mp4`, the covers, `short.json`, `words.json`, `music.json`, `research.md`, `story.md`, `build/timeline.json` and the `publish/` kit and log. `prepare.mjs` prints the folder it used as `video folder: <path>` on its first line: every later step, here and in the connectors, reads its files in that folder. The one exception is `log.mjs`: give it the library folder the person named. It records in the same folder, but it also adds any post from the library's own log first, a post made while the source was gone, so that post is never made again. A library folder with no `short.json` was saved before collect-videos kept these files: run collect-videos again while a checkout of the video still exists; if none does, it cannot be prepared.

An older project keeps a video's files apart, in `scripts/<video>/`, `audio/<video>/` and `renders/<video>.mp4`. Its video folder is `scripts/<video>/`: build the kit in a scratch folder holding copies of `short.json`, `words.json`, `research.md`, `build/timeline.json` and the render as `short.mp4`, then copy the resulting `publish/` into `scripts/<video>/`, and say that you did. For that project the finished video is `renders/<video>.mp4`: wherever a connector checks for or attaches `short.mp4`, use that file.

Never pick one of several matches yourself. A video with no `short.mp4` (or, in an older project, no `renders/<video>.mp4`) is not finished: say so and stop.

## 2. Build the kit

```bash
node <skills>/prepare/scripts/prepare.mjs <video folder>
```

| Writes | From |
| --- | --- |
| `publish/captions.srt` | `words.json`, shifted by the render's lead (`build/timeline.json`), in cues of at most 42 characters and about 3 seconds |
| `publish/copy.md` | `short.json` title, `music.json` credit, every URL in `research.md`, with marked spots to write for four groups: YouTube; Instagram (also TikTok); LinkedIn and Facebook; X, Threads and Bluesky |
| `publish/blog.md` | a blog post draft with marked spots, and the `Facts used` bullets from `story.md` when it has them |
| `publish/checks.json` | `short.mp4` exists, its size from `format`, its length from ffprobe; a Reel must be vertical and 3 s to 3 minutes (Instagram recommends no longer Reel to new audiences), a vertical YouTube Short at most 3 minutes; `covers`, the path of the `16x9` and `9x16` cover PNGs (in `cover/`, or beside `short.mp4` in a library folder), or `null`. YouTube's `thumbnail` is the cover in the video's own shape (`9x16` for a Short, `16x9` otherwise): YouTube is not ready when that cover is missing, is not a PNG or JPEG, or is 2 MB or more. YouTube's `warnings` name a `copy.md` with no `### Tags` line, an empty one, or tags over 500 characters; a warning does not stop the upload |

A second run rebuilds the captions and checks and keeps `copy.md` and `blog.md`; `--force` rewrites both and drops the approval. Exit 1 means no `short.json` or a malformed JSON file (the message names it).

Read the last lines it prints: a platform that is not `ready` lists why. Tell the person, and write copy only for the platforms that are ready. Delete the whole section of a platform that is not ready from `copy.md`, heading and markers included, so the kit can be approved for the others; `--force` brings it back once the video qualifies.

## 3. Write the copy

Fill each `<!-- write: ... -->` spot in `publish/copy.md`, and remove the marker:

- Write from `story.md`, the `vo` lines of `short.json` and the facts in the file. Add no claim, number or name the video does not make.
- YouTube description: what the video shows in the first line, then two short paragraphs at most. Keep the `Music:` line exactly as written. `Sources:` lists every link found in `research.md`: remove any that is not a source for something the video says, such as a review page or another private link, and say which you removed.
- Hashtags: specific to the topic. Keep `#Shorts` where the script put it.
- YouTube Tags: four or five, comma-separated on one line, drawn from `story.md`, `short.json`, `research.md` and the hashtags just chosen. Specific ones first: the product or plugin name, the feature or command the video shows, the topic. Add `youtube shorts` last, for a Short only, when there is room. No tag the video does not support, no competitor names, no trending terms that mislead. `--check-copy` counts them against YouTube's 500 characters (commas, and the quotes Studio adds around a tag with a space, included).
- The title comes from `short.json`. Change it only when the person asks, and keep it within 100 characters.
- Instagram (also TikTok): the first line makes someone stop scrolling, then one short paragraph; hashtags last, at most 30.
- LinkedIn and Facebook: who this helps and the one thing to take away, in two or three short paragraphs; the link goes last.
- X, Threads and Bluesky: one or two lines and the link, at most 280 characters, so the one draft fits all three. No wall of hashtags.
- Plain words, no emoji unless the person's own copy uses them.

Then fill `publish/blog.md` the same way: a title, a one-sentence summary, and 300 to 600 words in two to four sections, each with a `### ` heading, written from the same files. Every fact in the post must be one of the `Facts used` bullets at its foot (or in `research.md`); add none. Leave the `## Video` spot as `<!-- write: ... -->` until the video is posted, then put its link there.

Check the copy against each platform's limits (the `LIMITS` table in `prepare.mjs`, counted in code):

```bash
node <skills>/prepare/scripts/prepare.mjs <video folder> --check-copy
```

It lists any field over a limit, with its count and the platform, and any marker left. Fix every field it names before showing the copy.

## 4. Show it and wait for a yes

Build the review pages:

```bash
node <skills>/prepare/scripts/review-page.mjs <video folder>
```

It writes `publish/review.html`, every section of `copy.md` with each platform's character count and a Copy button on every field (and Copy all per section), and `publish/blog.html`, the blog draft laid out to read with Copy as Markdown, Copy as plain text and a Copy button per section. When the host can publish HTML pages, publish both, reusing the URLs recorded in the video's notes, and record new ones there; otherwise show `copy.md` and `blog.md` in the reply. Show the first few caption cues and the checks too. Ask the person to approve or change it. Apply changes, run `review-page.mjs` again, republish, and show it again.

The tags are part of the copy: they are shown and approved with the rest. Only on a clear yes, replace the `Approved: no` line with `Approved: <today's date, YYYY-MM-DD>`. That one approval covers `copy.md` and `blog.md`. Any later edit to either puts it back to `Approved: no` until they say yes again.

## 5. Drop the blog draft in the project's site

Only when the project's `onair.json` has a `blog` entry (`{ "blog": { "repo": "<site repo checkout>", "posts": "<posts folder>", "example": "<an existing post>" } }`, for Serve513 the 513 repo's `src/content/posts` and one of its public posts), and only after the approval:

```bash
node <skills>/prepare/scripts/blog-destination.mjs <video folder> --repo <checkout> --posts <folder> --example <post file>
```

It commits the draft as an unpublished post (`publish: false`, or `draft: true` when the example uses `draft`) on a new branch `blog/<slug>`, copying the example's file type and its `author` and `layout` lines. Push the branch and open a pull request into the site's default branch, and give the person its link. Never merge it, and never set it to publish: the site owner does that. It refuses an unapproved kit, a draft with markers left, a site checkout with uncommitted changes and a post that already exists. Without a `blog` entry, the published blog page is the output.

## The gate connectors apply

A kit is approved when `publish/copy.md` has an `Approved:` line with a date and no `<!-- write:` marker left. [youtube](../youtube/SKILL.md) and [instagram](../instagram/SKILL.md) refuse anything else.

## The publish log

`log.mjs` belongs to the connectors; run it only after a post is confirmed on the platform.

```bash
node <skills>/prepare/scripts/log.mjs <video folder> <platform> --url <url> --visibility <public|unlisted|private> [--force]
node <skills>/prepare/scripts/log.mjs --check <video folder> <platform>
```

It records the post in `publish/log.json`, writes one `Published:` line per platform in `NOTES.md` (`CHECKLIST.md` in an older project that has no `NOTES.md`) and fills the Published cell of the video's row in the project README. A platform already recorded is refused with exit 1; `--force` replaces the entry, for a change of visibility. `--check` exits 0 when the post is recorded and 1 when the platform has no post. Exit 3 means the records are damaged or disagree (an unreadable `log.json`, or a post in it that is missing from the `Published:` line): that is never a reason to post again.
