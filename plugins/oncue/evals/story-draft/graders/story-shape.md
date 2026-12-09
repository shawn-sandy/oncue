---
type: llm
focus: { source: file, path: story.md }
---

This is a story file for a short explainer video about the tool described in a README, asked for as an energetic story that documents the tool.

PASS if all of these hold: the front matter sets `purpose: document` and `tone: energetic`; there is a Logline of one sentence; the Story section is prose paragraphs of roughly 110 to 200 words that tells what a viewer does with the tool step by step; there is one ask; and a Facts used section names the README as its source.

FAIL if the purpose or tone differ, if the Story section contains beat numbers, timings, scene directions ("cut to", "we see") or a bulleted list, if it is far outside 110 to 200 words, if there is no ask or more than one, or if no fact is sourced to the README.
