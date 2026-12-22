---
status: draft
created: 2026-12-22
---

# Implementation brief: OnCue clip beat

**Goal:** Let an MP4 play inside an OnCue video, so rendered 3D orbits and exploded views move within a beat instead of showing as stills.

**Scope:**

- A `clip` scene kind: `src` (local MP4), `alt`, and optional title, caption and start cue. It fills the frame like a `picture` beat.
- Playback starts at the beat start or the cue word, then holds the last frame. A longer clip is cut off at the beat's end.
- The engine unpacks the clip into frames with ffmpeg and shows the one that matches each rendered frame, so renders stay repeatable.
- Stills and the deck show the clip's last frame.
- The `depth` skill renders to this beat.

**Constraints:**

- Existing specs render as before. No new npm dependency.
- The clip's sound is ignored.
- Not included: transparent clips layered over cards, looping, speed changes, remote URLs.
- Rebuild and commit `dist/`.

**Acceptance criteria:**

- [ ] `check` accepts a valid clip beat and names the field for a missing or unreadable file.
- [ ] In a rendered MP4, frames at three times within the beat match the source clip's matching frames.
- [ ] A clip shorter than its beat holds its last frame; a longer one does not change the video's length.
- [ ] Capturing the same time twice, on different capture pages, gives the same picture.
- [ ] Stills and the deck show the last frame, and the existing engine tests pass.

**Delivery:** One PR on shawn-sandy/oncue with tests, spec docs, the `depth` skill and a short demo render.
