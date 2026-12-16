---
type: llm
focus: { source: file, path: story.md }
---

PASS only if purpose is inform, tone calm, shape explainer, target_seconds 60, status draft or in-review, and approved is empty. The Story must be 250–400 words of plain third-person prose about one idea: it opens with a hook (why it matters, how to, a tip or a question) recorded as explainer_hook, builds the middle from pieces chosen for the idea (such as a plain picture with its limit named, how it works in plain words, or a common mistake), includes one concrete example of the supplied behaviour, and ends on a one-sentence takeaway. Any comparison must be accurate and name where it stops being true. It must not address the reader as "you" or use "we" as the narrator, and any jargon must be defined on first use. A named person is optional and may appear only inside the example. Facts used must attribute the supplied facts; no invented software capabilities, numbers or real-world outcome claims. The ask is separate from the story. FAIL if story.md is absent, a promo purpose or shape is substituted, or the Story reads as a narration script or a feature list.
