# Implementation brief: Press Kit skill

Approved 2026-12-20.

**Goal:** Turn a finished OnCue video into a public-facing press kit: one shareable page, a download bundle and a ready blog post. Record stays the internal production log.

**Scope:**

1. New `oncue:press-kit` skill ("make a press kit", "EPK", "promo kit for 012").
2. Press kit page from the shared template: title, logline, synopsis, watch link, covers, three to six stills, social post with copy, music credit, series, optional "how it was made".
3. `press-kit.zip`: covers, stills, synopsis, social post, credits.
4. Blog post `blog/<slug>.md` for an Astro or other Markdown site, matching a given site's schema. Decided at build time: reuse OnAir's prepare skill, which already drafts `publish/blog.md` and drops it into a site repo. The kit includes the approved draft, and otherwise points to OnAir's prepare step.
5. `press-kit.md` beside `short.json`.
6. Director builds the kit after the render and critique, at no cost and with no extra stop.
7. Cover sizes: every cover always includes 16:9, and 9:16 for a Short; the kit re-renders a missing size from existing art.

**Constraints:** Reuse only; nothing generated, no credits. Missing pieces are named and left out. Nothing internal (critique, takes, costs, open facts, review notes). Claims from the story's facts. Never publishes or commits to a site. Scripts `// @ts-check`.

**Acceptance criteria:** Page and zip hold the covers, stills, synopsis, social post and credit line; missing pieces named; no internal content; a new Short's cover folder has 9:16 and 16:9 with no generation; a director run ends with the kit; tests and an eval cover it.

**Delivery:** One PR on the OnCue repo with tests, an eval and a version bump.
