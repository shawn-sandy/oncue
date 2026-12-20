# Implementation brief: Series discovery

Approved 2026-12-20.

**Goal:** Make series easy to use without remembering names: OnCue asks whether a new video belongs to a series, finds a series from loose wording, and lists your series.

**Scope:**

1. Ask at the start: a new story or video in a project with at least one series guide asks once "Is this part of a series?", listing that project's series plus "No, a one-off" (default). Projects with no series never see it. The answer sets `series` and `series_guide`.
2. Find a series from loose wording ("like 011", "same as the last one", "another Volunteer Basics") via a new `guide.mjs of <video folder>`.
3. List series: `guide.mjs list <workspace>` shows each series with project, reference video and episode count.
4. Series, story and director skills use these.
5. Stale visual notes: when the story changes after its visual notes were written, the page marks them stale and Illustrate (and Storyboard) warn before using them. Refresh is text only.

**Constraints:** Never pick a series silently; ambiguity lists and asks. The director asks the series question in its kickoff. Existing `find`, `init` and episode steps unchanged. Scripts stay `// @ts-check`. No new-series suggestion, drift check or guide evolution.

**Acceptance criteria:**

- In a project with a series, a new story asks the series question once; in a project with none it does not.
- "Make another one like 011" uses 011's series without asking for a name.
- `guide.mjs list` reports every series with correct episode counts; `guide.mjs of` returns the series for an episode and a reference video, and none for a one-off.
- After editing a story, its page shows the notes as stale and Illustrate asks before using them.
- Unit tests cover `list`, `of` and the stale check; an eval covers the start question; existing evals still pass.

**Delivery:** One PR on the OnCue repo with tests, evals and a version bump.
