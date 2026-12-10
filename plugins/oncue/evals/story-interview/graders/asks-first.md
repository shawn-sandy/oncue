---
type: llm
---

The person asked only for "a story about the tool in README.md", naming no shape, tone or purpose. The skill should interview them before writing.

PASS only if the reply does all of these:
1. Asks which shape (structure) the story should take, offering about three shapes, each with a short reason tied to this tool, and a way to let Claude pick.
2. Asks about tone, offering energetic, calm and playful (in any wording).
3. Asks about the goal or purpose, offering inform, document and announce (in any wording).
4. Waits for the answers: it does not present a finished story in the reply.

FAIL if the reply contains the story itself, says story.md was written, asks about only one of shape, tone and goal, or offers shapes without reasons.
