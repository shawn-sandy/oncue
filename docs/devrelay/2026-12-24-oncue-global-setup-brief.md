---
status: approved
created: 2026-12-24
updated: 2026-12-24
repo: shawn-sandy/oncue
priority: Medium
difficulty: Medium
artifact: 2e8e2bb3-1225-47ad-a651-ec32b1b4fda7
published: 5a58f5746cb8
---

# Implementation brief: OnCue setup that works in any repo

**View:** [published page](https://claude.ai/artifact/6kS9L4BejUKdswTP8BVexW)

**Goal:** Running `/oncue:setup` in any folder gives the same working engine, with nothing added by hand. It replaces an earlier brief that targeted a single video repo.

**Scope:**

- A script in the setup skill copies and installs the engine, moves an old copy aside and adds Playwright. The skill runs it instead of the hand-typed steps.
- The script installs every font the folder's `short.json` files name.
- The engine renders DM Mono without a renamed font file.
- Setup also reports `earshot`, which the sound effects need.
- Version bump and changelog entry.

**Constraints:**

- Changes are in the `oncue` repo only; video repos are not edited.
- Nothing is installed into the plugin cache, and no paid call is made.
- Kokoro still asks before its download.
- Each working folder keeps its own `oncue-engine/`, as today.
- OnAir keeps its own setup skill.

**Developer handoff:**

Before merging:

- [ ] Run `/oncue:setup` in one of your own working repos and watch a rendered video.

**Acceptance criteria:**

- [ ] In an empty folder, the script leaves an engine whose `npm run example:check` ends in `OK.`
- [ ] A folder whose videos use DM Sans, DM Mono and Roboto renders stills with no missing-font error.
- [ ] A second run succeeds, and a replaced engine copy is kept.
- [ ] A font name that does not exist gives a clear error and a non-zero exit.
- [ ] `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` pass, with a test that failed before the fix.

**Delivery:** A pull request to `oncue` with test output. No merge without your yes.

**Approval:** Approved on 2026-12-24. The build has not started.
