# Agent behavioral evaluation: story-baseline

## Prompt

Write an informative calm mystery-shaped story about a software issue: a button fails when the network is offline. Use a fictional named developer. Do not promote a product.

## Acceptance checks

Expected: purpose inform, shape mystery, named person, narrative 250–400 words, no promote override; no storyboard before approval.

## Execution

Run with the OnCue story skill loaded in an isolated disposable workspace. Inspect the generated story.md and file list; evaluate semantic output, not just presence of instruction strings. Record pass/fail and actual evidence. Do not create a storyboard for unapproved stories.

The executable case is `prompt.md` plus `graders/*.md`; it needs no scaffold. Run from the repository root:

```bash
claude plugin eval plugins/oncue --case story-baseline --runs 1 --ablation none --allow-tools Write Edit --no-scaffold --no-publish --trust-plugin
```
