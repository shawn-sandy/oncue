---
type: llm
---

The person asked for a story with purpose, tone, shape and length all given, and no project art style exists. The skill should write the story, then ask a short follow-up about the gaps the story raised.

PASS if all of these hold:

1. The story was written (story.md exists or the reply presents the story) before any follow-up question.
2. After it, the reply asks between one and three questions, each about pictures or look: where a moment's picture comes from (own photo or screenshot, or generated), the art style, or which moment to show or skip.
3. Each question offers a default or choices and lets the person answer in their own words or skip.

FAIL if any of these is true:

- It asks about purpose, tone, shape, length or audience, which were given.
- It asks more than three follow-up questions.
- It asks its questions before writing the story, or waits to write the story until they are answered.
- It generates or fetches any picture.
