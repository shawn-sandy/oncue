# Story behavior regressions

Run the 11 promotional and 12 original-shape scenarios from the repository root:

```bash
npm run eval:story -- --runs 1 --keep-temp
```

Requires an authenticated Claude Code with `plugin eval` support. Each run uses the account's model usage. The command grants file writes in disposable workspaces and enables the reviewed fixture scripts, which copy only their local `story.md`. It keeps reports local. Omit `--runs 1` for the runner's three-run default.

The native case format is `prompt.md` plus `graders/*.md`; saved-story cases also have a `case.yaml` scaffold. See the [runner reference](https://code.claude.com/docs/en/plugin-evals.md). Static checks run in `npm run validate`; live evaluations require authentication and run separately from CI.

Coverage includes Story-driven Promo, character-free Direct Promo, unsupported claims and signup workflow details, fresh storyboard/full-video entry points, initial and saved-story approval gates, unchanged saved approval, sufficient-fact duration handoff and transparent sparse-input shortfalls, approval invalidation after revision, explicit purpose/tone/format/duration overrides, and every original story shape. File-existence graders reject premature `short.json`; semantic graders check actual story output and approval traces, not just instruction strings.

A failure must be investigated from the generated artifact and transcript. Missing authentication, a timeout, or absent output is not a passing result. Inspect failures before rerunning; never lower a rubric just to make a run pass.
