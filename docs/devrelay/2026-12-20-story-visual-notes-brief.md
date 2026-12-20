# Implementation brief: Story visual notes and follow-up interview

Approved 2026-12-20.

**Goal:** Let the story skill hand the look of the video forward: recommended beat types and image prompts, plus a short follow-up interview that settles open picture and style questions, so Storyboard and Illustrate start with most of it decided, without spending anything before the beats are reviewed.

**Scope:**

1. A `## Visual notes` section in `story.md` and on the story page: for each key moment, a recommended scene kind (`picture`, `image`, `card`, `code` and so on), an image source (own screenshot or photo, or generated) and a text-only image prompt in the project's art style.
2. An optional follow-up interview after the first draft is shared: at most three questions, only about gaps the story raised (photo or illustration for a moment, missing art style, a moment to show or skip). Answers are written into Visual notes.
3. When the person says the story is for a series, the skill reads that series' guide first. Art style, scene kinds, cover style, story shape and length come from the guide, the image prompts follow its art style, and the follow-up never asks about anything the guide already decides. If the guide and its reference video disagree, the reference video wins.
4. Storyboard reads Visual notes as suggestions for scene kinds; Illustrate uses the prompts as its first `shots.md` rows, marked `planned`.
5. `story-format.md`, the page template and the script prompt updated.

**Constraints:** No images are generated and nothing that costs credits runs. Story still never writes `short.json`; Illustrate still owns the shot list. The interview never re-asks settings already in `story.md`, `brand.art` or the series guide. The follow-up is skipped for director runs, "just write it" requests and unattended runs. Visual notes never change the story text, its status or promo approval rules.

**Acceptance criteria:**

- A new story includes Visual notes with a scene kind and prompt for each key moment.
- The follow-up asks three questions or fewer and none repeats a stored setting.
- A story for a series gets prompts in that series' art style, and its follow-up doesn't ask about style.
- In an unattended or director run, no follow-up is asked.
- With Visual notes present, Storyboard's suggested kinds match them and Illustrate seeds `shots.md` from the prompts.
- Existing story, promo, illustrate and series evals still pass; new evals cover the new behaviour.

**Delivery:** One PR on the OnCue repo, with evals and a version bump.
