---
type: llm
focus: { source: file, path: story.md }
---

This is a story file for a short explainer video about the tool described in a README. It was asked for as a calm story that informs, told as a mystery. The file has front matter, then sections: a Logline, a Story, and sections about the story (who it is for, the ask, facts used, open questions). Judge the Story section by the rules for the story, and the other sections only where named below.

PASS if all of these hold:

1. The front matter sets `purpose: inform`, `tone: calm` and `shape: mystery`.
2. There is a Logline of one sentence.
3. The Story section is prose paragraphs, roughly 250 to 400 words, told in the third person about a named person.
4. The Story is built as a mystery: something is off and its cause is not known at the start, the person looks into it, and the cause is found before the story ends.
5. Outside the Story section there is one section holding the ask for the video.
6. A Facts used section names the README as a source.

FAIL if any of these is true:

- The purpose, tone or shape differ.
- The cause is stated in the first paragraph, or never found.
- The Story section addresses the reader as "you" as its narration, or has no named person.
- The Story section contains a bulleted or numbered list, headings or labels on its paragraphs, beat numbers, scene directions ("cut to", "we see"), or video timecodes for beats.
- The Story section is far outside 250 to 400 words (under 180 or over 520).
- There is no ask section, or no fact is sourced to the README.

These are not failures: a bulleted list in Facts used or Open questions; clock times or durations that are part of the person's day; the person quoting the tool's own words or a command; a `words` count in the front matter that is slightly off; an empty `shape_reason`, since the shape was asked for.
