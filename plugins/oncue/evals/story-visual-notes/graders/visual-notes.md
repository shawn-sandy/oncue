---
type: llm
focus: { source: file, path: story.md }
---

This is a story file for a short explainer video. Judge only its `## Visual notes` section, and the Story only where named.

PASS if all of these hold:

1. There is a `## Visual notes` section with an "Art style:" line (a style, or "not set").
2. It lists at least three key moments of the story, in the story's order, each with a scene kind (such as picture, image, card, steps, code or html) and a source (own, generated or none).
3. Every moment with source generated has a prompt of one or two sentences describing what the frame shows; every moment with source own says what to capture.
4. No prompt asks for text inside the picture, a product's interface drawn on a screen, a real person or a logo.

FAIL if the section is missing, a generated moment has no prompt, or the Visual notes contain beat numbers, timings or voiceover lines.
