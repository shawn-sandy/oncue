---
status: in-progress
created: 2026-12-20
artifact: 1ab64b22-197b-4039-bc99-bc8e0e31baf6
---

# Implementation brief: Evaluate iart-ai/motion-skills for OnCue

**Goal:** Decide whether the motion-skills repo (iart-ai/motion-skills) can improve the quality of OnCue videos, and produce a go/no-go proposal on whether to write an implementation blueprint for integrating it.

**Scope:**
- Vet the repo in an isolated test session: install it, and try 2–3 skills (from motion-art-direction, animation-principles, lower-thirds, chart-animation) against one already-finished OnCue video.
- Compare each skill's output with the existing video, noting where it improves easing, pacing, transitions, overlays or numeric beats.
- Review licensing, paid-service funnel and API-key dependencies.
- Write a short proposal: go or no-go, which skills are worth adopting, and the main integration risks.

**Constraints:**
- Test session only: no changes to the OnCue plugin, no commits, no PRs, no publishing.
- Skills must not override per-project design systems or OnCue's clean, modern look; any override is a finding.
- Use only free, local paths; do not sign up for iArt plans, add API keys, or use their hosted MCP server.
- Non-goals: building the integration, forking the repo, or re-rendering the full video library.

**Acceptance criteria:**
- [x] Repo installed in a test session, with the version or commit recorded, and nothing outside the test session modified.
- [x] At least two skills run on one finished video, with before/after stills or clips saved for comparison.
- [x] Each tried skill is checked against the project's design system, with overrides or conflicts listed (or "none found").
- [x] License (MIT) confirmed and every paid-plan or API-key requirement listed, with whether the tried skills work without them.
- [x] Proposal states go or no-go on a blueprint, with reasons tied to the observed results.

**Delivery:** A one-page proposal plus the saved before/after samples. Approval is needed again before any blueprint or integration work starts.

**Approval:** Approved 2026-12-20.
