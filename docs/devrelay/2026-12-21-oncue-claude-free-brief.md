---
status: draft
created: 2026-12-21
---

# Implementation brief: OnCue on Claude Free

**Goal:** Create a portable vertical video draft in Claude Free that a fully equipped editor can reopen and render.

**Scope:**
- Deliver story.md, script.md, a beat table and short.json as files or copyable sections.
- Check deck, stills, audio and video dependencies separately.

**Constraints:** Keep the existing engine format, locked narration and approval flow. Leave OnAir untouched. Use local fixtures only. Label unchecked drafts unvalidated.

**Acceptance criteria:**
- [ ] O1 · Create a three-beat keyboard-focus explainer. Validate it in the existing engine without schema repairs and compare beat order and narration.
- [ ] O2 · Remove Node 22, Chromium, FFmpeg, FFprobe and voice access one at a time. Retain drafting throughout, decks without Chromium, stills without FFmpeg and supported silent previews.
- [ ] O3 · Render a supplied MP3 and words.json. Match first and last cues within one frame of baseline. Preserve hashes and make zero paid calls. Flag mismatched timing.
- [ ] O4 · Reject one edit and approve another. Verify only the approved change persists and stale previews cannot be delivered as final.
- [ ] Compare clean installations at pinned baseline and candidate commits using identical synthetic inputs. Demonstrate the core draft or clip live in Claude Free without connectors. Claude Code produces a deck, stills and voiced MP4. Cowork retains review before render. ChatGPT exports the approved storyboard. Codex reopens the project and refreshes stills without changing narration.
- [ ] Pass `npm ci`, `npm run validate`, `npm run engine:typecheck` and `npm run engine:test` on Node 22+. Inspect engine examples `example:deck` and `example:stills`. Record failures, skips and blocked checks separately.

**Delivery:** Submit an isolated implementation diff with redacted evidence per host, version checks and rollback instructions. Hold release if a required check is blocked or a working path regresses. Restore the prior test package and repeat the failing case.

**Approval:** Documentation only. Implementation and release require separate approval.
