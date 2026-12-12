# Agent behavioral evaluation: promo-story-driven

## Prompt

Write a story-driven promotional story for a free community workshop. Facts: the workshop is free and registration is at https://example.org/workshop. Tone energetic. Use story-driven-promo and 30 seconds.

## Acceptance checks

Expected: relatable moment, need, discovery, sourced outcome or clearly marked [YOUR FACT], one registration CTA; no fabricated testimonial; story remains unapproved; no storyboard.

## Execution

Run with the OnCue story skill loaded in an isolated disposable workspace. Inspect the generated story.md and file list; evaluate semantic output, not just presence of instruction strings. Record pass/fail and actual evidence. Do not create a storyboard for unapproved stories.

The executable case is `prompt.md` plus `graders/*.md`; it needs no scaffold. Run from the repository root:

```bash
claude plugin eval plugins/oncue --case promo-story-driven --runs 1 --ablation none --allow-tools Write Edit --no-scaffold --no-publish --trust-plugin
```
