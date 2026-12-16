# Shape: code walkthrough

A code change, told as the story of the change: what was wrong, what changed in the code, what a reviewer pushed on and how the code answered, and what works now. The change is the main character. Made for the codecast skill (`../../../codecast/SKILL.md`), whose `code-digest.json` holds every fact this story may use.

## Fits when

The subject is a pull request or another code change, and the reader is a teammate, a reviewer, a user reading the changelog or a developer following the project. It suits `inform` (what changed and why) and `document` (a record of the change). Pick the explainer shape instead when the point is how a concept works rather than this change.

## Who is in it

No main character is needed: the change carries the story. Reviewers appear only as their initials, as the digest gives them ("JD asked what happens when the theme changes mid-session"), never by name, and only for what they actually wrote. The author is "the author" or their initials. Never invent a reviewer, a comment, a bug report or a user.

## Arc

1. **The hook (fixed).** The problem in one line, in the reader's words: what broke, what was missing or what was slow. From the pull request's description and title.
2. **The middle, from the beat pool.** Pick the beats this change needs, in the order the change happened. Most walkthroughs use three to five.
3. **The sign-off (fixed).** One takeaway sentence, and the pull request's number so the reader can find it.

### The beat pool

| Beat | What it does |
| --- | --- |
| Before | The old code and what was wrong with it, in one or two sentences |
| The change | One change from the digest: the lines removed, the lines added, and why. Use it once per change, at most three times |
| Pushback | A review thread from the digest: what the reviewer asked or flagged, in a short paraphrase with their initials |
| The answer | The commit or lines that answered the pushback (the digest's `followUps` and the thread's replies) |
| Result | What works now: a passing check, a behaviour the description states, the before and after |
| Watch out | One thing the change does not do, or a follow-up the discussion names |

Pushback and the answer come as a pair, and only when the digest has a real review thread on a kept change. A change with no review discussion drops both and gives the time to the change itself.

## Opens with

The problem, not the code and not the file name.

## Ends with

The takeaway and the pull request number, not a list of every file touched.

## Rules

- **The digest is the only source.** Every claim about the code, the review or the result comes from `code-digest.json` (or `pr.diff` and `pr.json` beside it). The story may explain what a line does only where the code shows it.
- **Initials only.** Never a reviewer's or author's name, login or face.
- **Nothing secret.** If the digest's `secrets` list is not empty, the story never mentions or shows those values; the codecast skill tells the developer separately.
- **One change per beat.** A bigger change is two beats or a second video.
- **Why over what.** The code is on screen; the words say why each line changed. Never read code aloud.

## Avoid

- A tour of every file in the pull request.
- Bot comments, nitpicks and style churn as plot points.
- Praise or blame of a person. The review is about the code.
- Claims of speed, safety or correctness the description, checks or code do not support.

## In the storyboard

The hook → the hook beat. Before and each change → one `code` beat each, from the change's `code` snippet in the digest: the old lines marked `"del"`, the new ones `"add"`, `codeCue` on the word that starts the change, and `focus` on the line the narration is about. Pushback → a `code` beat with `review` set from the thread (its initials, its text paraphrased to one short line, its `line`), or the same `code` beat as the change when the thread sits on it. The answer → a `code` beat of the follow-up lines. Result → a `steps`, `card` or `image` beat. Watch out → a `card`. The sign-off → the `cta`, with the pull request number in `follow`.
