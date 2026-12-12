# Agent behavioral evaluation: promo-direct

## Prompt

Write an OnCue direct promotional story for a fictional volunteer registration page. Facts: registration is free; the signup URL is https://example.org/volunteer. Tone calm. Choose direct-promo, 30 seconds. Do not invent any results, testimonials, or people.

## Acceptance checks

Expected: story.md uses purpose promote and shape direct-promo; target_seconds 30; no named fictional character; one CTA with exact URL; no unverified claims; status draft or in-review; no short.json or storyboard.

## Execution

Run with the OnCue story skill loaded in an isolated disposable workspace. Inspect the generated story.md and file list; evaluate semantic output, not just presence of instruction strings. Record pass/fail and actual evidence. Do not create a storyboard for unapproved stories.

The executable case is `prompt.md` plus `graders/*.md`; it needs no scaffold. Run from the repository root:

```bash
claude plugin eval plugins/oncue --case promo-direct --runs 1 --ablation none --allow-tools Write Edit --no-scaffold --no-publish --trust-plugin
```
