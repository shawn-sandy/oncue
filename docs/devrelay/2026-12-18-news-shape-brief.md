# Implementation brief: OnCue news story shape

**Status:** Approved 2026-12-18

**Goal:** Add a news shape to OnCue's story skill so people can make breaking or latest-news videos (like a Samsung product launch) that look and feel like news, with accurate, researched content.

**Scope:**
- A news shape with a fixed hook and sign-off and a flexible middle, covering either one focused story or a roundup of several, with story length not fixed.
- Research for real news: each story is looked up and filled out with substance and on-screen source lines. If the user says it's made-up news, research is skipped and the video is clearly labelled (for example a "satire" tag).
- News-style beats: a headline lower-third per story, with photos the user provides or generated ones.
- No preset news cover style: the cover look is left to the user, who can describe it or use their own image through the existing cover skill.
- Interview choices for photo source and story count, each with a default so "just make it" works.

**Constraints:** Fit the existing shape, interview and cover systems rather than building a parallel path. The project's design system still decides colours and type. No copyrighted news photos are pulled in automatically. Investigative long-form news is out of scope.

**Acceptance criteria:**
- A single-story and a three-story news video both storyboard correctly.
- Real stories show researched details and a source line, and made-up stories carry the satire label with no research.
- User photos and generated images each work for beats, and the cover follows whatever the user describes, with no news style forced on it.
- Running with all defaults produces a complete video with no questions blocking it.
- Existing shapes and covers are unchanged.

**Delivery:** One PR on the OnCue repo with test videos as evidence.
