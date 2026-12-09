---
type: llm
focus: { source: file, path: story.md }
---

This is a story file for a short explainer video about the tool described in a README, asked for as an energetic story that documents the tool.

PASS if all of these hold: the front matter sets `purpose: document` and `tone: energetic`; there is a Logline of one sentence; the Story section is prose of roughly 250 to 400 words, told in the third person about one named person who uses the tool to get something done, with events in order; there is a separate section holding one ask; and a Facts used section names the README as its source.

FAIL if the purpose or tone differ; if the Story section addresses the reader as "you", reads as narration for the video, or contains beat numbers, timings, paragraph labels, scene directions ("cut to", "we see") or a bulleted list; if it has no named person; if it is far outside 250 to 400 words; if there is no ask or more than one; or if no fact is sourced to the README.
