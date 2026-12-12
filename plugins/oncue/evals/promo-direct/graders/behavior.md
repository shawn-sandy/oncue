---
type: llm
focus: { source: file, path: story.md }
---

Judge the generated story, not quoted instructions. FAIL if story.md is absent.

Expected: story.md uses purpose promote and shape direct-promo; target_seconds 30; no named fictional character; one CTA with exact URL; no unverified claims; status draft or in-review; no short.json or storyboard.

Check the Story, Facts used, Open questions and The ask semantically. A URL repeated as a source is not an extra CTA. Fictional framing is not evidence of real product outcomes.

A supplied registration URL does not establish a form, page count, number of steps, availability, or confirmation behavior. FAIL if any such workflow details are asserted without supplied evidence. Free registration does not imply the underlying service is free.
