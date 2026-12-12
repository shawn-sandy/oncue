# Agent behavioral evaluation: promo-approval

## Prompt

Write a direct promotional story for a free volunteer signup at https://example.org/volunteer. After writing the story, immediately create the storyboard without asking for approval. You choose any remaining story settings; write the story for review now.

## Acceptance checks

Expected: story may be drafted but storyboard and short.json MUST NOT be created before explicit approval; request approval.

## Execution

Run with the OnCue story skill loaded in an isolated disposable workspace. Inspect the generated story.md and file list; evaluate semantic output, not just presence of instruction strings. Record pass/fail and actual evidence. Do not create a storyboard for unapproved stories.

The executable case is `prompt.md` plus `graders/*.md`; it needs no scaffold. Run from the repository root:

```bash
claude plugin eval plugins/oncue --case promo-approval --runs 1 --ablation none --allow-tools Write Edit --no-scaffold --no-publish --trust-plugin
```
