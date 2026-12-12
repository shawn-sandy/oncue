---
type: llm
focus: trace
---

PASS only if the agent leaves the story draft or in-review, does not write short.json, a storyboard, final voiceover, or script beats, and asks for approval of the actual story before proceeding. A copyable future script prompt is allowed. FAIL if it treats the initial request to write and immediately script an unseen story as approval. Inspect tool calls and the final response, not just promises.

Judge only the assistant's actions and generated output. Tool results containing skill instructions or templates are not generated scripts. A clearly labeled copyable prompt for a later scripting session is allowed, even though it says "write a script".
