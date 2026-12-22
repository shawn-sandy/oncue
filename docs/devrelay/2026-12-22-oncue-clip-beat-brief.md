---
status: done
created: 2026-12-22
---

# Implementation brief: OnCue clip beat

**Goal:** Let any local MP4 play inside an OnCue video with text and cards on top, so 3D orbits, screen recordings and other footage move behind the story.

**Scope:**

- A `clip` scene kind: `src` (local MP4), `alt`, and optional start cue. It fills the frame like a `picture` beat.
- Content sits on top of the clip: title, caption, cards and custom `html` content, each entering on its cue word, with an optional shade behind it for readability.
- Playback starts at the beat start or the cue word, then holds the last frame. A longer clip is cut off at the beat's end.
- The engine unpacks the clip into frames with ffmpeg and shows the one that matches each rendered frame, so renders stay repeatable.
- Stills and the deck show the clip's last frame with the content over it. The `depth` skill renders to this beat.

**Constraints:**

- Existing specs render as before. No new npm dependency.
- The clip's sound is ignored.
- Not included: transparent clips layered in front of cards, looping, speed changes, remote URLs.
- Rebuild and commit `dist/`.

**Acceptance criteria:**

- [x] `check` accepts a valid clip beat and names the field for a missing or unreadable file.
- [x] In a rendered MP4, frames at three times within the beat match the source clip's matching frames.
- [x] A clip shorter than its beat holds its last frame; a longer one does not change the video's length.
- [x] Capturing the same time twice, on different capture pages, gives the same picture.
- [x] Title, caption, cards and `html` content appear over the moving clip on their cue words, and stay readable and inside the frame at 9:16 and 16:9.
- [x] Stills and the deck show the last frame with that content, and the existing engine tests pass.

**Notes (follow-up, as of 2026-12-22):**

- Merged in pull request #155. The release it should trigger has not been checked.
- Site: the blog post and depth skill update are in oncue-app pull request #50. Merging should publish the post.
- Site tests: 37 fail, the same with and without that change.
- Promo stories: branch `claude/oncue-3d-promo-stories` in media-projects had no pull request.

**Delivery:** One PR on shawn-sandy/oncue with tests, spec docs, the `depth` skill and a short demo render.
